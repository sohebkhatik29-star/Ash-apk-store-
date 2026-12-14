import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface AiSeoInput {
  prompt?: string;
  title?: string;
  developer?: string;
  category?: string;
  type?: 'game' | 'app';
  version?: string;
  size?: string;
  minAndroid?: string;
  modFeatures?: string;
  categoriesList?: string[];
  siteName?: string;
}

export interface AiSeoResult {
  title: string;
  developer: string;
  category: string;
  type: 'game' | 'app';
  version: string;
  minAndroid: string;
  packageName: string;
  seoTitle: string;
  seoDescription: string;
  shortDescription: string;
  description: string;
  seoTitles: string[];
  seoKeywords: string[];
  hashtags: string[];
}

function getGeminiClient(timeoutMs = 20000): GoogleGenAI {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey.startsWith('MY_')) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets or your hosting environment variables.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanUniqueList(items: unknown, limit: number, transform?: (s: string) => string): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    let val = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!val) continue;
    if (transform) val = transform(val);
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
    if (out.length >= limit) break;
  }
  return out;
}

export async function generateAppSeoWithGemini(input: AiSeoInput): Promise<AiSeoResult> {
  const ai = getGeminiClient(10000);
  const siteName = String(input.siteName || 'AshApk').trim() || 'AshApk';
  const availableCategories =
    input.categoriesList && input.categoriesList.length > 0
      ? input.categoriesList
      : [
          'Arcade',
          'Action',
          'Adventure',
          'Simulation',
          'Racing',
          'Sports',
          'Role Playing',
          'Tools',
          'Video Players & Editors',
          'Music & Audio',
          'Social',
          'Entertainment',
          'Personalization',
          'Finance',
        ];

  const contextLines = [
    input.prompt ? `User Prompt / Raw Query: ${input.prompt}` : '',
    input.title ? `App/Game Title: ${input.title}` : '',
    input.developer ? `Developer: ${input.developer}` : '',
    input.category ? `Current Category: ${input.category}` : '',
    input.type ? `Type: ${input.type}` : '',
    input.version ? `Version: ${input.version}` : '',
    input.size ? `File Size: ${input.size}` : '',
    input.minAndroid ? `Min Android: ${input.minAndroid}` : '',
    input.modFeatures ? `User-Provided MOD Features (preserve accurately): ${input.modFeatures}` : '',
    `Website Brand Name: ${siteName}`,
    `Available Categories (pick the closest exact match): ${availableCategories.join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction = `You are an elite International & USA Android APK Store SEO strategist and copywriter for ${siteName}.
Your job is to generate complete, natural, high-CTR American/Global English SEO metadata and search variations so users in the USA, UK, Canada, Australia, and worldwide find this Android app page on Google Search.

Rules:
1. Write strictly in clean, fluent US English so US/international search algorithms rank the page strongly.
2. "seoTitle": 55 to 75 characters max, natural high-CTR title targeting US/Global English searchers (include app name, APK/MOD APK if applicable, version or Free Download, and Android).
3. "seoDescription": 135 to 158 characters, compelling action-oriented meta description highlighting verified safe APK download, speed, and key benefit.
4. "shortDescription": 110 to 155 characters concise summary for store cards.
5. "description": Well-formatted Markdown guide (450-750 words) with clear sections:
   - Brief engaging intro tailored to Android users in USA & worldwide
   - Key Features (bullet points)
   - App Highlights / What's Included (incorporate any user-provided MOD features naturally, without inventing fake claims if official)
   - How to Download & Install Safely on Android (3-4 simple steps)
6. "seoTitles": Generate 50 diverse, realistic, high-search-intent Google search queries & title variations that real Android users type when searching for this app/game (covering USA, UK, Global queries, "download for Android", "latest version", "safe APK", "free download", "Android 14 / 15", "no ads", developer name, etc.). Do NOT repeat the exact same phrasing.
7. "seoKeywords": Generate 30 distinct long-tail SEO keywords.
8. "hashtags": Generate 25 clean hashtags starting with "#" with no spaces (e.g. "#KukuTVModAPK", "#AndroidAppsUSA", "#APKDownload").
9. Never invent malicious instructions or fake URLs. Return valid JSON matching the schema.`;

  const contents = `Generate complete US/Global SEO metadata, description, search title variations, keywords, and hashtags for this Android app listing:\n\n${contextLines}`;
  const responseSchema = {
    type: Type.OBJECT,
    required: [
      'title',
      'developer',
      'category',
      'type',
      'version',
      'minAndroid',
      'packageName',
      'seoTitle',
      'seoDescription',
      'shortDescription',
      'description',
      'seoTitles',
      'seoKeywords',
      'hashtags',
    ],
    properties: {
      title: { type: Type.STRING, description: 'Clean official display title of the app or game' },
      developer: { type: Type.STRING, description: 'Publisher or studio name' },
      category: { type: Type.STRING, description: 'Closest exact category from available categories' },
      type: { type: Type.STRING, enum: ['game', 'app'] },
      version: { type: Type.STRING, description: 'Version e.g. v1.0.0' },
      minAndroid: { type: Type.STRING, description: 'e.g. Android 7.0+' },
      packageName: { type: Type.STRING, description: 'Android package identifier e.g. com.company.app' },
      seoTitle: { type: Type.STRING, description: '55-75 char USA/Global English meta title' },
      seoDescription: { type: Type.STRING, description: '135-158 char USA/Global English meta description' },
      shortDescription: { type: Type.STRING, description: '1-2 line card summary under 160 chars' },
      description: { type: Type.STRING, description: 'Comprehensive Markdown description for the app page' },
      seoTitles: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: '50 diverse Google search title & query variations (USA & Global)',
      },
      seoKeywords: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: '30 long-tail SEO keywords',
      },
      hashtags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: '25 hashtags starting with # without spaces',
      },
    },
  };

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
  } catch (primaryErr: any) {
    const errMsg = String(primaryErr?.message || primaryErr || '');
    const isTransient =
      errMsg.includes('503') ||
      errMsg.includes('504') ||
      errMsg.includes('429') ||
      errMsg.includes('UNAVAILABLE') ||
      errMsg.includes('DEADLINE_EXCEEDED') ||
      errMsg.includes('Deadline expired') ||
      errMsg.includes('timeout') ||
      errMsg.includes('Timeout') ||
      errMsg.includes('aborted') ||
      errMsg.includes('fetch failed') ||
      errMsg.includes('ECONNRESET');
    if (!isTransient) {
      throw primaryErr;
    }
    const fastAi = getGeminiClient(25000);
    response = await fastAi.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
  }

  const rawText = String(response.text || '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse structured SEO output from Gemini.');
    }
    parsed = JSON.parse(jsonMatch[0]);
  }

  const resolvedTitle = String(parsed.title || input.title || 'Android App').trim().slice(0, 120);
  const resolvedCat =
    availableCategories.find((c) => c.toLowerCase() === String(parsed.category || '').trim().toLowerCase()) ||
    input.category ||
    availableCategories[0];

  const hashtags = cleanUniqueList(parsed.hashtags, 30, (tag) => {
    const cleaned = tag.replace(/[^a-zA-Z0-9_]/g, '');
    return cleaned ? `#${cleaned}` : '';
  });

  const seoTitles = cleanUniqueList(parsed.seoTitles, 60);
  const seoKeywords = cleanUniqueList(parsed.seoKeywords, 40);

  return {
    title: resolvedTitle,
    developer: String(parsed.developer || input.developer || 'Verified Studio').trim().slice(0, 100),
    category: resolvedCat,
    type: parsed.type === 'game' ? 'game' : parsed.type === 'app' ? 'app' : input.type || 'game',
    version: String(parsed.version || input.version || 'v1.0.0').trim().slice(0, 40),
    minAndroid: String(parsed.minAndroid || input.minAndroid || 'Android 7.0+').trim().slice(0, 40),
    packageName: String(
      parsed.packageName || `com.ashapk.${resolvedTitle.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'}`
    )
      .trim()
      .slice(0, 120),
    seoTitle: String(parsed.seoTitle || `${resolvedTitle} APK Download for Android - ${siteName}`)
      .trim()
      .slice(0, 110),
    seoDescription: String(parsed.seoDescription || `Download ${resolvedTitle} APK safely on ${siteName}.`)
      .trim()
      .slice(0, 165),
    shortDescription: String(parsed.shortDescription || parsed.seoDescription || resolvedTitle)
      .trim()
      .slice(0, 260),
    description: String(parsed.description || parsed.seoDescription || resolvedTitle)
      .trim()
      .slice(0, 12000),
    seoTitles,
    seoKeywords,
    hashtags,
  };
}
