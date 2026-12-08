import type { SaveEnvelope } from './save.ts';

export const CLOUD_CONFIG_KEY = 'ales_games_gist_cfg_v1';

export interface CloudSyncConfig {
  token: string;
  gistId: string;
  lastSyncAt: number | null;
}

export type SyncResolution = 'use_remote' | 'use_local' | 'in_sync';

export interface PullResult<T> {
  ok: boolean;
  envelope: SaveEnvelope<T> | null;
  error?: string;
}

export interface PushResult {
  ok: boolean;
  updatedAt?: number;
  error?: string;
}

export type FetchLike = typeof fetch;

export function getCloudConfig(): CloudSyncConfig | null {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
    if (!parsed.token || !parsed.gistId) return null;
    return {
      token: parsed.token,
      gistId: parsed.gistId,
      lastSyncAt: typeof parsed.lastSyncAt === 'number' ? parsed.lastSyncAt : null,
    };
  } catch {
    return null;
  }
}

export function saveCloudConfig(cfg: CloudSyncConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors
  }
}

export function clearCloudConfig(): void {
  try {
    localStorage.removeItem(CLOUD_CONFIG_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function encodeCloudConfig(cfg: Pick<CloudSyncConfig, 'token' | 'gistId'>): string {
  const json = JSON.stringify({ t: cfg.token.trim(), g: cfg.gistId.trim() });
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `AG_SYNC_1:${btoa(binary)}`;
}

export function decodeCloudConfig(code: string): Pick<CloudSyncConfig, 'token' | 'gistId'> | null {
  try {
    const clean = code.trim();
    const payload = clean.startsWith('AG_SYNC_1:') ? clean.slice('AG_SYNC_1:'.length) : clean;
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { t?: string; g?: string };
    if (!parsed.t || !parsed.g) return null;
    return { token: parsed.t.trim(), gistId: parsed.g.trim() };
  } catch {
    return null;
  }
}

export function resolveSyncConflict<T>(
  localEnvelope: SaveEnvelope<T> | null,
  remoteEnvelope: SaveEnvelope<T> | null
): SyncResolution {
  if (!localEnvelope && !remoteEnvelope) return 'in_sync';
  if (!localEnvelope && remoteEnvelope) return 'use_remote';
  if (localEnvelope && !remoteEnvelope) return 'use_local';
  if (remoteEnvelope!.updatedAt > localEnvelope!.updatedAt) return 'use_remote';
  if (localEnvelope!.updatedAt > remoteEnvelope!.updatedAt) return 'use_local';
  return 'in_sync';
}

export async function createSecretSaveGist(
  token: string,
  initialFiles: Record<string, string>,
  fetchImpl: FetchLike = fetch
): Promise<{ ok: boolean; gistId?: string; error?: string }> {
  try {
    const filesPayload: Record<string, { content: string }> = {};
    for (const [name, content] of Object.entries(initialFiles)) {
      filesPayload[name] = { content };
    }
    if (Object.keys(filesPayload).length === 0) {
      filesPayload['readme.txt'] = { content: 'Alešovy Hry — Cloud Save' };
    }

    const res = await fetchImpl('https://api.github.com/gists', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: 'Alešovy Hry — Cloud Save',
        public: false,
        files: filesPayload,
      }),
    });

    if (!res.ok) {
      return { ok: false, error: `GitHub API chyba (${res.status})` };
    }
    const data = (await res.json()) as { id?: string };
    if (!data.id) return { ok: false, error: 'Chybí ID nového Gistu.' };
    return { ok: true, gistId: data.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Síťová chyba' };
  }
}

export async function pullGameSave<T>(
  gameId: string,
  expectedVersion: number,
  configOverride?: Pick<CloudSyncConfig, 'token' | 'gistId'>,
  fetchImpl: FetchLike = fetch
): Promise<PullResult<T>> {
  const cfg = configOverride ?? getCloudConfig();
  if (!cfg) return { ok: false, envelope: null, error: 'Cloud Save není nastavený.' };

  try {
    const res = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cfg.token.trim()}`,
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return { ok: false, envelope: null, error: `GitHub API chyba (${res.status})` };
    }

    const data = (await res.json()) as {
      files?: Record<string, { content?: string }>;
    };
    const file = data.files?.[`${gameId}.json`];
    if (!file || !file.content) {
      return { ok: true, envelope: null };
    }

    const parsed = JSON.parse(file.content) as SaveEnvelope<T>;
    if (!parsed || parsed.gameId !== gameId || parsed.v !== expectedVersion || !parsed.data) {
      return { ok: false, envelope: null, error: 'Neplatný formát vzdáleného uložení.' };
    }

    return { ok: true, envelope: parsed };
  } catch (err) {
    return { ok: false, envelope: null, error: err instanceof Error ? err.message : 'Síťová chyba' };
  }
}

export async function pushGameSave<T>(
  gameId: string,
  version: number,
  data: T,
  updatedAt = Date.now(),
  configOverride?: Pick<CloudSyncConfig, 'token' | 'gistId'>,
  fetchImpl: FetchLike = fetch
): Promise<PushResult> {
  const cfg = configOverride ?? getCloudConfig();
  if (!cfg) return { ok: false, error: 'Cloud Save není nastavený.' };

  const envelope: SaveEnvelope<T> = {
    v: version,
    gameId,
    updatedAt,
    data,
  };

  try {
    const res = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${cfg.token.trim()}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: {
          [`${gameId}.json`]: {
            content: JSON.stringify(envelope),
          },
        },
      }),
    });

    if (!res.ok) {
      return { ok: false, error: `GitHub API chyba (${res.status})` };
    }
    return { ok: true, updatedAt };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Síťová chyba' };
  }
}
