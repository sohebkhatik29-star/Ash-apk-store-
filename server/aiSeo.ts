import { GoogleGenAI } from '@google/genai';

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

function isRetryableGeminiError(err: any): boolean {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('502') ||
    msg.includes('500') ||
    msg.includes('429') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('Deadline expired') ||
    msg.includes('high demand') ||
    msg.includes('timeout') ||
    msg.includes('Timeout') ||
    msg.includes('aborted') ||
    msg.includes('fetch failed') ||
    msg.includes('ECONNRESET')
  );
}

function formatReadableGeminiError(err: any): string {
  const raw = String(err?.message || err || 'Gemini AI request failed');
  if (raw.includes('GEMINI_API_KEY')) return raw;
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid') || raw.includes('PERMISSION_DENIED')) {
    return 'Invalid GEMINI_API_KEY configured on server. Please check your Gemini API key.';
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'Gemini AI is temporarily busy (503 high demand). Please click AI Generate again in a few seconds.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini API rate limit / quota exceeded (429). Please wait a moment and try again.';
  }
  if (raw.includes('timeout') || raw.includes('Timeout') || raw.includes('DEADLINE_EXCEEDED')) {
    return 'Gemini AI request timed out. Please try clicking AI Generate again.';
  }
  return raw.slice(0, 220);
}

export async function generateAppSeoWithGemini(input: AiSeoInput): Promise<AiSeoResult> {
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
    `Current Year: ${new Date().getFullYear()}`,
    `Available Categories (pick the closest exact match): ${availableCategories.join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction = `You are an elite International & USA Android APK Store SEO strategist and copywriter for ${siteName}.
Generate complete, natural, high-CTR American/Global English SEO metadata and search variations so users in the USA, UK, Canada, Australia, and worldwide find this Android app page on Google Search.

Rules:
1. Write strictly in clean, fluent US English.
2. "seoTitle": 55 to 75 characters max, high-CTR title targeting US/Global English searchers (app name, APK/MOD APK if applicable, version or Free Download, Android).
3. "seoDescription": 135 to 158 characters, action-oriented meta description highlighting verified safe APK download, fast speed, and key benefit.
4. "shortDescription": 100 to 155 characters concise summary for store cards and Telegram posts.
5. "description": Well-formatted Markdown guide (260-380 words) with clear sections:
   - Brief engaging intro for Android users in USA & worldwide
   - Key Features (4-6 crisp bullet points)
   - App Highlights / MOD Info (incorporate user-provided MOD features accurately if present)
   - How to Download & Install Safely on Android (3 short steps)
6. "seoTitles": Generate 30 diverse, realistic, high-search-intent Google search queries & title variations that real Android users type when searching for this app/game (USA, UK, Global queries, "download for Android", "latest version", "safe APK", "free download", "Android 14 / 15", "unlocked", developer name).
7. "seoKeywords": Generate 20 distinct long-tail SEO keywords.
8. "hashtags": Generate 18 clean hashtags starting with "#" with no spaces (e.g. "#YouTubeMusicAPK", "#AndroidAppsUSA", "#APKDownload").
9. Return valid JSON matching the schema.`;

  const promptText = `Generate complete US/Global SEO metadata, description, search title variations, keywords, and hashtags for this Android app listing:\n\n${contextLines}`;

  const schema = {
    type: 'object',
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
      title: { type: 'string', description: 'Clean official display title of the app or game' },
      developer: { type: 'string', description: 'Publisher or studio name' },
      category: { type: 'string', description: 'Closest exact category from available categories' },
      type: { type: 'string', enum: ['game', 'app'] },
      version: { type: 'string', description: 'Version e.g. v1.0.0' },
      minAndroid: { type: 'string', description: 'e.g. Android 7.0+' },
      packageName: { type: 'string', description: 'Android package identifier e.g. com.company.app' },
      seoTitle: { type: 'string', description: '55-75 char USA/Global English meta title' },
      seoDescription: { type: 'string', description: '135-158 char USA/Global English meta description' },
      shortDescription: { type: 'string', description: '1-2 line card summary under 160 chars' },
      description: { type: 'string', description: 'Concise Markdown description (260-380 words) for the app page' },
      seoTitles: {
        type: 'array',
        items: { type: 'string' },
        description: '30 diverse Google search title & query variations (USA & Global)',
      },
      seoKeywords: {
        type: 'array',
        items: { type: 'string' },
        description: '20 long-tail SEO keywords',
      },
      hashtags: {
        type: 'array',
        items: { type: 'string' },
        description: '18 hashtags starting with # without spaces',
      },
    },
  };

  // Ordered attempts: fast flash-lite first (keeps Render <12s), then retry flash-lite, then gemini-4-hydrogen
  const attempts: Array<{ model: string; timeoutMs: number; thinkingLow?: boolean }> = [
    { model: 'gemini-3.5-flash-lite', timeoutMs: 14000 },
    { model: 'gemini-3.5-flash-lite', timeoutMs: 16000 },
    { model: 'gemini-4-hydrogen', timeoutMs: 16000, thinkingLow: true },
  ];

  let rawText = '';
  let lastError: any = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const ai = getGeminiClient(attempt.timeoutMs);
      const interaction = await ai.interactions.create({
        model: attempt.model,
        input: promptText,
        system_instruction: systemInstruction,
        store: false,
        ...(attempt.thinkingLow ? { generation_config: { thinking_level: 'low' } } : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });
      rawText = String(interaction.output_text || '').trim();
      if (rawText) break;
      lastError = new Error('Gemini returned an empty response.');
    } catch (err: any) {
      lastError = err;
      if (!isRetryableGeminiError(err) || i === attempts.length - 1) {
        break;
      }
      await new Promise((r) => setTimeout(r, 700));
    }
  }

  if (!rawText) {
    throw new Error(formatReadableGeminiError(lastError));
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
