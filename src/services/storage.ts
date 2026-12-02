import { AppDataState } from '../types/domain';
import { createSeedState, DEFAULT_CONNECTIONS, DEFAULT_OFFICE_BG } from '../data/seed';

const STORAGE_KEY = 'orquestador_hq_2d_v3';

export function loadAppState(): AppDataState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveAppState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (
      !Array.isArray(parsed.workspaces) ||
      !Array.isArray(parsed.projects) ||
      !Array.isArray(parsed.missions) ||
      parsed.workspaces.length === 0
    ) {
      const seed = createSeedState();
      saveAppState(seed);
      return seed;
    }

    const activeWorkspaceId = parsed.workspaces.some((w) => w.id === parsed.activeWorkspaceId)
      ? (parsed.activeWorkspaceId as string)
      : parsed.workspaces[0].id;

    const projectInWorkspace = parsed.projects.find(
      (p) => p.id === parsed.activeProjectId && p.workspaceId === activeWorkspaceId
    );
    const fallbackProject = parsed.projects.find((p) => p.workspaceId === activeWorkspaceId);

    const mergedConnections = {
      ...DEFAULT_CONNECTIONS,
      ...(parsed.connections ?? {}),
    };
    if (mergedConnections.gmailAddress === 'asliper86@gmail.com') {
      mergedConnections.gmailAddress = DEFAULT_CONNECTIONS.gmailAddress;
    }
    if (mergedConnections.geminiAccountEmail === 'asliper86@gmail.com') {
      mergedConnections.geminiAccountEmail = DEFAULT_CONNECTIONS.geminiAccountEmail;
    }

    return {
      workspaces: parsed.workspaces,
      projects: parsed.projects.map((p) => ({
        ...p,
        officeBackgroundUrl: p.officeBackgroundUrl || DEFAULT_OFFICE_BG,
        agents: p.agents.map((a, idx) => ({
          ...a,
          isCore: typeof a.isCore === 'boolean' ? a.isCore : idx < 4,
          sprite:
            a.sprite.mode === 'pixel_person' && a.sprite.src.startsWith('http')
              ? { ...a.sprite, src: '' }
              : a.sprite,
        })),
      })),
      missions: parsed.missions,
      chatsByProject:
        parsed.chatsByProject && typeof parsed.chatsByProject === 'object'
          ? parsed.chatsByProject
          : {},
      activeWorkspaceId,
      activeProjectId: projectInWorkspace?.id ?? fallbackProject?.id ?? '',
      connections: mergedConnections,
    };
  } catch {
    const seed = createSeedState();
    saveAppState(seed);
    return seed;
  }
}

export function saveAppState(state: AppDataState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function resetAppState(): AppDataState {
  const seed = createSeedState();
  saveAppState(seed);
  return seed;
}
