import {
  AgentConfig,
  AgentRole,
  AgentRuntimeState,
  DepartmentId,
  Mission,
  MissionLog,
  MissionStatus,
  Project,
} from '../types/domain';

export interface SimulationCallbacks {
  onRuntimeChange: (states: Record<string, AgentRuntimeState>) => void;
  onLog: (log: MissionLog) => void;
  onMissionStatus: (missionId: string, status: MissionStatus) => void;
  onMissionComplete: (missionId: string, markdown: string) => void;
  onFinish: () => void;
}

export function getHomeDepartment(role: AgentRole): DepartmentId {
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
      targetDepartment: getHomeDepartment(agent.role),
      activityEmoji: '',
      progress: 0,
    };
  }
  return map;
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

function buildSimulatedMarkdown(project: Project, mission: Mission): string {
  const orchestrator = findAgentByRole(project.agents, 'orchestrator');
  const developer = findAgentByRole(project.agents, 'developer');
  const analyst = findAgentByRole(project.agents, 'analyst_qa');
  const creative = findAgentByRole(project.agents, 'creative');

  const isHybrid = project.engineMode === 'gemini_claude';
  const engineSummary = isHybrid
    ? 'Híbrido (Gemini Orquestador + Claude Code Local en tareas técnicas)'
    : '100% Gemini (Orquestación y ejecución unificada)';

  return `## Entrega consolidada: ${mission.title}

- **Proyecto:** ${project.name}
- **Motor:** ${engineSummary}
- **Repositorio:** ${project.githubRepo || 'Sin repositorio enlazado'}

### 1. Dirección y Planificación (${orchestrator?.characterName ?? 'Orquestador'})
Reunión en Sala War Room completada. Se dividió la misión respetando el stack \`${project.techStack}\`:
1. Departamento de Ingeniería: implementación modular y contratos tipados.
2. Laboratorio QA: auditoría de seguridad, validaciones y casos borde.
3. Estudio Creativo: experiencia visual, microcopy y documentación.

### 2. Departamento de Ingeniería (${developer?.characterName ?? 'Programador'} · ${developer?.provider.toUpperCase() ?? 'GEMINI'})
\`\`\`typescript
export interface MissionExecutionResult {
  missionId: string;
  engineMode: '${project.engineMode}';
  verified: boolean;
  departments: string[];
}

export function buildExecutionSummary(missionId: string): MissionExecutionResult {
  return {
    missionId,
    engineMode: '${project.engineMode}',
    verified: true,
    departments: ['Dirección', 'Ingeniería', 'Laboratorio QA', 'Diseño'],
  };
}
\`\`\`

### 3. Laboratorio QA (${analyst?.characterName ?? 'Analista QA'} · ${analyst?.provider.toUpperCase() ?? 'GEMINI'})
- Validación de tipos estrictos sin errores de compilación.
- Manejo seguro de estados, cancelaciones y rutas por pasillo.
- Aislamiento verificado entre modo \`gemini_only\` y \`gemini_claude\`.

### 4. Estudio de Diseño (${creative?.characterName ?? 'Creativo'} · GEMINI)
- Interfaz oscura tipo videojuego 2D con salas por departamento.
- Bloques de código y reporte Markdown listos para copiar en un clic.`;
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

  const patchAgent = (
    agent: AgentConfig,
    patch: Partial<AgentRuntimeState>
  ) => {
    currentStates = {
      ...currentStates,
      [agent.id]: {
        ...currentStates[agent.id],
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
      bubbleText: '¡A Sala de Reuniones! Trazando plan...',
      progress: 15,
    });
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '💻',
      bubbleText: 'Yendo al briefing técnico...',
      progress: 10,
    });
    patchAgent(creative, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '🎨',
      bubbleText: 'Traigo ideas para la UI...',
      progress: 10,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'info',
        `Convocando reunión en Sala War Room para "${mission.title}" (${isHybrid ? 'Gemini + Claude' : 'Solo Gemini'}).`
      )
    );
  });

  schedule(2400, () => {
    patchAgent(orchestrator, {
      status: 'working',
      targetDepartment: 'meeting',
      activityEmoji: '⚡',
      bubbleText: 'Generando plan JSON con 3 departamentos...',
      progress: 35,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'action',
        'Plan estructurado asignado: Ingeniería -> Laboratorio QA -> Estudio de Diseño.'
      )
    );
  });

  schedule(4200, () => {
    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'engineering',
      activityEmoji: '🤝',
      bubbleText: 'Pasando spec a Ingeniería...',
      progress: 50,
    });
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'engineering',
      activityEmoji: '💻',
      bubbleText: 'Volviendo a Ingeniería a picar código',
      progress: 25,
    });
    patchAgent(creative, {
      status: 'walking',
      targetDepartment: 'design',
      activityEmoji: '🎨',
      bubbleText: 'Al Estudio Creativo a diseñar la magia',
      progress: 25,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        developer,
        'info',
        isHybrid
          ? 'Activando puente local de Claude Code en el Departamento de Ingeniería.'
          : 'Iniciando desarrollo en motor Gemini desde Ingeniería.'
      )
    );
  });

  schedule(6600, () => {
    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'executive',
      activityEmoji: '📡',
      bubbleText: 'Supervisando desde Dirección',
      progress: 60,
    });
    patchAgent(developer, {
      status: 'working',
      targetDepartment: 'engineering',
      activityEmoji: '💻',
      bubbleText: isHybrid
        ? 'Claude Code escribiendo módulos...'
        : 'Implementando arquitectura TypeScript...',
      progress: 70,
    });
    patchAgent(creative, {
      status: 'working',
      targetDepartment: 'design',
      activityEmoji: '✨',
      bubbleText: 'Creando interfaz y microcopy dorado...',
      progress: 75,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        developer,
        'action',
        'Construyendo componentes modulares y contratos tipados.'
      )
    );
    callbacks.onLog(
      makeLog(
        mission.id,
        creative,
        'action',
        'Diseñando estética dark glassmorphism y documentación visual.'
      )
    );
  });

  schedule(9400, () => {
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'qa_lab',
      activityEmoji: '📦',
      bubbleText: 'Entregando build al Laboratorio QA',
      progress: 95,
    });
    patchAgent(creative, {
      status: 'done',
      targetDepartment: 'design',
      activityEmoji: '🎫',
      bubbleText: '¡Boleto dorado de diseño listo!',
      progress: 100,
    });
    patchAgent(analyst, {
      status: 'working',
      targetDepartment: 'qa_lab',
      activityEmoji: '🧪',
      bubbleText: 'Recibiendo código para auditoría 99.1%...',
      progress: 40,
    });
    callbacks.onMissionStatus(mission.id, 'review');
    callbacks.onLog(
      makeLog(
        mission.id,
        developer,
        'success',
        'Entrega enviada personalmente al Laboratorio QA de Walter White.'
      )
    );
    callbacks.onLog(
      makeLog(
        mission.id,
        analyst,
        'info',
        'Iniciando análisis de casos borde, seguridad y rendimiento.'
      )
    );
  });

  schedule(11800, () => {
    patchAgent(developer, {
      status: 'walking',
      targetDepartment: 'lounge',
      activityEmoji: '☕',
      bubbleText: 'Un café rápido mientras QA audita',
      progress: 100,
    });
    patchAgent(analyst, {
      status: 'working',
      targetDepartment: 'qa_lab',
      activityEmoji: '🔬',
      bubbleText: 'Pureza de código 99.1% verificada...',
      progress: 85,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        analyst,
        'action',
        'Validando tipos, cero fugas de credenciales y fluidez de Canvas.'
      )
    );
  });

  schedule(14200, () => {
    patchAgent(analyst, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '✅',
      bubbleText: 'QA aprobado: a Sala de Reuniones',
      progress: 100,
    });
    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'meeting',
      activityEmoji: '🏁',
      bubbleText: 'Revisión final y consolidación...',
      progress: 85,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        analyst,
        'success',
        'Auditoría QA aprobada sin incidentes críticos.'
      )
    );
  });

  schedule(16400, () => {
    patchAgent(analyst, {
      status: 'done',
      targetDepartment: 'meeting',
      activityEmoji: '🧪',
      bubbleText: 'Certificado 99.1%',
      progress: 100,
    });
    patchAgent(orchestrator, {
      status: 'working',
      targetDepartment: 'meeting',
      activityEmoji: '📄',
      bubbleText: 'Ensamblando reporte Markdown final...',
      progress: 96,
    });
  });

  schedule(18200, () => {
    const markdown = buildSimulatedMarkdown(project, mission);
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
      bubbleText: 'Listo para el siguiente reto',
      progress: 100,
    });
    patchAgent(analyst, {
      status: 'done',
      targetDepartment: 'qa_lab',
      activityEmoji: '✅',
      bubbleText: 'Laboratorio en orden',
      progress: 100,
    });
    callbacks.onMissionStatus(mission.id, 'done');
    callbacks.onMissionComplete(mission.id, markdown);
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'success',
        'Misión completada por todos los departamentos y guardada en Markdown.'
      )
    );
    callbacks.onFinish();
  });

  return () => {
    cancelled = true;
    for (const id of timers) {
      window.clearTimeout(id);
    }
  };
}
