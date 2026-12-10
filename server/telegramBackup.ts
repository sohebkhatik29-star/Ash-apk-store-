import fs from 'fs';
import path from 'path';

export interface TelegramFilePart {
  chatId?: number | string;
  messageId: number;
  size: number;
}

export interface TelegramFileRef {
  fileId: string;
  chatId?: number | string;
  messageId?: number;
  parts?: TelegramFilePart[];
}

export interface TelegramBackupMeta {
  chatId: string;
  messageId: number;
  updatedAt: string;
}

const BACKUP_FILENAME = 'ashapk-db-backup.json';
const BACKUP_CAPTION_PREFIX = '☁️ AshApk Cloud Backup';

export function isValidTelegramBotTokenFormat(raw?: string): boolean {
  const token = String(raw || '').trim();
  if (!token || token.startsWith('MY_') || token === 'null' || token === 'undefined') {
    return false;
  }
  return /^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(token);
}

export function resolveTelegramBotToken(settingsToken?: string): string {
  const envToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (isValidTelegramBotTokenFormat(envToken)) return envToken;
  const savedToken = String(settingsToken || '').trim();
  if (isValidTelegramBotTokenFormat(savedToken)) return savedToken;
  return '';
}

export function resolveTelegramBackupChatId(settingsAdminChatId?: string): string {
  const raw =
    process.env.TELEGRAM_BACKUP_CHAT_ID ||
    process.env.TELEGRAM_ADMIN_ID ||
    settingsAdminChatId ||
    '5566977478';
  return (
    raw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)[0] || ''
  );
}

async function telegramApiJson<T = any>(
  token: string,
  method: string,
  body?: FormData | Record<string, any>,
  timeoutMs = 15000
): Promise<{ ok: boolean; result?: T; description?: string }> {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const init: RequestInit = {
    method: body ? 'POST' : 'GET',
    signal: AbortSignal.timeout(timeoutMs),
  };

  if (body instanceof FormData) {
    init.body = body;
  } else if (body) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  const res = await fetch(url, init);
  const parsed = (await res.json().catch(() => null)) as
    | { ok?: boolean; result?: T; description?: string }
    | null;
  if (!parsed) {
    return { ok: false, description: `HTTP ${res.status}` };
  }
  return {
    ok: Boolean(parsed.ok),
    result: parsed.result,
    description: parsed.description,
  };
}

export async function getTelegramDirectFileUrl(token: string, fileId: string): Promise<string | null> {
  if (!token || !fileId) return null;
  try {
    const res = await telegramApiJson<{ file_path?: string }>(
      token,
      `getFile?file_id=${encodeURIComponent(fileId)}`,
      undefined,
      10000
    );
    if (!res.ok || !res.result?.file_path) return null;
    return `https://api.telegram.org/file/bot${token}/${res.result.file_path}`;
  } catch {
    return null;
  }
}

export async function restoreDatabaseFromTelegram<T = Record<string, any>>(
  token: string,
  chatId: string
): Promise<{ data: T; meta: TelegramBackupMeta } | null> {
  if (!token || !chatId) return null;
  try {
    const chatRes = await telegramApiJson<any>(
      token,
      `getChat?chat_id=${encodeURIComponent(chatId)}`,
      undefined,
      10000
    );
    if (!chatRes.ok || !chatRes.result) {
      return null;
    }

    const pinned = chatRes.result.pinned_message;
    const doc = pinned?.document;
    if (!doc?.file_id) return null;

    const fileName = String(doc.file_name || '');
    if (!fileName.startsWith('ashapk-db-backup')) {
      return null;
    }

    const fileUrl = await getTelegramDirectFileUrl(token, doc.file_id);
    if (!fileUrl) return null;

    const dlRes = await fetch(fileUrl, { signal: AbortSignal.timeout(20000) });
    if (!dlRes.ok) return null;

    const parsed = (await dlRes.json().catch(() => null)) as T | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const p = parsed as Record<string, any>;
    if (!Array.isArray(p.apps) || !p.settings || !Array.isArray(p.adminUsers)) {
      return null;
    }

    const updatedAt =
      String(p.telegramBackup?.updatedAt || '') ||
      (pinned.edit_date
        ? new Date(Number(pinned.edit_date) * 1000).toISOString()
        : pinned.date
          ? new Date(Number(pinned.date) * 1000).toISOString()
          : new Date().toISOString());

    return {
      data: parsed,
      meta: {
        chatId,
        messageId: Number(pinned.message_id),
        updatedAt,
      },
    };
  } catch (err: any) {
    console.error('[AshApk] Telegram backup restore failed:', err?.message || err);
    return null;
  }
}

export async function syncDatabaseToTelegram(
  token: string,
  chatId: string,
  payload: Record<string, any>,
  existingMeta?: TelegramBackupMeta | null
): Promise<TelegramBackupMeta | null> {
  if (!token || !chatId) return null;

  const nowIso = new Date().toISOString();
  const appsCount = Array.isArray(payload.apps) ? payload.apps.length : 0;
  const filesCount = payload.telegramFiles ? Object.keys(payload.telegramFiles).length : 0;
  const caption = `${BACKUP_CAPTION_PREFIX} (Is message ko Delete/Unpin na karein)\nApps: ${appsCount} | Cloud Files: ${filesCount}\nUpdated: ${nowIso}`;

  const nextMetaBase: TelegramBackupMeta = {
    chatId,
    messageId: existingMeta?.chatId === chatId ? existingMeta.messageId : 0,
    updatedAt: nowIso,
  };

  const makeForm = (mode: 'edit' | 'send') => {
    const cleanPayload = {
      ...payload,
      telegramBackup: nextMetaBase,
    };
    const jsonBlob = new Blob([JSON.stringify(cleanPayload)], { type: 'application/json' });
    const form = new FormData();
    form.append('chat_id', chatId);
    if (mode === 'edit') {
      form.append('message_id', String(nextMetaBase.messageId));
      form.append(
        'media',
        JSON.stringify({
          type: 'document',
          media: 'attach://backup',
          caption,
        })
      );
      form.append('backup', jsonBlob, BACKUP_FILENAME);
    } else {
      form.append('document', jsonBlob, BACKUP_FILENAME);
      form.append('caption', caption);
      form.append('disable_notification', 'true');
    }
    return form;
  };

  try {
    // 1. Update existing pinned backup message in-place (zero chat clutter)
    if (nextMetaBase.messageId > 0) {
      const editRes = await telegramApiJson<any>(token, 'editMessageMedia', makeForm('edit'), 20000);
      if (editRes.ok || (editRes.description || '').toLowerCase().includes('message is not modified')) {
        return nextMetaBase;
      }
    }

    // 2. Send a fresh backup document and pin it silently
    const sendRes = await telegramApiJson<any>(token, 'sendDocument', makeForm('send'), 20000);
    if (!sendRes.ok || !sendRes.result?.message_id) {
      console.error('[AshApk] Telegram backup sendDocument failed:', sendRes.description || 'Unknown error');
      return null;
    }

    const newMessageId = Number(sendRes.result.message_id);
    await telegramApiJson(
      token,
      'pinChatMessage',
      {
        chat_id: chatId,
        message_id: newMessageId,
        disable_notification: true,
      },
      10000
    ).catch(() => {});

    return {
      chatId,
      messageId: newMessageId,
      updatedAt: nowIso,
    };
  } catch (err: any) {
    console.error('[AshApk] Telegram backup sync error:', err?.message || err);
    return null;
  }
}

export async function mirrorFileToTelegramChat(
  token: string,
  chatId: string,
  filePath: string,
  filename: string,
  caption?: string
): Promise<TelegramFileRef | null> {
  if (!token || !chatId) return null;
  try {
    const stat = await fs.promises.stat(filePath).catch(() => null);
    // Telegram Bot API upload limit is 50 MB
    if (!stat || !stat.isFile() || stat.size <= 0 || stat.size > 48 * 1024 * 1024) {
      return null;
    }

    const buffer = await fs.promises.readFile(filePath);
    const blob = new Blob([buffer]);
    const form = new FormData();
    form.append('chat_id', chatId);
    form.append('document', blob, path.basename(filename));
    form.append('disable_notification', 'true');
    if (caption) {
      form.append('caption', caption);
    }

    const res = await telegramApiJson<any>(token, 'sendDocument', form, 120000);
    if (!res.ok || !res.result?.document?.file_id) {
      return null;
    }

    return {
      fileId: String(res.result.document.file_id),
      chatId,
      messageId: Number(res.result.message_id),
    };
  } catch (err: any) {
    console.error('[AshApk] Telegram file mirror error:', err?.message || err);
    return null;
  }
}
