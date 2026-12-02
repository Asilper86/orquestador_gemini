import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AgentModal } from './components/agents/AgentModal';
import { AgentRoster } from './components/agents/AgentRoster';
import { LoginScreen } from './components/auth/LoginScreen';
import { OfficeCanvas } from './components/canvas/OfficeCanvas';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { KanbanBoard } from './components/missions/KanbanBoard';
import { LiveConsoleAndOutput } from './components/missions/LiveConsoleAndOutput';
import {
  ClaudeHandoffModal,
  HandoffRequest,
} from './components/modals/ClaudeHandoffModal';
import { ClaudeSessionsModal } from './components/modals/ClaudeSessionsModal';
import { ConnectionsModal } from './components/modals/ConnectionsModal';
import { GitHubIssuesModal } from './components/modals/GitHubIssuesModal';
import { MissionModal } from './components/modals/MissionModal';
import { OfficeBgModal } from './components/modals/OfficeBgModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { WorkspaceModal } from './components/modals/WorkspaceModal';
import { createDefaultAgents, DEFAULT_OFFICE_BG } from './data/seed';
import { LocalClaudeSession } from './services/claudeBridge';
import {
  deleteCloudRow,
  pullStateFromCloud,
  pushStateToCloud,
  subscribeToCloudRealtime,
  uploadSpriteDataUrl,
} from './services/cloudSync';
import { fetchGitHubRepos } from './services/github';
import { DEPARTMENTS } from './services/officeMap';
import { runRealOrchestration } from './services/orchestratorClient';
import {
  createGeneratedAgentPersona,
  createIdleRuntimeMap,
  getHomeDepartment,
  runSimulatedOrchestration,
} from './services/simulator';
import { generateRealSpriteWithGemini } from './services/spriteFinder';
import { loadAppState, resetAppState, saveAppState } from './services/storage';
import {
  ALLOWED_OWNER_EMAIL,
  getSupabaseClient,
  isSupabaseConfigured,
} from './services/supabase';
import {
  AgentConfig,
  AgentRole,
  AgentRuntimeState,
  AppDataState,
  ClaudeBridgeMode,
  ConnectionsConfig,
  DepartmentId,
  EngineMode,
  GitHubIssueSummary,
  GitHubRepoSummary,
  Mission,
  MissionLog,
  MissionPriority,
  MissionStatus,
  OfficeChatMessage,
  Project,
  Workspace,
} from './types/domain';

const IDLE_ACTIVITIES: { dept: DepartmentId; emoji: string; text: string }[] = [
  { dept: 'lounge', emoji: '☕', text: 'A por un espresso rápido...' },
  { dept: 'lounge', emoji: '💧', text: 'Descanso en la cafetería' },
  { dept: 'meeting', emoji: '📋', text: 'Revisando la pizarra en War Room' },
];

type ActiveView = 'office' | 'team' | 'missions' | 'console';

export default function App() {
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authUser, setAuthUser] = useState<{ id: string; email: string } | null>(null);
  const [blockedEmailMsg, setBlockedEmailMsg] = useState('');
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced'>(
    'local'
  );
  const [cloudHydrated, setCloudHydrated] = useState(false);

  const [data, setData] = useState<AppDataState>(() => loadAppState());
  const [selectedMissionId, setSelectedMissionId] = useState<string>('');
  const [runtimeMap, setRuntimeMap] = useState<Record<string, AgentRuntimeState>>({});
  const [spawnedAgents, setSpawnedAgents] = useState<AgentConfig[]>([]);
  const [liveLogs, setLiveLogs] = useState<MissionLog[]>([]);
  const [runningMissionId, setRunningMissionId] = useState<string | null>(null);
  const [ambientLifeEnabled, setAmbientLifeEnabled] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('office');
  const [orchestrationError, setOrchestrationError] = useState<string>('');
  const [claudeSessionsOpen, setClaudeSessionsOpen] = useState(false);
  const [handoffState, setHandoffState] = useState<{
    request: HandoffRequest;
    resolve: (
      result:
        | { mode: 'manual'; output: string }
        | { mode: 'gemini_fallback' }
        | { mode: 'cancel' }
    ) => void;
  } | null>(null);

  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);

  const [editingAgent, setEditingAgent] = useState<AgentConfig | null>(null);
  const [workspaceModal, setWorkspaceModal] = useState<{
    open: boolean;
    editing: Workspace | null;
  }>({ open: false, editing: null });
  const [projectModal, setProjectModal] = useState<{
    open: boolean;
    editing: Project | null;
  }>({ open: false, editing: null });
  const [missionModal, setMissionModal] = useState<{
    open: boolean;
    editing: Mission | null;
  }>({ open: false, editing: null });
  const [officeBgOpen, setOfficeBgOpen] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [issuesModalOpen, setIssuesModalOpen] = useState(false);

  const cancelSimRef = useRef<(() => void) | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const latestDataRef = useRef(data);
  latestDataRef.current = data;

  useEffect(() => {
    saveAppState(data);
  }, [data]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const applySession = async (
      sessionUser: { id: string; email?: string } | null
    ) => {
      if (!sessionUser) {
        setAuthUser(null);
        setCloudHydrated(false);
        setCloudStatus('local');
        setAuthReady(true);
        return;
      }

      const email = (sessionUser.email || '').toLowerCase();
      if (email !== ALLOWED_OWNER_EMAIL) {
        await supabase.auth.signOut();
        setAuthUser(null);
        setBlockedEmailMsg(
          `La cuenta "${email}" no está autorizada. Solo puede entrar ${ALLOWED_OWNER_EMAIL}.`
        );
        setAuthReady(true);
        return;
      }

      setBlockedEmailMsg('');
      setAuthUser({ id: sessionUser.id, email });
      setAuthReady(true);
    };

    void supabase.auth.getSession().then(({ data: sessionData }) => {
      void applySession(sessionData.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session?.user ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    let active = true;

    const hydrateAndSubscribe = async () => {
      setCloudStatus('syncing');
      const remote = await pullStateFromCloud(authUser.id);
      if (!active) return;

      if (remote) {
        isApplyingRemoteRef.current = true;
        setData(remote);
        window.setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 400);
      } else {
        await pushStateToCloud(authUser.id, latestDataRef.current);
      }

      if (active) {
        setCloudHydrated(true);
        setCloudStatus('synced');
      }
    };

    void hydrateAndSubscribe();

    const unsubscribe = subscribeToCloudRealtime(authUser.id, () => {
      void pullStateFromCloud(authUser.id).then((remote) => {
        if (!active || !remote) return;
        isApplyingRemoteRef.current = true;
        setData(remote);
        window.setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 400);
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !cloudHydrated || isApplyingRemoteRef.current) return;
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    setCloudStatus('syncing');
    cloudSyncTimerRef.current = window.setTimeout(() => {
      void pushStateToCloud(authUser.id, data).finally(() => {
        setCloudStatus('synced');
      });
    }, 900);

    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [authUser, cloudHydrated, data]);

  const syncGitHubRepos = useCallback(
    async (
      username = data.connections.githubUsername,
      token = data.connections.githubToken
    ) => {
      if (!username.trim() && !token.trim()) return;
      setLoadingRepos(true);
      try {
        const list = await fetchGitHubRepos(username, token);
        setRepos(list);
      } catch {
        // Keep previous repos silently
      } finally {
        setLoadingRepos(false);
      }
    },
    [data.connections.githubUsername, data.connections.githubToken]
  );

  useEffect(() => {
    void syncGitHubRepos();
  }, [syncGitHubRepos]);

  const activeWorkspace = useMemo(
    () => data.workspaces.find((w) => w.id === data.activeWorkspaceId),
    [data.workspaces, data.activeWorkspaceId]
  );

  const activeProject = useMemo(
    () => data.projects.find((p) => p.id === data.activeProjectId),
    [data.projects, data.activeProjectId]
  );

  const allOfficeAgents = useMemo(() => {
    if (!activeProject) return [];
    return [...activeProject.agents, ...spawnedAgents];
  }, [activeProject, spawnedAgents]);

  const projectMissions = useMemo(
    () => data.missions.filter((m) => m.projectId === data.activeProjectId),
    [data.missions, data.activeProjectId]
  );

  const selectedMission = useMemo(() => {
    const found = projectMissions.find((m) => m.id === selectedMissionId);
    return found ?? projectMissions[0];
  }, [projectMissions, selectedMissionId]);

  useEffect(() => {
    if (cancelSimRef.current) {
      cancelSimRef.current();
      cancelSimRef.current = null;
      setRunningMissionId(null);
    }
    setSpawnedAgents([]);
    if (activeProject) {
      setRuntimeMap(createIdleRuntimeMap(activeProject.agents));
    } else {
      setRuntimeMap({});
    }
    setLiveLogs([]);
  }, [activeProject?.id]);

  useEffect(() => {
    if (!activeProject || runningMissionId || !ambientLifeEnabled) return;

    const timer = window.setInterval(() => {
      const agents = activeProject.agents;
      if (agents.length === 0) return;
      const chosen = agents[Math.floor(Math.random() * agents.length)];

      setRuntimeMap((prev) => {
        const current = prev[chosen.id];
        if (!current) return prev;
        const home = getHomeDepartment(chosen.role, chosen.homeDepartment);

        if (current.targetDepartment !== home) {
          return {
            ...prev,
            [chosen.id]: {
              ...current,
              status: 'idle',
              targetDepartment: home,
              activityEmoji: '💼',
              bubbleText: `Volviendo a ${DEPARTMENTS[home].shortName}`,
            },
          };
        }

        const act =
          IDLE_ACTIVITIES[Math.floor(Math.random() * IDLE_ACTIVITIES.length)];
        return {
          ...prev,
          [chosen.id]: {
            ...current,
            status: 'idle',
            targetDepartment: act.dept,
            activityEmoji: act.emoji,
            bubbleText: act.text,
          },
        };
      });
    }, 6500);

    return () => window.clearInterval(timer);
  }, [activeProject, runningMissionId, ambientLifeEnabled]);

  useEffect(() => {
    return () => {
      if (cancelSimRef.current) {
        cancelSimRef.current();
      }
    };
  }, []);

  const projectChatMessages = useMemo(() => {
    if (!activeProject) return [];
    const saved = data.chatsByProject[activeProject.id];
    if (saved && saved.length > 0) return saved;
    return [
      {
        id: `chat-welcome-${activeProject.id}`,
        senderName: 'Rayo McQueen · Dirección',
        senderType: 'agent' as const,
        provider: 'gemini' as const,
        department: 'executive' as const,
        text: `¡Oficina 2D activa para ${activeProject.name}! Usa /tarea <título>, /spawn dev|qa|ui, /reunion, /cafe o pulsa "+ A tarea" en cualquier mensaje para convertirlo en misión.`,
        timestamp: activeProject.createdAt,
      },
    ];
  }, [activeProject, data.chatsByProject]);

  const appendChat = (msg: Omit<OfficeChatMessage, 'id' | 'timestamp'>) => {
    const projectId = activeProject?.id;
    if (!projectId) return;
    const entry: OfficeChatMessage = {
      ...msg,
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    setData((prev) => {
      const current = prev.chatsByProject[projectId] ?? [];
      return {
        ...prev,
        chatsByProject: {
          ...prev.chatsByProject,
          [projectId]: [...current.slice(-40), entry],
        },
      };
    });
  };

  const hydrateAgentRealSprite = useCallback(
    (agentId: string, name: string, roleLabel: string, isTemporary: boolean) => {
      void generateRealSpriteWithGemini({ name, roleLabel }).then(async (res) => {
        if (!res.ok || !res.spriteUrl) return;
        const url =
          authUser && !isTemporary && res.spriteUrl.startsWith('data:image/')
            ? await uploadSpriteDataUrl(authUser.id, `agent-${name}`, res.spriteUrl)
            : res.spriteUrl;
        if (isTemporary) {
          setSpawnedAgents((prev) =>
            prev.map((a) =>
              a.id === agentId
                ? { ...a, sprite: { ...a.sprite, mode: 'static', src: url } }
                : a
            )
          );
        } else {
          setData((prev) => ({
            ...prev,
            projects: prev.projects.map((p) => ({
              ...p,
              agents: p.agents.map((a) =>
                a.id === agentId
                  ? { ...a, sprite: { ...a.sprite, mode: 'static', src: url } }
                  : a
              ),
            })),
          }));
        }
      });
    },
    [authUser]
  );

  const handleGenerateAgent = (role: AgentRole, customName?: string) => {
    if (!activeProject) return;
    const newPerson = createGeneratedAgentPersona({
      role,
      engineMode: activeProject.engineMode,
      name: customName,
      isTemporary: false,
      excludeNames: allOfficeAgents.map((a) => a.characterName),
    });
    const dest = getHomeDepartment(newPerson.role, newPerson.homeDepartment);

    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id ? { ...p, agents: [...p.agents, newPerson] } : p
      ),
    }));

    hydrateAgentRealSprite(
      newPerson.id,
      newPerson.characterName,
      newPerson.roleLabel,
      false
    );

    setRuntimeMap((prev) => ({
      ...prev,
      [newPerson.id]: {
        agentId: newPerson.id,
        status: 'walking',
        targetDepartment: dest,
        activityEmoji: '🚪',
        bubbleText: `¡Hola! Entrando a ${DEPARTMENTS[dest].shortName}`,
        progress: 0,
      },
    }));

    window.setTimeout(() => {
      setRuntimeMap((prev) => {
        const entry = prev[newPerson.id];
        if (!entry) return prev;
        return {
          ...prev,
          [newPerson.id]: {
            ...entry,
            status: 'idle',
            activityEmoji: '👋',
            bubbleText: `Listo en ${DEPARTMENTS[dest].shortName}`,
          },
        };
      });
    }, 4200);

    appendChat({
      senderName: `${newPerson.characterName} · ${DEPARTMENTS[dest].shortName}`,
      senderType: 'agent',
      provider: newPerson.provider,
      text: `¡Me uno al equipo! Acabo de entrar por la puerta hacia ${DEPARTMENTS[dest].name} (${newPerson.provider.toUpperCase()}).`,
    });
  };

  const handleRemoveAgent = (agentId: string) => {
    if (!activeProject) return;
    const target = activeProject.agents.find((a) => a.id === agentId);
    if (!target || target.isCore) return;

    setRuntimeMap((prev) => ({
      ...prev,
      [agentId]: {
        ...(prev[agentId] ?? {
          agentId,
          status: 'walking',
          bubbleText: '',
          targetDepartment: 'lounge',
          progress: 0,
        }),
        status: 'walking',
        activityEmoji: '👋',
        bubbleText: '¡Hasta pronto! Saliendo...',
        exiting: true,
      },
    }));

    window.setTimeout(() => {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === activeProject.id
            ? { ...p, agents: p.agents.filter((a) => a.id !== agentId) }
            : p
        ),
      }));
      if (authUser) {
        void deleteCloudRow('agents', agentId);
      }
    }, 2800);
  };

  const handleQuickCommand = (command: 'meeting' | 'lounge' | 'home') => {
    if (!activeProject || runningMissionId) return;

    const nextMap: Record<string, AgentRuntimeState> = {};
    for (const agent of activeProject.agents) {
      const home = getHomeDepartment(agent.role, agent.homeDepartment);
      if (command === 'meeting') {
        nextMap[agent.id] = {
          agentId: agent.id,
          status: 'idle',
          targetDepartment: 'meeting',
          activityEmoji: '📋',
          bubbleText: 'Yendo a War Room',
          progress: 0,
        };
      } else if (command === 'lounge') {
        nextMap[agent.id] = {
          agentId: agent.id,
          status: 'idle',
          targetDepartment: 'lounge',
          activityEmoji: '☕',
          bubbleText: '¡Pausa para café!',
          progress: 0,
        };
      } else {
        nextMap[agent.id] = {
          agentId: agent.id,
          status: 'idle',
          targetDepartment: home,
          activityEmoji: '',
          bubbleText: '',
          progress: 0,
        };
      }
    }
    setRuntimeMap(nextMap);
  };

  const handleSelectDepartment = (dept: DepartmentId) => {
    if (!activeProject || runningMissionId) return;
    const orchestrator = activeProject.agents.find((a) => a.role === 'orchestrator');
    if (!orchestrator) return;

    setRuntimeMap((prev) => ({
      ...prev,
      [orchestrator.id]: {
        ...(prev[orchestrator.id] ?? {
          agentId: orchestrator.id,
          status: 'idle',
          bubbleText: '',
          targetDepartment: 'executive',
          progress: 0,
        }),
        status: 'idle',
        targetDepartment: dept,
        activityEmoji: '👀',
        bubbleText: `Inspeccionando ${DEPARTMENTS[dept].shortName}`,
      },
    }));
  };

  const handleSendChat = (text: string) => {
    appendChat({
      senderName: data.connections.githubUsername || 'Tú',
      senderType: 'user',
      text,
    });

    if (!activeProject) return;
    const lower = text.toLowerCase().trim();

    if (lower.startsWith('/spawn')) {
      const rawArg = text.trim().slice(6).trim();
      const arg = rawArg.toLowerCase();
      if (arg === 'qa') {
        handleGenerateAgent('analyst_qa');
      } else if (arg === 'ui' || arg === 'design') {
        handleGenerateAgent('creative');
      } else if (arg === 'dev' || arg === '') {
        handleGenerateAgent('developer');
      } else {
        handleGenerateAgent('developer', rawArg);
      }
      return;
    }

    if (lower === '/reunion') {
      handleQuickCommand('meeting');
      appendChat({
        senderName: 'Rayo McQueen · Dirección',
        senderType: 'agent',
        provider: 'gemini',
        text: '¡Equipo a la Sala de Reuniones! Todos caminando por el pasillo hacia War Room.',
      });
      return;
    }

    if (lower === '/cafe') {
      handleQuickCommand('lounge');
      appendChat({
        senderName: 'Willy Wonka · Diseño UI',
        senderType: 'agent',
        provider: 'gemini',
        text: '¡Descanso oficial! Vamos a la Cafetería a recargar creatividad.',
      });
      return;
    }

    if (lower === '/despachos') {
      handleQuickCommand('home');
      appendChat({
        senderName: 'Rayo McQueen · Dirección',
        senderType: 'agent',
        provider: 'gemini',
        text: 'Cada agente regresa a su departamento listo para recibir misiones.',
      });
      return;
    }

    if (lower.startsWith('/tarea')) {
      const taskText = text.trim().slice(6).trim();
      if (taskText) {
        const now = new Date().toISOString();
        const mission: Mission = {
          id: `mis-chat-${Date.now()}`,
          projectId: activeProject.id,
          title: taskText.length > 72 ? `${taskText.slice(0, 69)}...` : taskText,
          description: taskText,
          status: 'pending',
          priority: 'high',
          createdAt: now,
          updatedAt: now,
          outputMarkdown: '',
          logs: [],
        };
        setData((prev) => ({
          ...prev,
          missions: [mission, ...prev.missions],
        }));
        setSelectedMissionId(mission.id);
        appendChat({
          senderName: 'Rayo McQueen · Dirección',
          senderType: 'agent',
          provider: 'gemini',
          text: `Misión añadida al Kanban: "${mission.title}". Puedes lanzarla desde la pestaña Misiones o con el botón superior.`,
        });
        return;
      }
    }

    if (lower === '/status') {
      const summary = allOfficeAgents
        .map((a) => {
          const dept =
            runtimeMap[a.id]?.targetDepartment ??
            getHomeDepartment(a.role, a.homeDepartment);
          return `${a.characterName}: ${DEPARTMENTS[dept].shortName}`;
        })
        .join(' · ');
      appendChat({
        senderName: 'Sistema de Oficina',
        senderType: 'system',
        text: `Ubicación actual (${allOfficeAgents.length} personas) — ${summary}`,
      });
      return;
    }

    if (lower.includes('bug') || lower.includes('error') || lower.includes('test')) {
      const qa = activeProject.agents.find((a) => a.role === 'analyst_qa');
      if (qa) {
        setRuntimeMap((prev) => ({
          ...prev,
          [qa.id]: {
            ...prev[qa.id],
            targetDepartment: 'qa_lab',
            status: 'working',
            activityEmoji: '🧪',
            bubbleText: 'Analizando reporte en el Lab QA...',
          },
        }));
        appendChat({
          senderName: `${qa.characterName} · Lab QA`,
          senderType: 'agent',
          provider: qa.provider,
          text: 'Recibido. Voy al Laboratorio QA para aislar el caso borde con 99.1% de precisión.',
        });
        return;
      }
    }

    if (lower.includes('ui') || lower.includes('diseño') || lower.includes('css')) {
      const designer = activeProject.agents.find((a) => a.role === 'creative');
      if (designer) {
        setRuntimeMap((prev) => ({
          ...prev,
          [designer.id]: {
            ...prev[designer.id],
            targetDepartment: 'design',
            status: 'working',
            activityEmoji: '🎨',
            bubbleText: 'Bocetando en Estudio Creativo...',
          },
        }));
        appendChat({
          senderName: `${designer.characterName} · Diseño UI`,
          senderType: 'agent',
          provider: designer.provider,
          text: '¡Pura imaginación! Ya estoy en el Estudio Creativo preparando la propuesta visual.',
        });
        return;
      }
    }

    appendChat({
      senderName: 'Rayo McQueen · Dirección',
      senderType: 'agent',
      provider: 'gemini',
      text: `Anotado en ${activeProject.name}. Usa /spawn dev|qa|ui para generar una persona nueva o lanza "Simular Orquestación".`,
    });
  };

  const stopSimulation = () => {
    if (cancelSimRef.current) {
      cancelSimRef.current();
      cancelSimRef.current = null;
    }
    setRunningMissionId(null);
    setSpawnedAgents([]);
    if (activeProject) {
      setRuntimeMap(createIdleRuntimeMap(activeProject.agents));
    }
  };

  const startRealOrchestration = (targetMission?: Mission) => {
    if (!activeProject) return;
    if (cancelSimRef.current) {
      cancelSimRef.current();
    }

    let missionToRun = targetMission ?? selectedMission;
    if (!missionToRun) {
      const now = new Date().toISOString();
      const autoMission: Mission = {
        id: `mis-${Date.now()}`,
        projectId: activeProject.id,
        title: `Auditoría y plan técnico · ${activeProject.name}`,
        description: `Analiza la arquitectura del proyecto ${activeProject.name} (${activeProject.techStack}), propón mejoras concretas con código y un checklist QA.`,
        status: 'pending',
        priority: 'high',
        createdAt: now,
        updatedAt: now,
        outputMarkdown: '',
        logs: [],
      };
      setData((prev) => ({
        ...prev,
        missions: [autoMission, ...prev.missions],
      }));
      missionToRun = autoMission;
    }

    setOrchestrationError('');
    setSelectedMissionId(missionToRun.id);
    setLiveLogs([]);
    setSpawnedAgents([]);
    setRunningMissionId(missionToRun.id);
    setActiveView('office');

    appendChat({
      senderName: 'Rayo McQueen · Dirección',
      senderType: 'agent',
      provider: 'gemini',
      text: `Ejecutando con Gemini real (/api/orchestrate): "${missionToRun.title}".`,
    });

    const missionId = missionToRun.id;
    cancelSimRef.current = runRealOrchestration(
      activeProject,
      missionToRun,
      data.connections.claudeBridgeUrl,
      {
        onRuntimeChange: (states) => setRuntimeMap(states),
        onSpawnAgent: (subagent) => {
          setSpawnedAgents((prev) => [...prev, subagent]);
          hydrateAgentRealSprite(
            subagent.id,
            subagent.characterName,
            subagent.roleLabel,
            true
          );
        },
        onDespawnAgent: (agentId) => {
          setSpawnedAgents((prev) => prev.filter((a) => a.id !== agentId));
        },
        onLog: (log) => {
          setLiveLogs((prev) => [...prev, log]);
          setData((prev) => ({
            ...prev,
            missions: prev.missions.map((m) =>
              m.id === missionId ? { ...m, logs: [...m.logs, log] } : m
            ),
          }));
        },
        onMissionStatus: (id, status) => {
          setData((prev) => ({
            ...prev,
            missions: prev.missions.map((m) =>
              m.id === id
                ? { ...m, status, updatedAt: new Date().toISOString() }
                : m
            ),
          }));
        },
        onMissionComplete: (id, markdown) => {
          setData((prev) => ({
            ...prev,
            missions: prev.missions.map((m) =>
              m.id === id
                ? {
                    ...m,
                    outputMarkdown: markdown,
                    updatedAt: new Date().toISOString(),
                  }
                : m
            ),
          }));
          appendChat({
            senderName: 'Rayo McQueen · Dirección',
            senderType: 'agent',
            provider: 'gemini',
            text:
              activeProject.engineMode === 'gemini_claude'
                ? 'Ka-Chow! Orquestación híbrida Gemini + Claude finalizada. Revisa el entregable en Chat & Docs.'
                : 'Ka-Chow! Orquestación real con Gemini finalizada. Revisa el entregable en Chat & Docs.',
          });
        },
        onRequestHandoff: (request) =>
          new Promise((resolve) => {
            setHandoffState({ request, resolve });
          }),
        onError: (message) => {
          setOrchestrationError(message);
        },
        onFinish: () => {
          cancelSimRef.current = null;
          setRunningMissionId(null);
        },
      }
    );
  };

  const startSimulation = (targetMission?: Mission) => {
    if (!activeProject) return;
    setOrchestrationError('');
    if (cancelSimRef.current) {
      cancelSimRef.current();
    }

    let missionToRun = targetMission ?? selectedMission;
    if (!missionToRun) {
      const now = new Date().toISOString();
      const autoMission: Mission = {
        id: `mis-${Date.now()}`,
        projectId: activeProject.id,
        title: `Simulación con personas dinámicas · ${activeProject.name}`,
        description:
          'Cada paso delegado genera una persona pixel-art que entra al edificio, trabaja en su departamento y sale al completar.',
        status: 'pending',
        priority: 'high',
        createdAt: now,
        updatedAt: now,
        outputMarkdown: '',
        logs: [],
      };
      setData((prev) => ({
        ...prev,
        missions: [autoMission, ...prev.missions],
      }));
      missionToRun = autoMission;
    }

    setSelectedMissionId(missionToRun.id);
    setLiveLogs([]);
    setSpawnedAgents([]);
    setRunningMissionId(missionToRun.id);
    setActiveView('office');

    appendChat({
      senderName: 'Rayo McQueen · Dirección',
      senderType: 'agent',
      provider: 'gemini',
      text: `Lanzando "${missionToRun.title}". Generando subagentes especialistas en la puerta principal...`,
    });

    const missionId = missionToRun.id;
    cancelSimRef.current = runSimulatedOrchestration(activeProject, missionToRun, {
      onRuntimeChange: (states) => setRuntimeMap(states),
      onSpawnAgent: (subagent) => {
        setSpawnedAgents((prev) => [...prev, subagent]);
        hydrateAgentRealSprite(
          subagent.id,
          subagent.characterName,
          subagent.roleLabel,
          true
        );
      },
      onDespawnAgent: (agentId) => {
        setSpawnedAgents((prev) => prev.filter((a) => a.id !== agentId));
      },
      onLog: (log) => {
        setLiveLogs((prev) => [...prev, log]);
        setData((prev) => ({
          ...prev,
          missions: prev.missions.map((m) =>
            m.id === missionId ? { ...m, logs: [...m.logs, log] } : m
          ),
        }));
      },
      onMissionStatus: (id, status) => {
        setData((prev) => ({
          ...prev,
          missions: prev.missions.map((m) =>
            m.id === id
              ? { ...m, status, updatedAt: new Date().toISOString() }
              : m
          ),
        }));
      },
      onMissionComplete: (id, markdown) => {
        setData((prev) => ({
          ...prev,
          missions: prev.missions.map((m) =>
            m.id === id
              ? {
                  ...m,
                  outputMarkdown: markdown,
                  updatedAt: new Date().toISOString(),
                }
              : m
          ),
        }));
        appendChat({
          senderName: 'Rayo McQueen · Dirección',
          senderType: 'agent',
          provider: 'gemini',
          text: 'Ka-Chow! Todos los subagentes completaron su trabajo y el reporte Markdown está listo.',
        });
      },
      onFinish: () => {
        cancelSimRef.current = null;
        setRunningMissionId(null);
      },
    });
  };

  const handleSelectWorkspace = (workspaceId: string) => {
    const firstProject = data.projects.find((p) => p.workspaceId === workspaceId);
    setData((prev) => ({
      ...prev,
      activeWorkspaceId: workspaceId,
      activeProjectId: firstProject?.id ?? '',
    }));
  };

  const handleSelectProject = (projectId: string) => {
    setData((prev) => ({
      ...prev,
      activeProjectId: projectId,
    }));
  };

  const handleSaveWorkspace = (
    payload: Omit<Workspace, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      setData((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === existingId ? { ...w, ...payload } : w
        ),
      }));
    } else {
      const id = `ws-${Date.now()}`;
      const nextWs: Workspace = {
        id,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        workspaces: [...prev.workspaces, nextWs],
        activeWorkspaceId: id,
        activeProjectId: '',
      }));
    }
    setWorkspaceModal({ open: false, editing: null });
  };

  const handleDeleteWorkspace = (workspaceId: string) => {
    if (data.workspaces.length <= 1) return;
    const remainingWorkspaces = data.workspaces.filter((w) => w.id !== workspaceId);
    const removedProjectIds = new Set(
      data.projects.filter((p) => p.workspaceId === workspaceId).map((p) => p.id)
    );
    const remainingProjects = data.projects.filter((p) => p.workspaceId !== workspaceId);
    const remainingMissions = data.missions.filter(
      (m) => !removedProjectIds.has(m.projectId)
    );

    const nextWsId =
      data.activeWorkspaceId === workspaceId
        ? remainingWorkspaces[0].id
        : data.activeWorkspaceId;
    const nextProj = remainingProjects.find((p) => p.workspaceId === nextWsId);

    setData((prev) => ({
      ...prev,
      workspaces: remainingWorkspaces,
      projects: remainingProjects,
      missions: remainingMissions,
      activeWorkspaceId: nextWsId,
      activeProjectId:
        prev.activeWorkspaceId === workspaceId
          ? nextProj?.id ?? ''
          : prev.activeProjectId,
    }));
    if (authUser) {
      void deleteCloudRow('workspaces', workspaceId);
    }
  };

  const handleSaveProject = (
    payload: {
      workspaceId: string;
      name: string;
      description: string;
      techStack: string;
      githubRepo: string;
      githubBranch: string;
      systemPrompt: string;
      engineMode: EngineMode;
      claudeBridgeMode: ClaudeBridgeMode;
    },
    existingId?: string
  ) => {
    if (existingId) {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((proj) => {
          if (proj.id !== existingId) return proj;
          const syncedAgents = proj.agents.map((agent) => {
            if (payload.engineMode === 'gemini_only') {
              return { ...agent, provider: 'gemini' as const, accentColor: '#38bdf8' };
            }
            if (agent.role === 'developer' || agent.role === 'analyst_qa') {
              return { ...agent, provider: 'claude' as const, accentColor: '#f59e0b' };
            }
            return agent;
          });
          return {
            ...proj,
            ...payload,
            agents: syncedAgents,
          };
        }),
      }));
    } else {
      const id = `proj-${Date.now()}`;
      const nextProject: Project = {
        id,
        ...payload,
        officeBackgroundUrl: DEFAULT_OFFICE_BG,
        agents: createDefaultAgents(id, payload.engineMode),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        projects: [...prev.projects, nextProject],
        activeProjectId: id,
      }));
    }
    setProjectModal({ open: false, editing: null });
  };

  const handleDeleteProject = (projectId: string) => {
    const remainingProjects = data.projects.filter((p) => p.id !== projectId);
    const remainingMissions = data.missions.filter((m) => m.projectId !== projectId);
    const fallbackProject = remainingProjects.find(
      (p) => p.workspaceId === data.activeWorkspaceId
    );

    setData((prev) => ({
      ...prev,
      projects: remainingProjects,
      missions: remainingMissions,
      activeProjectId:
        prev.activeProjectId === projectId
          ? fallbackProject?.id ?? ''
          : prev.activeProjectId,
    }));
    if (authUser) {
      void deleteCloudRow('projects', projectId);
    }
  };

  const handleSaveAgent = async (updated: AgentConfig) => {
    if (!activeProject) return;
    let finalAgent = updated;
    if (
      authUser &&
      !updated.isTemporary &&
      updated.sprite.src.startsWith('data:image/')
    ) {
      const publicUrl = await uploadSpriteDataUrl(
        authUser.id,
        `agent-${updated.id}`,
        updated.sprite.src
      );
      finalAgent = {
        ...updated,
        sprite: { ...updated.sprite, src: publicUrl },
      };
    }

    if (finalAgent.isTemporary) {
      setSpawnedAgents((prev) =>
        prev.map((a) => (a.id === finalAgent.id ? finalAgent : a))
      );
    } else {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                agents: p.agents.map((a) =>
                  a.id === finalAgent.id ? finalAgent : a
                ),
              }
            : p
        ),
      }));
    }
    setEditingAgent(null);
  };

  const handleSaveOfficeBg = async (url: string) => {
    if (!activeProject) return;
    const finalUrl =
      authUser && url.startsWith('data:image/')
        ? await uploadSpriteDataUrl(authUser.id, `bg-${activeProject.id}`, url)
        : url;

    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id ? { ...p, officeBackgroundUrl: finalUrl } : p
      ),
    }));
    setOfficeBgOpen(false);
  };

  const handleSaveConnections = (
    updated: ConnectionsConfig,
    fetchedRepos?: GitHubRepoSummary[]
  ) => {
    setData((prev) => ({
      ...prev,
      connections: updated,
    }));
    if (fetchedRepos) {
      setRepos(fetchedRepos);
    } else {
      void syncGitHubRepos(updated.githubUsername, updated.githubToken);
    }
    setConnectionsOpen(false);
  };

  const handleImportIssue = (issue: GitHubIssueSummary) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const mission: Mission = {
      id: `mis-gh-${issue.id}-${Date.now()}`,
      projectId: activeProject.id,
      title: `[#${issue.number}] ${issue.title}`,
      description:
        issue.body.trim() ||
        `Issue importada desde ${activeProject.githubRepo} (${issue.htmlUrl})`,
      status: 'pending',
      priority: 'high',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
      githubIssueUrl: issue.htmlUrl,
    };
    setData((prev) => ({
      ...prev,
      missions: [mission, ...prev.missions],
    }));
    setSelectedMissionId(mission.id);
    setIssuesModalOpen(false);
  };

  const handleCreateMissionFromChat = (msg: OfficeChatMessage) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const cleanText = msg.text.trim();
    const mission: Mission = {
      id: `mis-chat-${Date.now()}`,
      projectId: activeProject.id,
      title: cleanText.length > 70 ? `${cleanText.slice(0, 67)}...` : cleanText,
      description: `Creada desde Chat (${msg.senderName}): ${cleanText}`,
      status: 'pending',
      priority: 'medium',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
    };
    setData((prev) => ({
      ...prev,
      missions: [mission, ...prev.missions],
    }));
    setSelectedMissionId(mission.id);
    setActiveView('missions');
  };

  const handleImportClaudeSessionAsMission = (session: LocalClaudeSession) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const mission: Mission = {
      id: `mis-claude-${session.id}-${Date.now()}`,
      projectId: activeProject.id,
      title: `[Claude · ${session.projectFolder}] ${
        session.preview.length > 56
          ? `${session.preview.slice(0, 53)}...`
          : session.preview
      }`,
      description: `Sesión importada de Claude Code Local (${session.cwd || session.projectFolder}):\n${session.preview}`,
      status: 'pending',
      priority: 'high',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
    };
    setData((prev) => ({
      ...prev,
      missions: [mission, ...prev.missions],
    }));
    setSelectedMissionId(mission.id);
    setClaudeSessionsOpen(false);
    setActiveView('missions');
  };

  const handleImportClaudeSessionAsProject = (session: LocalClaudeSession) => {
    const now = new Date().toISOString();
    const projectId = `proj-claude-${Date.now()}`;
    const nextProject: Project = {
      id: projectId,
      workspaceId: data.activeWorkspaceId,
      name: session.projectFolder,
      description: `Proyecto importado desde Claude Code Local (${session.cwd || 'local'})`,
      techStack: 'Claude Code Local, TypeScript',
      githubRepo: '',
      githubBranch: 'main',
      systemPrompt: `Contexto inicial de sesión Claude Code: ${session.preview}`,
      engineMode: 'gemini_claude',
      claudeBridgeMode: 'claude_code_local',
      officeBackgroundUrl: DEFAULT_OFFICE_BG,
      agents: createDefaultAgents(projectId, 'gemini_claude'),
      createdAt: now,
    };
    const initialMission: Mission = {
      id: `mis-claude-${Date.now()}`,
      projectId,
      title:
        session.preview.length > 68
          ? `${session.preview.slice(0, 65)}...`
          : session.preview,
      description: session.preview,
      status: 'pending',
      priority: 'high',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
    };
    setData((prev) => ({
      ...prev,
      projects: [...prev.projects, nextProject],
      missions: [initialMission, ...prev.missions],
      activeProjectId: projectId,
    }));
    setSelectedMissionId(initialMission.id);
    setClaudeSessionsOpen(false);
    setActiveView('missions');
  };

  const handleSaveMission = (
    payload: {
      title: string;
      description: string;
      priority: MissionPriority;
      status: MissionStatus;
    },
    existingId?: string
  ) => {
    if (!activeProject) return;
    const now = new Date().toISOString();

    if (existingId) {
      setData((prev) => ({
        ...prev,
        missions: prev.missions.map((m) =>
          m.id === existingId ? { ...m, ...payload, updatedAt: now } : m
        ),
      }));
    } else {
      const id = `mis-${Date.now()}`;
      const nextMission: Mission = {
        id,
        projectId: activeProject.id,
        ...payload,
        createdAt: now,
        updatedAt: now,
        outputMarkdown: '',
        logs: [],
      };
      setData((prev) => ({
        ...prev,
        missions: [nextMission, ...prev.missions],
      }));
      setSelectedMissionId(id);
    }
    setMissionModal({ open: false, editing: null });
  };

  const handleMoveMission = (missionId: string, nextStatus: MissionStatus) => {
    setData((prev) => ({
      ...prev,
      missions: prev.missions.map((m) =>
        m.id === missionId
          ? { ...m, status: nextStatus, updatedAt: new Date().toISOString() }
          : m
      ),
    }));
  };

  const handleDeleteMission = (missionId: string) => {
    setData((prev) => ({
      ...prev,
      missions: prev.missions.filter((m) => m.id !== missionId),
    }));
    if (selectedMissionId === missionId) {
      setSelectedMissionId('');
    }
    if (authUser) {
      void deleteCloudRow('missions', missionId);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  const handleResetDemo = () => {
    stopSimulation();
    const fresh = resetAppState();
    setData(fresh);
    setSelectedMissionId('');
    setLiveLogs([]);
  };

  if (isSupabaseConfigured && !authReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-950 text-xs text-slate-300">
        <i className="fa-solid fa-spinner fa-spin mr-2 text-cyan-400" />
        Conectando con Supabase...
      </div>
    );
  }

  if (isSupabaseConfigured && !authUser) {
    return <LoginScreen blockedEmailMessage={blockedEmailMsg} />;
  }

  const isOfficeLocked = activeView === 'office' && Boolean(activeProject);

  return (
    <div
      className={`flex flex-col lg:flex-row ${
        isOfficeLocked ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      }`}
    >
      <Sidebar
        workspaces={data.workspaces}
        projects={data.projects}
        activeWorkspaceId={data.activeWorkspaceId}
        activeProjectId={data.activeProjectId}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectWorkspace={handleSelectWorkspace}
        onSelectProject={handleSelectProject}
        onCreateWorkspace={() => setWorkspaceModal({ open: true, editing: null })}
        onEditWorkspace={(ws) => setWorkspaceModal({ open: true, editing: ws })}
        onDeleteWorkspace={handleDeleteWorkspace}
        onCreateProject={() => setProjectModal({ open: true, editing: null })}
        onEditProject={(proj) => setProjectModal({ open: true, editing: proj })}
        onDeleteProject={handleDeleteProject}
        onResetDemo={handleResetDemo}
        cloudStatus={cloudStatus}
        userEmail={authUser?.email}
        onSignOut={authUser ? () => void handleSignOut() : undefined}
      />

      <div
        className={`flex min-w-0 flex-1 flex-col ${
          isOfficeLocked ? 'min-h-0 overflow-hidden' : ''
        }`}
      >
        <Header
          workspace={activeWorkspace}
          project={activeProject}
          connections={data.connections}
          repoCount={repos.length}
          isRunning={Boolean(runningMissionId)}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onRunReal={() => startRealOrchestration()}
          onSimulate={() => startSimulation()}
          onStopExecution={stopSimulation}
          onEditProject={() =>
            activeProject && setProjectModal({ open: true, editing: activeProject })
          }
          onConfigureOfficeBg={() => setOfficeBgOpen(true)}
          onOpenConnections={() => setConnectionsOpen(true)}
          onOpenClaudeSessions={() => setClaudeSessionsOpen(true)}
          onImportGitHubIssues={() => setIssuesModalOpen(true)}
          onCreateMission={() => setMissionModal({ open: true, editing: null })}
        />

        {orchestrationError && (
          <div className="mx-3 mt-2 flex items-center justify-between gap-3 rounded-xl border border-rose-500/45 bg-rose-950/70 px-3.5 py-2 text-xs text-rose-200 sm:mx-4">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-triangle-exclamation text-rose-400" />
              <span>{orchestrationError}</span>
            </div>
            <button
              type="button"
              onClick={() => setOrchestrationError('')}
              className="shrink-0 rounded p-1 text-rose-300 hover:bg-rose-500/20"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        <main
          className={`mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-2 sm:gap-3 ${
            isOfficeLocked
              ? 'min-h-0 overflow-hidden p-1.5 pb-[68px] sm:p-3 lg:pb-3'
              : 'p-3 pb-24 sm:p-4 lg:pb-4'
          }`}
        >
          {!activeProject ? (
            <div className="glass-panel flex flex-1 flex-col items-center justify-center rounded-2xl p-8 text-center">
              <i className="fa-solid fa-folder-plus mb-3 text-4xl text-cyan-400" />
              <h2 className="text-lg font-bold text-slate-100">
                Crea tu primer proyecto en {activeWorkspace?.name ?? 'esta área'}
              </h2>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Cada proyecto cuenta con su propio modo de motor (Solo Gemini o Gemini + Claude), su oficina 2D por departamentos y generación dinámica de agentes.
              </p>
              <button
                type="button"
                onClick={() => setProjectModal({ open: true, editing: null })}
                className="mt-4 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950"
              >
                <i className="fa-solid fa-plus mr-1.5" />
                Crear proyecto
              </button>
            </div>
          ) : (
            <>
              <div className="hidden items-center justify-between gap-2 lg:flex">
                <div className="glass-card inline-flex items-center gap-1 rounded-2xl p-1">
                  {(
                    [
                      { id: 'office', label: 'Oficina 2D', icon: 'fa-building' },
                      {
                        id: 'team',
                        label: `Personajes (${allOfficeAgents.length})`,
                        icon: 'fa-users',
                      },
                      {
                        id: 'missions',
                        label: `Misiones (${projectMissions.length})`,
                        icon: 'fa-table-columns',
                      },
                      {
                        id: 'console',
                        label: `Chat & Docs (${liveLogs.length})`,
                        icon: 'fa-terminal',
                      },
                    ] as const
                  ).map((tab) => {
                    const isCurrent = activeView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveView(tab.id)}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold transition ${
                          isCurrent
                            ? 'bg-gradient-to-r from-cyan-500/25 to-sky-500/20 text-cyan-200 shadow-inner ring-1 ring-cyan-400/40'
                            : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                        }`}
                      >
                        <i className={`fa-solid ${tab.icon}`} />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {liveLogs.length > 0 && activeView === 'office' && (
                  <button
                    type="button"
                    onClick={() => setActiveView('console')}
                    className="glass-card flex max-w-md items-center gap-2 truncate rounded-xl px-3 py-1.5 text-[11px] text-slate-300 transition hover:border-cyan-400/50"
                  >
                    <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-cyan-400" />
                    <span className="truncate">
                      <strong className="text-cyan-300">
                        {liveLogs[liveLogs.length - 1].agentName}:
                      </strong>{' '}
                      {liveLogs[liveLogs.length - 1].message}
                    </span>
                  </button>
                )}
              </div>

              {activeView === 'office' && (
                <div className="flex min-h-0 flex-1 flex-col">
                  <OfficeCanvas
                    agents={allOfficeAgents}
                    runtimeMap={runtimeMap}
                    engineMode={activeProject.engineMode}
                    backgroundUrl={activeProject.officeBackgroundUrl}
                    activeMissionTitle={selectedMission?.title}
                    isSimulating={Boolean(runningMissionId)}
                    ambientLifeEnabled={ambientLifeEnabled}
                    onToggleAmbientLife={() => setAmbientLifeEnabled((v) => !v)}
                    onQuickCommand={handleQuickCommand}
                    onGenerateAgent={handleGenerateAgent}
                    onSelectDepartment={handleSelectDepartment}
                    onSelectAgent={(agent) => setEditingAgent(agent)}
                  />
                </div>
              )}

              {activeView === 'team' && (
                <AgentRoster
                  agents={allOfficeAgents}
                  runtimeMap={runtimeMap}
                  onSelectAgent={(agent) => setEditingAgent(agent)}
                  onGenerateAgent={handleGenerateAgent}
                  onRemoveAgent={handleRemoveAgent}
                />
              )}

              {activeView === 'missions' && (
                <KanbanBoard
                  missions={projectMissions}
                  selectedMissionId={selectedMission?.id ?? ''}
                  runningMissionId={runningMissionId}
                  onSelectMission={setSelectedMissionId}
                  onMoveMission={handleMoveMission}
                  onRunMissionReal={(mission) => startRealOrchestration(mission)}
                  onRunMissionSim={(mission) => startSimulation(mission)}
                  onEditMission={(mission) =>
                    setMissionModal({ open: true, editing: mission })
                  }
                  onDeleteMission={handleDeleteMission}
                  onCreateMission={() => setMissionModal({ open: true, editing: null })}
                />
              )}

              {activeView === 'console' && (
                <LiveConsoleAndOutput
                  agents={allOfficeAgents}
                  mission={selectedMission}
                  liveLogs={liveLogs}
                  chatMessages={projectChatMessages}
                  onSendChat={handleSendChat}
                  onCreateMissionFromChat={handleCreateMissionFromChat}
                  onClearLogs={() => setLiveLogs([])}
                />
              )}
            </>
          )}
        </main>

        <nav className="glass-panel safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/90 px-2 pt-1.5 lg:hidden">
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'office', label: 'Oficina', icon: 'fa-building' },
                { id: 'team', label: `Personajes`, icon: 'fa-users' },
                { id: 'missions', label: `Misiones`, icon: 'fa-table-columns' },
                { id: 'console', label: 'Chat/Docs', icon: 'fa-terminal' },
              ] as const
            ).map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-semibold transition active:scale-95 ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon} text-sm`} />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {editingAgent && activeProject && (
        <AgentModal
          agent={editingAgent}
          projectEngineMode={activeProject.engineMode}
          onClose={() => setEditingAgent(null)}
          onSave={(updated) => void handleSaveAgent(updated)}
        />
      )}

      {workspaceModal.open && (
        <WorkspaceModal
          workspace={workspaceModal.editing}
          onClose={() => setWorkspaceModal({ open: false, editing: null })}
          onSave={handleSaveWorkspace}
        />
      )}

      {projectModal.open && (
        <ProjectModal
          project={projectModal.editing}
          workspaceId={data.activeWorkspaceId}
          repos={repos}
          loadingRepos={loadingRepos}
          onSyncRepos={() => void syncGitHubRepos()}
          onClose={() => setProjectModal({ open: false, editing: null })}
          onSave={handleSaveProject}
        />
      )}

      {missionModal.open && (
        <MissionModal
          mission={missionModal.editing}
          onClose={() => setMissionModal({ open: false, editing: null })}
          onSave={handleSaveMission}
        />
      )}

      {officeBgOpen && activeProject && (
        <OfficeBgModal
          currentUrl={activeProject.officeBackgroundUrl}
          onClose={() => setOfficeBgOpen(false)}
          onSave={(url) => void handleSaveOfficeBg(url)}
        />
      )}

      {connectionsOpen && (
        <ConnectionsModal
          connections={data.connections}
          repos={repos}
          onClose={() => setConnectionsOpen(false)}
          onSave={handleSaveConnections}
        />
      )}

      {issuesModalOpen && activeProject?.githubRepo && (
        <GitHubIssuesModal
          repoFullName={activeProject.githubRepo}
          githubToken={data.connections.githubToken}
          onClose={() => setIssuesModalOpen(false)}
          onImportIssue={handleImportIssue}
        />
      )}

      {claudeSessionsOpen && (
        <ClaudeSessionsModal
          bridgeUrl={data.connections.claudeBridgeUrl}
          onClose={() => setClaudeSessionsOpen(false)}
          onImportAsMission={handleImportClaudeSessionAsMission}
          onImportAsProject={handleImportClaudeSessionAsProject}
        />
      )}

      {handoffState && (
        <ClaudeHandoffModal
          request={handoffState.request}
          onSubmitResponse={(output) => {
            const { resolve } = handoffState;
            setHandoffState(null);
            resolve({ mode: 'manual', output });
          }}
          onFallbackGemini={() => {
            const { resolve } = handoffState;
            setHandoffState(null);
            resolve({ mode: 'gemini_fallback' });
          }}
          onCancel={() => {
            const { resolve } = handoffState;
            setHandoffState(null);
            resolve({ mode: 'cancel' });
          }}
        />
      )}
    </div>
  );
}
