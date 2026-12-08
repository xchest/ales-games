export interface SaveEnvelope<T> {
  v: number;
  gameId: string;
  updatedAt: number;
  data: T;
}

export function loadLocalEnvelope<T>(storageKey: string, expectedVersion: number): SaveEnvelope<T> | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveEnvelope<T>;
    if (!parsed || parsed.v !== expectedVersion || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadLocalSave<T>(storageKey: string, expectedVersion: number): T | null {
  return loadLocalEnvelope<T>(storageKey, expectedVersion)?.data ?? null;
}

export function writeLocalSave<T>(storageKey: string, gameId: string, version: number, data: T): void {
  try {
    const envelope: SaveEnvelope<T> = {
      v: version,
      gameId,
      updatedAt: Date.now(),
      data,
    };
    localStorage.setItem(storageKey, JSON.stringify(envelope));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function encodeSaveCode<T>(gameId: string, version: number, data: T): string {
  const envelope: SaveEnvelope<T> = {
    v: version,
    gameId,
    updatedAt: Date.now(),
    data,
  };
  const json = JSON.stringify(envelope);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeSaveCode<T>(code: string, expectedGameId: string, expectedVersion: number): T | null {
  try {
    const clean = code.trim();
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as SaveEnvelope<T>;
    if (!parsed || parsed.gameId !== expectedGameId || parsed.v !== expectedVersion || !parsed.data) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}
