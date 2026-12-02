export interface ClaudeBridgeHealth {
  online: boolean;
  claudeAvailable: boolean;
  claudeVersion: string;
}

export interface LocalClaudeSession {
  id: string;
  projectFolder: string;
  cwd: string;
  preview: string;
  updatedAt: string;
}

function cleanUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim() || 'http://127.0.0.1:8787';
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

export async function checkClaudeBridgeHealth(
  bridgeUrl: string
): Promise<ClaudeBridgeHealth> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${cleanUrl(bridgeUrl)}/health`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { online: false, claudeAvailable: false, claudeVersion: '' };
    }
    const data = (await res.json()) as {
      claudeAvailable?: boolean;
      claudeVersion?: string;
    };
    return {
      online: true,
      claudeAvailable: Boolean(data.claudeAvailable),
      claudeVersion: String(data.claudeVersion ?? ''),
    };
  } catch {
    return { online: false, claudeAvailable: false, claudeVersion: '' };
  }
}

export async function runClaudeBridgePrompt(
  bridgeUrl: string,
  prompt: string,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch(`${cleanUrl(bridgeUrl)}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ prompt }),
  });

  const data = (await res.json()) as { ok?: boolean; output?: string; error?: string };
  if (!res.ok || !data.output) {
    throw new Error(data.error || `Error del Puente Local Claude (HTTP ${res.status}).`);
  }
  return data.output;
}

export async function fetchLocalClaudeSessions(
  bridgeUrl: string
): Promise<LocalClaudeSession[]> {
  const res = await fetch(`${cleanUrl(bridgeUrl)}/sessions`);
  if (!res.ok) {
    throw new Error('No se pudo leer sesiones locales de Claude Code.');
  }
  const data = (await res.json()) as { sessions?: LocalClaudeSession[] };
  return Array.isArray(data.sessions) ? data.sessions : [];
}
