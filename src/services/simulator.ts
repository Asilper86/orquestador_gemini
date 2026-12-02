import { DEFAULT_SHEET_CONFIG } from '../data/seed';
import {
  AgentConfig,
  AgentRole,
  AgentRuntimeState,
  DepartmentId,
  EngineMode,
  Mission,
  MissionLog,
  MissionStatus,
  Project,
} from '../types/domain';
import { pickCelebrityForRole } from './celebrityRoster';

export interface SimulationCallbacks {
  onRuntimeChange: (states: Record<string, AgentRuntimeState>) => void;
  onSpawnAgent: (agent: AgentConfig) => void;
  onDespawnAgent: (agentId: string) => void;
  onLog: (log: MissionLog) => void;
  onMissionStatus: (missionId: string, status: MissionStatus) => void;
  onMissionComplete: (missionId: string, markdown: string) => void;
  onFinish: () => void;
}

export function getHomeDepartment(
  role: AgentRole,
  customDept?: DepartmentId
): DepartmentId {
  if (customDept) return customDept;
  switch (role) {
    case 'orchestrator':
      return 'executive';
    case 'developer':
      return 'engineering';
    case 'analyst_qa':
      return 'qa_lab';
    case 'creative':
      return 'design';
  }
}

export function createIdleRuntimeMap(
  agents: AgentConfig[]
): Record<string, AgentRuntimeState> {
  const map: Record<string, AgentRuntimeState> = {};
  for (const agent of agents) {
    map[agent.id] = {
      agentId: agent.id,
      status: 'idle',
      bubbleText: '',
      targetDepartment: getHomeDepartment(agent.role, agent.homeDepartment),
      activityEmoji: '',
      progress: 0,
    };
  }
  return map;
}

export function createGeneratedAgentPersona(options: {
  role: AgentRole;
  engineMode: EngineMode;
  roleLabel?: string;
  name?: string;
  department?: DepartmentId;
  isTemporary?: boolean;
  excludeNames?: string[];
}): AgentConfig {
  const uniqueSeed = `person-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const useClaude =
    options.engineMode === 'gemini_claude' &&
    (options.role === 'developer' || options.role === 'analyst_qa');
  const provider = useClaude ? 'claude' : 'gemini';
  const celebrity = pickCelebrityForRole(options.role, options.excludeNames);
  const personName = options.name?.trim() || celebrity.name;
  const homeDepartment = getHomeDepartment(options.role, options.department);

  const defaultLabels: Record<AgentRole, string> = {
    orchestrator: `Coord · ${celebrity.category}`,
    developer: `Dev · ${celebrity.category}`,
    analyst_qa: `QA · ${celebrity.category}`,
    creative: `UI · ${celebrity.category}`,
  };

  const defaultPrompts: Record<AgentRole, string> = {
    orchestrator: 'Apoya la coordinación, seguimiento de hitos y resumen técnico.',
    developer: 'Implementa código limpio, tipado estricto y pruebas unitarias.',
    analyst_qa: 'Detecta bugs, regresiones, casos borde y riesgos de seguridad.',
    creative: 'Crea interfaces limpias, copy directo y micro-interacciones.',
  };

  return {
    id: uniqueSeed,
    role: options.role,
    roleLabel: options.roleLabel?.trim() || defaultLabels[options.role],
    characterName: personName,
    tagline: celebrity.tagline,
    provider,
    accentColor: provider === 'claude' ? '#f59e0b' : '#38bdf8',
    homeDepartment,
    isCore: false,
    isTemporary: Boolean(options.isTemporary),
    systemPrompt: defaultPrompts[options.role],
    sprite: {
      mode: 'pixel_person',
      src: '',
      sheet: { ...DEFAULT_SHEET_CONFIG },
      appearance: { ...celebrity.appearance },
    },
  };
}

function findAgentByRole(agents: AgentConfig[], role: AgentRole): AgentConfig | undefined {
  return agents.find((a) => a.role === role);
}

function makeLog(
  missionId: string,
  agent: AgentConfig,
  level: MissionLog['level'],
  message: string
): MissionLog {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    missionId,
    agentId: agent.id,
    agentName: agent.characterName,
    agentRole: agent.role,
    provider: agent.provider,
    level,
    message,
    timestamp: new Date().toISOString(),
  };
}

function buildSimulatedMarkdown(
  project: Project,
  mission: Mission,
  subagents: AgentConfig[]
): string {
  const orchestrator = findAgentByRole(project.agents, 'orchestrator');
  const developer = findAgentByRole(project.agents, 'developer');
  const analyst = findAgentByRole(project.agents, 'analyst_qa');
  const creative = findAgentByRole(project.agents, 'creative');

  const isHybrid = project.engineMode === 'gemini_claude';
  const engineSummary = isHybrid
    ? 'Híbrido (Gemini Orquestador + Claude Code Local en tareas técnicas)'
    : '100% Gemini (Orquestación y ejecución unificada)';

  const spawnedList = subagents
    .map((s) => `- **${s.characterName}** (${s.roleLabel} · ${s.provider.toUpperCase()})`)
    .join('\n');

  return `## Entrega consolidada: ${mission.title}

- **Proyecto:** ${project.name}
- **Motor:** ${engineSummary}
- **Repositorio:** ${project.githubRepo || 'Sin repositorio enlazado'}

### Subagentes generados para esta misión
${spawnedList}

### 1. Dirección y Planificación (${orchestrator?.characterName ?? 'Orquestador'})
Reunión en Sala War Room completada. Se generaron 3 personas especialistas dinámicas para apoyar a cada departamento respetando el stack \`${project.techStack}\`.

### 2. Departamento de Ingeniería (${developer?.characterName ?? 'Programador'} · ${developer?.provider.toUpperCase() ?? 'GEMINI'})
\`\`\`typescript
export interface SpawnedSubagentReport {
  missionId: string;
  engineMode: '${project.engineMode}';
  spawnedPersonas: number;
  verified: boolean;
}

export function buildMissionReport(missionId: string): SpawnedSubagentReport {
  return {
    missionId,
    engineMode: '${project.engineMode}',
    spawnedPersonas: ${subagents.length},
    verified: true,
  };
}
\`\`\`

### 3. Laboratorio QA (${analyst?.characterName ?? 'Analista QA'} · ${analyst?.provider.toUpperCase() ?? 'GEMINI'})
- Validación de tipos estrictos sin errores de compilación.
- Ciclo de vida de agentes verificado: entrada por puerta principal -> trabajo en departamento -> salida limpia.

### 4. Estudio de Diseño (${creative?.characterName ?? 'Creativo'} · GEMINI)
- Interfaz oscura tipo videojuego 2D con salas por departamento y personas pixel-art dinámicas.`;
}

export function runSimulatedOrchestration(
  project: Project,
  mission: Mission,
  callbacks: SimulationCallbacks
): () => void {
  const timers: number[] = [];
  let cancelled = false;
  let currentStates = createIdleRuntimeMap(project.agents);

  const orchestrator = findAgentByRole(project.agents, 'orchestrator') ?? project.agents[0];
  const developer = findAgentByRole(project.agents, 'developer') ?? project.agents[1] ?? orchestrator;
  const analyst = findAgentByRole(project.agents, 'analyst_qa') ?? project.agents[2] ?? orchestrator;
  const creative = findAgentByRole(project.agents, 'creative') ?? project.agents[3] ?? orchestrator;

  const isHybrid = project.engineMode === 'gemini_claude';

  const existingNames = project.agents.map((a) => a.characterName);

  const subDev = createGeneratedAgentPersona({
    role: 'developer',
    engineMode: project.engineMode,
    roleLabel: 'Subagente Backend/TS',
    department: 'engineering',
    isTemporary: true,
    excludeNames: existingNames,
  });

  const subDesign = createGeneratedAgentPersona({
    role: 'creative',
    engineMode: project.engineMode,
    roleLabel: 'Subagente UI/Copy',
    department: 'design',
    isTemporary: true,
    excludeNames: [...existingNames, subDev.characterName],
  });

  const subQa = createGeneratedAgentPersona({
    role: 'analyst_qa',
    engineMode: project.engineMode,
    roleLabel: 'Subagente Auditor QA',
    department: 'qa_lab',
    isTemporary: true,
    excludeNames: [...existingNames, subDev.characterName, subDesign.characterName],
  });

  const patchAgent = (
    agent: AgentConfig,
    patch: Partial<AgentRuntimeState>
  ) => {
    const base: AgentRuntimeState = currentStates[agent.id] ?? {
      agentId: agent.id,
      status: 'idle',
      bubbleText: '',
      targetDepartment: getHomeDepartment(agent.role, agent.homeDepartment),
      progress: 0,
    };
    currentStates = {
      ...currentStates,
      [agent.id]: {
        ...base,
        ...patch,
      },
    };
    callbacks.onRuntimeChange({ ...currentStates });
  };

  const schedule = (delayMs: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      if (!cancelled) {
        fn();
      }
    }, delayMs);
    timers.push(id);
  };

  schedule(120, () => {
    callbacks.onMissionStatus(mission.id, 'in_progress');
    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '📋',
      bubbleText: '¡A War Room! Creando equipo de misión...',
      progress: 15,
    });
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '💻',
      bubbleText: 'Recibiendo plan técnico...',
      progress: 10,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'info',
        `Planificando "${mission.title}" en War Room (${isHybrid ? 'Gemini + Claude' : 'Solo Gemini'}).`
      )
    );
  });

  schedule(2200, () => {
    patchAgent(orchestrator, {
      status: 'working',
      targetDepartment: 'meeting',
      activityEmoji: '⚡',
      bubbleText: 'Generando subagentes para Ingeniería y Diseño...',
      progress: 35,
    });

    callbacks.onSpawnAgent(subDev);
    patchAgent(subDev, {
      status: 'walking',
      targetDepartment: 'engineering',
      activityEmoji: '🚪',
      bubbleText: 'Entrando al edificio -> Ingeniería',
      progress: 10,
    });

    callbacks.onSpawnAgent(subDesign);
    patchAgent(subDesign, {
      status: 'walking',
      targetDepartment: 'design',
      activityEmoji: '🚪',
      bubbleText: 'Entrando al edificio -> Diseño UI',
      progress: 10,
    });

    callbacks.onLog(
      makeLog(
        mission.id,
        subDev,
        'info',
        `Nueva persona generada: ${subDev.characterName} entra por la puerta hacia Ingeniería.`
      )
    );
    callbacks.onLog(
      makeLog(
        mission.id,
        subDesign,
        'info',
        `Nueva persona generada: ${subDesign.characterName} entra por la puerta hacia Diseño UI.`
      )
    );
  });

  schedule(4800, () => {
    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'executive',
      activityEmoji: '📡',
      bubbleText: 'Supervisando departamentos',
      progress: 55,
    });
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'engineering',
      activityEmoji: '💻',
      bubbleText: `Coordinando con ${subDev.characterName}`,
      progress: 35,
    });
    patchAgent(creative, {
      status: 'working',
      targetDepartment: 'design',
      activityEmoji: '🎨',
      bubbleText: `Dirigiendo a ${subDesign.characterName}`,
      progress: 55,
    });
    patchAgent(subDev, {
      status: 'working',
      targetDepartment: 'engineering',
      activityEmoji: '💻',
      bubbleText: isHybrid
        ? 'Claude Code implementando módulo...'
        : 'Programando servicios en Gemini...',
      progress: 65,
    });
    patchAgent(subDesign, {
      status: 'working',
      targetDepartment: 'design',
      activityEmoji: '✨',
      bubbleText: 'Puliendo componentes y copy UI...',
      progress: 70,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        subDev,
        'action',
        'Escribiendo arquitectura modular y contratos TypeScript.'
      )
    );
    callbacks.onLog(
      makeLog(
        mission.id,
        subDesign,
        'action',
        'Maquetando vistas glassmorphism y documentación Markdown.'
      )
    );
  });

  schedule(7600, () => {
    patchAgent(developer, {
      status: 'working',
      targetDepartment: 'engineering',
      activityEmoji: '🔧',
      bubbleText: 'Revisando PR del subagente...',
      progress: 80,
    });
    patchAgent(subDesign, {
      status: 'done',
      targetDepartment: 'design',
      activityEmoji: '✅',
      bubbleText: 'UI entregada, me retiro',
      progress: 100,
    });
    patchAgent(creative, {
      status: 'done',
      targetDepartment: 'design',
      activityEmoji: '🎫',
      bubbleText: '¡Boleto dorado de diseño listo!',
      progress: 100,
    });
  });

  schedule(8800, () => {
    patchAgent(subDesign, {
      status: 'walking',
      targetDepartment: 'design',
      activityEmoji: '👋',
      bubbleText: 'Saliendo de la oficina...',
      exiting: true,
    });

    patchAgent(subDev, {
      status: 'done',
      targetDepartment: 'engineering',
      activityEmoji: '✅',
      bubbleText: 'Build listo para QA',
      progress: 100,
    });

    callbacks.onSpawnAgent(subQa);
    patchAgent(subQa, {
      status: 'walking',
      targetDepartment: 'qa_lab',
      activityEmoji: '🚪',
      bubbleText: 'Entrando -> Laboratorio QA',
      progress: 15,
    });

    patchAgent(analyst, {
      status: 'working',
      targetDepartment: 'qa_lab',
      activityEmoji: '🧪',
      bubbleText: `Iniciando auditoría con ${subQa.characterName}...`,
      progress: 45,
    });

    callbacks.onMissionStatus(mission.id, 'review');
    callbacks.onLog(
      makeLog(
        mission.id,
        subQa,
        'info',
        `Nueva persona generada: ${subQa.characterName} entra hacia Laboratorio QA.`
      )
    );
  });

  schedule(11200, () => {
    callbacks.onDespawnAgent(subDesign.id);
    patchAgent(subDev, {
      status: 'walking',
      targetDepartment: 'engineering',
      activityEmoji: '👋',
      bubbleText: 'Tarea terminada, saliendo...',
      exiting: true,
    });
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'lounge',
      activityEmoji: '☕',
      bubbleText: 'A por un café mientras QA valida',
      progress: 100,
    });
    patchAgent(subQa, {
      status: 'working',
      targetDepartment: 'qa_lab',
      activityEmoji: '🔬',
      bubbleText: 'Ejecutando tests y seguridad...',
      progress: 80,
    });
    patchAgent(analyst, {
      status: 'working',
      targetDepartment: 'qa_lab',
      activityEmoji: '🧪',
      bubbleText: 'Verificando pureza 99.1%...',
      progress: 85,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        subQa,
        'action',
        'Validando tipos estrictos, seguridad y casos borde.'
      )
    );
  });

  schedule(14000, () => {
    callbacks.onDespawnAgent(subDev.id);
    patchAgent(subQa, {
      status: 'done',
      targetDepartment: 'qa_lab',
      activityEmoji: '✅',
      bubbleText: 'Tests en verde, saliendo...',
      progress: 100,
      exiting: true,
    });
    patchAgent(analyst, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '✅',
      bubbleText: 'QA aprobado -> War Room',
      progress: 100,
    });
    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '🏁',
      bubbleText: 'Consolidando entrega final...',
      progress: 85,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        analyst,
        'success',
        'Auditoría aprobada por el equipo QA.'
      )
    );
  });

  schedule(16800, () => {
    callbacks.onDespawnAgent(subQa.id);
    const markdown = buildSimulatedMarkdown(project, mission, [
      subDev,
      subDesign,
      subQa,
    ]);
    patchAgent(orchestrator, {
      status: 'done',
      targetDepartment: 'executive',
      activityEmoji: '🏆',
      bubbleText: 'Ka-Chow! Misión completada',
      progress: 100,
    });
    patchAgent(developer, {
      status: 'done',
      targetDepartment: 'engineering',
      activityEmoji: '✅',
      bubbleText: 'Listo para la siguiente',
      progress: 100,
    });
    patchAgent(analyst, {
      status: 'done',
      targetDepartment: 'qa_lab',
      activityEmoji: '🧪',
      bubbleText: 'Certificado 99.1%',
      progress: 100,
    });
    callbacks.onMissionStatus(mission.id, 'done');
    callbacks.onMissionComplete(mission.id, markdown);
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'success',
        'Misión completada y subagentes retirados correctamente.'
      )
    );
    callbacks.onFinish();
  });

  return () => {
    cancelled = true;
    for (const id of timers) {
      window.clearTimeout(id);
    }
    callbacks.onDespawnAgent(subDev.id);
    callbacks.onDespawnAgent(subDesign.id);
    callbacks.onDespawnAgent(subQa.id);
  };
}
