import { DEFAULT_CONNECTIONS, DEFAULT_OFFICE_BG } from '../data/seed';
import {
  AgentConfig,
  AppDataState,
  ConnectionsConfig,
  Mission,
  MissionLog,
  OfficeChatMessage,
  Project,
  Workspace,
} from '../types/domain';
import { getSupabaseClient } from './supabase';

function dataUrlToBlob(dataUrl: string): Blob | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeStart = header.indexOf(':') + 1;
  const mimeEnd = header.indexOf(';');
  const mime =
    mimeStart > 0 && mimeEnd > mimeStart
      ? header.slice(mimeStart, mimeEnd)
      : 'image/png';

  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function uploadSpriteDataUrl(
  userId: string,
  fileKey: string,
  dataUrl: string
): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }

  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return dataUrl;

  const safeName = fileKey
    .toLowerCase()
    .split('')
    .map((ch) =>
      (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch === '-'
        ? ch
        : '-'
    )
    .join('');

  const objectPath = `${userId}/${safeName}.png`;
  const { error } = await supabase.storage.from('sprites').upload(objectPath, blob, {
    contentType: blob.type || 'image/png',
    upsert: true,
  });

  if (error) {
    return dataUrl;
  }

  const { data } = supabase.storage.from('sprites').getPublicUrl(objectPath);
  return data.publicUrl ? `${data.publicUrl}?t=${Date.now()}` : dataUrl;
}

export async function pullStateFromCloud(
  userId: string
): Promise<AppDataState | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [
    wsRes,
    projRes,
    agentRes,
    misRes,
    logRes,
    chatRes,
    settingsRes,
  ] = await Promise.all([
    supabase.from('workspaces').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('projects').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('agents').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('missions').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('mission_logs').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('office_chats').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if (wsRes.error || !wsRes.data || wsRes.data.length === 0) {
    return null;
  }

  const workspaces: Workspace[] = wsRes.data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    icon: String(row.icon ?? 'fa-rocket'),
    accent: (row.accent as Workspace['accent']) || 'cyan',
    createdAt: String(row.created_at),
  }));

  const agentsByProject = new Map<string, AgentConfig[]>();
  for (const row of agentRes.data ?? []) {
    const projectId = String(row.project_id);
    const list = agentsByProject.get(projectId) ?? [];
    list.push({
      id: String(row.id),
      role: row.role as AgentConfig['role'],
      roleLabel: String(row.role_label),
      characterName: String(row.character_name),
      tagline: String(row.tagline ?? ''),
      provider: row.provider as AgentConfig['provider'],
      accentColor: String(row.accent_color ?? '#38bdf8'),
      systemPrompt: String(row.system_prompt ?? ''),
      homeDepartment: row.home_department as AgentConfig['homeDepartment'],
      isCore: Boolean(row.is_core),
      sprite: row.sprite_config as AgentConfig['sprite'],
    });
    agentsByProject.set(projectId, list);
  }

  const projects: Project[] = (projRes.data ?? []).map((row) => ({
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: String(row.name),
    description: String(row.description ?? ''),
    techStack: String(row.tech_stack ?? ''),
    githubRepo: String(row.github_repo ?? ''),
    githubBranch: String(row.github_branch ?? 'main'),
    systemPrompt: String(row.system_prompt ?? ''),
    engineMode: row.engine_mode as Project['engineMode'],
    claudeBridgeMode: row.claude_bridge_mode as Project['claudeBridgeMode'],
    officeBackgroundUrl: String(row.office_background_url || DEFAULT_OFFICE_BG),
    agents: agentsByProject.get(String(row.id)) ?? [],
    createdAt: String(row.created_at),
  }));

  const logsByMission = new Map<string, MissionLog[]>();
  for (const row of logRes.data ?? []) {
    const missionId = String(row.mission_id);
    const list = logsByMission.get(missionId) ?? [];
    list.push({
      id: String(row.id),
      missionId,
      agentId: String(row.agent_id),
      agentName: String(row.agent_name),
      agentRole: row.agent_role as MissionLog['agentRole'],
      provider: row.provider as MissionLog['provider'],
      level: row.level as MissionLog['level'],
      message: String(row.message),
      timestamp: String(row.created_at),
    });
    logsByMission.set(missionId, list);
  }

  const missions: Mission[] = (misRes.data ?? []).map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    description: String(row.description ?? ''),
    status: row.status as Mission['status'],
    priority: row.priority as Mission['priority'],
    outputMarkdown: String(row.output_markdown ?? ''),
    githubIssueUrl: row.github_issue_url ? String(row.github_issue_url) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    logs: logsByMission.get(String(row.id)) ?? [],
  }));

  const chatsByProject: Record<string, OfficeChatMessage[]> = {};
  for (const row of chatRes.data ?? []) {
    const projectId = String(row.project_id);
    if (!chatsByProject[projectId]) {
      chatsByProject[projectId] = [];
    }
    chatsByProject[projectId].push({
      id: String(row.id),
      senderName: String(row.sender_name),
      senderType: row.sender_type as OfficeChatMessage['senderType'],
      provider: row.provider ? (row.provider as OfficeChatMessage['provider']) : undefined,
      department: row.department
        ? (row.department as OfficeChatMessage['department'])
        : undefined,
      text: String(row.text),
      timestamp: String(row.created_at),
    });
  }

  const settingsRow = settingsRes.data;
  const connections: ConnectionsConfig = {
    ...DEFAULT_CONNECTIONS,
    ...((settingsRow?.connections as Partial<ConnectionsConfig>) ?? {}),
  };

  const activeWorkspaceId = workspaces.some(
    (w) => w.id === settingsRow?.active_workspace_id
  )
    ? String(settingsRow?.active_workspace_id)
    : workspaces[0].id;

  const projectInWs = projects.find(
    (p) =>
      p.id === settingsRow?.active_project_id && p.workspaceId === activeWorkspaceId
  );
  const fallbackProj = projects.find((p) => p.workspaceId === activeWorkspaceId);

  return {
    workspaces,
    projects,
    missions,
    chatsByProject,
    activeWorkspaceId,
    activeProjectId: projectInWs?.id ?? fallbackProj?.id ?? '',
    connections,
  };
}

export async function pushStateToCloud(
  userId: string,
  state: AppDataState
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const wsRows = state.workspaces.map((w) => ({
    id: w.id,
    user_id: userId,
    name: w.name,
    description: w.description,
    icon: w.icon,
    accent: w.accent,
    created_at: w.createdAt,
  }));

  if (wsRows.length > 0) {
    await supabase.from('workspaces').upsert(wsRows);
  }

  const projRows = state.projects.map((p) => ({
    id: p.id,
    user_id: userId,
    workspace_id: p.workspaceId,
    name: p.name,
    description: p.description,
    tech_stack: p.techStack,
    github_repo: p.githubRepo,
    github_branch: p.githubBranch || 'main',
    system_prompt: p.systemPrompt,
    engine_mode: p.engineMode,
    claude_bridge_mode: p.claudeBridgeMode,
    office_background_url: p.officeBackgroundUrl,
    created_at: p.createdAt,
  }));

  if (projRows.length > 0) {
    await supabase.from('projects').upsert(projRows);
  }

  const agentRows = state.projects.flatMap((p) =>
    p.agents
      .filter((a) => !a.isTemporary)
      .map((a, idx) => ({
        id: a.id,
        user_id: userId,
        project_id: p.id,
        role: a.role,
        role_label: a.roleLabel,
        character_name: a.characterName,
        tagline: a.tagline,
        provider: a.provider,
        accent_color: a.accentColor,
        system_prompt: a.systemPrompt,
        home_department: a.homeDepartment || 'executive',
        is_core: Boolean(a.isCore),
        sprite_config: a.sprite,
        sort_order: idx,
      }))
  );

  if (agentRows.length > 0) {
    await supabase.from('agents').upsert(agentRows);
  }

  const missionRows = state.missions.map((m) => ({
    id: m.id,
    user_id: userId,
    project_id: m.projectId,
    title: m.title,
    description: m.description,
    status: m.status,
    priority: m.priority,
    output_markdown: m.outputMarkdown,
    github_issue_url: m.githubIssueUrl ?? null,
    created_at: m.createdAt,
    updated_at: m.updatedAt,
  }));

  if (missionRows.length > 0) {
    await supabase.from('missions').upsert(missionRows);
  }

  const logRows = state.missions.flatMap((m) =>
    m.logs.slice(-40).map((l) => ({
      id: l.id,
      user_id: userId,
      mission_id: m.id,
      agent_id: l.agentId,
      agent_name: l.agentName,
      agent_role: l.agentRole,
      provider: l.provider,
      level: l.level,
      message: l.message,
      created_at: l.timestamp,
    }))
  );

  if (logRows.length > 0) {
    await supabase.from('mission_logs').upsert(logRows);
  }

  const chatRows = Object.entries(state.chatsByProject).flatMap(
    ([projectId, messages]) =>
      messages.slice(-40).map((c) => ({
        id: c.id,
        user_id: userId,
        project_id: projectId,
        sender_name: c.senderName,
        sender_type: c.senderType,
        provider: c.provider ?? null,
        department: c.department ?? null,
        text: c.text,
        created_at: c.timestamp,
      }))
  );

  if (chatRows.length > 0) {
    await supabase.from('office_chats').upsert(chatRows);
  }

  await supabase.from('user_settings').upsert({
    user_id: userId,
    connections: state.connections,
    active_workspace_id: state.activeWorkspaceId,
    active_project_id: state.activeProjectId,
    updated_at: new Date().toISOString(),
  });
}

export async function deleteCloudRow(
  table: 'workspaces' | 'projects' | 'agents' | 'missions',
  id: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.from(table).delete().eq('id', id);
}

export function subscribeToCloudRealtime(
  userId: string,
  onRemoteChange: () => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => undefined;

  let timer: number | null = null;
  const trigger = () => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      onRemoteChange();
    }, 600);
  };

  const channel = supabase
    .channel(`hq-sync-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'workspaces', filter: `user_id=eq.${userId}` },
      trigger
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'projects', filter: `user_id=eq.${userId}` },
      trigger
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'agents', filter: `user_id=eq.${userId}` },
      trigger
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'missions', filter: `user_id=eq.${userId}` },
      trigger
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'office_chats', filter: `user_id=eq.${userId}` },
      trigger
    )
    .subscribe();

  return () => {
    if (timer) window.clearTimeout(timer);
    void supabase.removeChannel(channel);
  };
}
