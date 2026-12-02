import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AgentModal } from './components/agents/AgentModal';
import { AgentRoster } from './components/agents/AgentRoster';
import { OfficeCanvas } from './components/canvas/OfficeCanvas';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { KanbanBoard } from './components/missions/KanbanBoard';
import { LiveConsoleAndOutput } from './components/missions/LiveConsoleAndOutput';
import { ConnectionsModal } from './components/modals/ConnectionsModal';
import { GitHubIssuesModal } from './components/modals/GitHubIssuesModal';
import { MissionModal } from './components/modals/MissionModal';
import { OfficeBgModal } from './components/modals/OfficeBgModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { WorkspaceModal } from './components/modals/WorkspaceModal';
import { createDefaultAgents, DEFAULT_OFFICE_BG } from './data/seed';
import { fetchGitHubRepos } from './services/github';
import { DEPARTMENTS } from './services/officeMap';
import {
  createIdleRuntimeMap,
  getHomeDepartment,
  runSimulatedOrchestration,
} from './services/simulator';
import { loadAppState, resetAppState, saveAppState } from './services/storage';
import {
  AgentConfig,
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

export default function App() {
  const [data, setData] = useState<AppDataState>(() => loadAppState());
  const [selectedMissionId, setSelectedMissionId] = useState<string>('');
  const [runtimeMap, setRuntimeMap] = useState<Record<string, AgentRuntimeState>>({});
  const [liveLogs, setLiveLogs] = useState<MissionLog[]>([]);
  const [runningMissionId, setRunningMissionId] = useState<string | null>(null);
  const [ambientLifeEnabled, setAmbientLifeEnabled] = useState(true);
  const [chatMessages, setChatMessages] = useState<OfficeChatMessage[]>(() => [
    {
      id: 'chat-welcome',
      senderName: 'Rayo McQueen · Dirección',
      senderType: 'agent',
      provider: 'gemini',
      department: 'executive',
      text: '¡Bienvenido a la Oficina 2D por Departamentos! Usa /reunion, /cafe, /despachos o /status, o lanza una misión para vernos movernos por los pasillos.',
      timestamp: new Date().toISOString(),
    },
  ]);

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

  useEffect(() => {
    saveAppState(data);
  }, [data]);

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
        const home = getHomeDepartment(chosen.role);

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

  const appendChat = (msg: Omit<OfficeChatMessage, 'id' | 'timestamp'>) => {
    setChatMessages((prev) => [
      ...prev.slice(-30),
      {
        ...msg,
        id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const handleQuickCommand = (command: 'meeting' | 'lounge' | 'home') => {
    if (!activeProject || runningMissionId) return;

    const nextMap: Record<string, AgentRuntimeState> = {};
    for (const agent of activeProject.agents) {
      const home = getHomeDepartment(agent.role);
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

    if (lower === '/status') {
      const summary = activeProject.agents
        .map((a) => {
          const dept = runtimeMap[a.id]?.targetDepartment ?? getHomeDepartment(a.role);
          return `${a.characterName}: ${DEPARTMENTS[dept].shortName}`;
        })
        .join(' · ');
      appendChat({
        senderName: 'Sistema de Oficina',
        senderType: 'system',
        text: `Ubicación actual — ${summary}`,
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
      text: `Anotado en ${activeProject.name}. Crea una misión en el Kanban o pulsa "Simular Orquestación" para ejecutarla por departamentos.`,
    });
  };

  const stopSimulation = () => {
    if (cancelSimRef.current) {
      cancelSimRef.current();
      cancelSimRef.current = null;
    }
    setRunningMissionId(null);
    if (activeProject) {
      setRuntimeMap(createIdleRuntimeMap(activeProject.agents));
    }
  };

  const startSimulation = (targetMission?: Mission) => {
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
        title: `Simulación por departamentos · ${activeProject.name}`,
        description:
          'Flujo completo desde War Room hacia Ingeniería, Laboratorio QA, Cafetería y Estudio Creativo.',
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
    setRunningMissionId(missionToRun.id);

    appendChat({
      senderName: 'Rayo McQueen · Dirección',
      senderType: 'agent',
      provider: 'gemini',
      text: `Iniciando misión "${missionToRun.title}". ¡Reunión inmediata en War Room!`,
    });

    const missionId = missionToRun.id;
    cancelSimRef.current = runSimulatedOrchestration(activeProject, missionToRun, {
      onRuntimeChange: (states) => setRuntimeMap(states),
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
          text: 'Ka-Chow! Misión completada y consolidada en el panel Markdown.',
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
  };

  const handleSaveAgent = (updated: AgentConfig) => {
    if (!activeProject) return;
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              agents: p.agents.map((a) => (a.id === updated.id ? updated : a)),
            }
          : p
      ),
    }));
    setEditingAgent(null);
  };

  const handleSaveOfficeBg = (url: string) => {
    if (!activeProject) return;
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id ? { ...p, officeBackgroundUrl: url } : p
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
  };

  const handleResetDemo = () => {
    stopSimulation();
    const fresh = resetAppState();
    setData(fresh);
    setSelectedMissionId('');
    setLiveLogs([]);
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        workspaces={data.workspaces}
        projects={data.projects}
        activeWorkspaceId={data.activeWorkspaceId}
        activeProjectId={data.activeProjectId}
        onSelectWorkspace={handleSelectWorkspace}
        onSelectProject={handleSelectProject}
        onCreateWorkspace={() => setWorkspaceModal({ open: true, editing: null })}
        onEditWorkspace={(ws) => setWorkspaceModal({ open: true, editing: ws })}
        onDeleteWorkspace={handleDeleteWorkspace}
        onCreateProject={() => setProjectModal({ open: true, editing: null })}
        onEditProject={(proj) => setProjectModal({ open: true, editing: proj })}
        onDeleteProject={handleDeleteProject}
        onResetDemo={handleResetDemo}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          workspace={activeWorkspace}
          project={activeProject}
          connections={data.connections}
          repoCount={repos.length}
          isSimulating={Boolean(runningMissionId)}
          onSimulate={() => startSimulation()}
          onStopSimulation={stopSimulation}
          onEditProject={() =>
            activeProject && setProjectModal({ open: true, editing: activeProject })
          }
          onConfigureOfficeBg={() => setOfficeBgOpen(true)}
          onOpenConnections={() => setConnectionsOpen(true)}
          onImportGitHubIssues={() => setIssuesModalOpen(true)}
          onCreateMission={() => setMissionModal({ open: true, editing: null })}
        />

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 p-4 sm:p-5">
          {!activeProject ? (
            <div className="glass-panel flex flex-1 flex-col items-center justify-center rounded-2xl p-10 text-center">
              <i className="fa-solid fa-folder-plus mb-3 text-4xl text-cyan-400" />
              <h2 className="text-lg font-bold text-slate-100">
                Crea tu primer proyecto en {activeWorkspace?.name ?? 'esta área'}
              </h2>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Cada proyecto cuenta con su propio modo de motor (Solo Gemini o Gemini + Claude), su oficina 2D por departamentos y su equipo de 4 agentes.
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
              <OfficeCanvas
                agents={activeProject.agents}
                runtimeMap={runtimeMap}
                engineMode={activeProject.engineMode}
                backgroundUrl={activeProject.officeBackgroundUrl}
                activeMissionTitle={selectedMission?.title}
                isSimulating={Boolean(runningMissionId)}
                ambientLifeEnabled={ambientLifeEnabled}
                onToggleAmbientLife={() => setAmbientLifeEnabled((v) => !v)}
                onQuickCommand={handleQuickCommand}
                onSelectDepartment={handleSelectDepartment}
                onSelectAgent={(agent) => setEditingAgent(agent)}
              />

              <AgentRoster
                agents={activeProject.agents}
                runtimeMap={runtimeMap}
                onSelectAgent={(agent) => setEditingAgent(agent)}
              />

              <KanbanBoard
                missions={projectMissions}
                selectedMissionId={selectedMission?.id ?? ''}
                runningMissionId={runningMissionId}
                onSelectMission={setSelectedMissionId}
                onMoveMission={handleMoveMission}
                onRunMission={(mission) => startSimulation(mission)}
                onEditMission={(mission) =>
                  setMissionModal({ open: true, editing: mission })
                }
                onDeleteMission={handleDeleteMission}
                onCreateMission={() => setMissionModal({ open: true, editing: null })}
              />

              <LiveConsoleAndOutput
                agents={activeProject.agents}
                mission={selectedMission}
                liveLogs={liveLogs}
                chatMessages={chatMessages}
                onSendChat={handleSendChat}
                onClearLogs={() => setLiveLogs([])}
              />
            </>
          )}
        </main>
      </div>

      {editingAgent && activeProject && (
        <AgentModal
          agent={editingAgent}
          projectEngineMode={activeProject.engineMode}
          onClose={() => setEditingAgent(null)}
          onSave={handleSaveAgent}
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
          onSave={handleSaveOfficeBg}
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
    </div>
  );
}
