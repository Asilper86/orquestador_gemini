import {
  AgentConfig,
  AgentRole,
  AgentRuntimeState,
  Mission,
  MissionLog,
  MissionStatus,
  Project,
} from '../types/domain';
import {
  createGeneratedAgentPersona,
  createIdleRuntimeMap,
  getHomeDepartment,
} from './simulator';

export interface RealOrchestrationCallbacks {
  onRuntimeChange: (states: Record<string, AgentRuntimeState>) => void;
  onSpawnAgent: (agent: AgentConfig) => void;
  onDespawnAgent: (agentId: string) => void;
  onLog: (log: MissionLog) => void;
  onMissionStatus: (missionId: string, status: MissionStatus) => void;
  onMissionComplete: (missionId: string, markdown: string) => void;
  onError: (message: string) => void;
  onFinish: () => void;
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

function parseSseBlock(rawBlock: string): { event: string; data: unknown } | null {
  const lines = rawBlock.split('\n');
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;
  try {
    return {
      event: eventName,
      data: JSON.parse(dataLines.join('\n')) as unknown,
    };
  } catch {
    return null;
  }
}

export function runRealGeminiOrchestration(
  project: Project,
  mission: Mission,
  callbacks: RealOrchestrationCallbacks
): () => void {
  const controller = new AbortController();
  let currentStates = createIdleRuntimeMap(project.agents);
  const activeStepSubagents = new Map<string, AgentConfig>();
  const usedNames = project.agents.map((a) => a.characterName);

  const orchestrator =
    project.agents.find((a) => a.role === 'orchestrator') ?? project.agents[0];

  const findLead = (role: AgentRole): AgentConfig =>
    project.agents.find((a) => a.role === role) ?? orchestrator;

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

  const cleanupSubagents = () => {
    for (const sub of activeStepSubagents.values()) {
      callbacks.onDespawnAgent(sub.id);
    }
    activeStepSubagents.clear();
  };

  const execute = async () => {
    try {
      callbacks.onMissionStatus(mission.id, 'in_progress');
      patchAgent(orchestrator, {
        status: 'walking',
        targetDepartment: 'meeting',
        activityEmoji: '⚡',
        bubbleText: 'Conectando con Gemini (/api/orchestrate)...',
        progress: 10,
      });

      const response = await fetch('/api/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          project: {
            name: project.name,
            description: project.description,
            techStack: project.techStack,
            githubRepo: project.githubRepo,
            systemPrompt: project.systemPrompt,
            engineMode: project.engineMode,
          },
          mission: {
            id: mission.id,
            title: mission.title,
            description: mission.description,
          },
          agents: project.agents.map((a) => ({
            id: a.id,
            role: a.role,
            roleLabel: a.roleLabel,
            characterName: a.characterName,
            provider: a.provider,
            systemPrompt: a.systemPrompt,
          })),
        }),
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (!response.ok || !contentType.includes('text/event-stream')) {
        let errorMsg =
          'El endpoint /api/orchestrate no respondió como stream SSE. Comprueba que GEMINI_API_KEY esté en .env y reinicia "npm run dev".';
        if (contentType.includes('application/json')) {
          const errBody = (await response.json()) as { error?: string };
          if (errBody.error) errorMsg = errBody.error;
        }
        throw new Error(errorMsg);
      }

      if (!response.body) {
        throw new Error('No se recibió stream de eventos desde /api/orchestrate.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const rawBlock of parts) {
          const parsed = parseSseBlock(rawBlock.trim());
          if (!parsed) continue;
          const payload = parsed.data as Record<string, unknown>;

          if (parsed.event === 'orchestrator_planning') {
            patchAgent(orchestrator, {
              status: 'working',
              targetDepartment: 'meeting',
              activityEmoji: '📋',
              bubbleText: 'Gemini diseñando plan JSON...',
              progress: 25,
            });
            callbacks.onLog(
              makeLog(
                mission.id,
                orchestrator,
                'info',
                String(payload.message ?? 'Planificando misión con Gemini...')
              )
            );
          } else if (parsed.event === 'plan_ready') {
            const steps = Array.isArray(payload.steps) ? payload.steps : [];
            const summary = String(payload.missionSummary ?? 'Plan listo.');
            patchAgent(orchestrator, {
              status: 'walking',
              targetDepartment: 'executive',
              activityEmoji: '📡',
              bubbleText: `Plan listo (${steps.length} pasos)`,
              progress: 40,
            });
            callbacks.onLog(
              makeLog(
                mission.id,
                orchestrator,
                'action',
                `Plan JSON aprobado (${steps.length} pasos): ${summary}`
              )
            );
          } else if (parsed.event === 'step_start') {
            const stepId = String(payload.stepId ?? 's1');
            const role = (payload.agentRole as AgentRole) || 'developer';
            const title = String(payload.title ?? 'Ejecutando paso');
            const lead = findLead(role);
            const dept = getHomeDepartment(role, lead.homeDepartment);

            const sub = createGeneratedAgentPersona({
              role,
              engineMode: 'gemini_only',
              roleLabel: title,
              department: dept,
              isTemporary: true,
              excludeNames: usedNames,
            });
            usedNames.push(sub.characterName);
            activeStepSubagents.set(stepId, sub);
            callbacks.onSpawnAgent(sub);

            if (role === 'analyst_qa') {
              callbacks.onMissionStatus(mission.id, 'review');
            }

            patchAgent(lead, {
              status: 'working',
              targetDepartment: dept,
              activityEmoji: role === 'analyst_qa' ? '🧪' : role === 'creative' ? '🎨' : '💻',
              bubbleText: title,
              progress: 60,
            });
            patchAgent(sub, {
              status: 'working',
              targetDepartment: dept,
              activityEmoji: '⚡',
              bubbleText: title,
              progress: 50,
            });

            callbacks.onLog(
              makeLog(
                mission.id,
                sub,
                'action',
                `[${stepId}] ${title} — ${sub.characterName} apoya a ${lead.characterName} (Gemini real).`
              )
            );
          } else if (parsed.event === 'step_done') {
            const stepId = String(payload.stepId ?? '');
            const role = (payload.agentRole as AgentRole) || 'developer';
            const summary = String(payload.summary ?? 'Paso completado.');
            const lead = findLead(role);
            const sub = activeStepSubagents.get(stepId);

            patchAgent(lead, {
              status: 'done',
              activityEmoji: '✅',
              bubbleText: 'Paso completado',
              progress: 100,
            });

            if (sub) {
              patchAgent(sub, {
                status: 'done',
                activityEmoji: '👋',
                bubbleText: 'Entregado, saliendo...',
                exiting: true,
                progress: 100,
              });
              window.setTimeout(() => {
                callbacks.onDespawnAgent(sub.id);
                activeStepSubagents.delete(stepId);
              }, 2600);
            }

            callbacks.onLog(
              makeLog(mission.id, lead, 'success', `[${stepId}] ${summary}`)
            );
          } else if (parsed.event === 'consolidating') {
            patchAgent(orchestrator, {
              status: 'working',
              targetDepartment: 'meeting',
              activityEmoji: '📄',
              bubbleText: 'Consolidando Markdown final...',
              progress: 90,
            });
            callbacks.onLog(
              makeLog(
                mission.id,
                orchestrator,
                'info',
                String(payload.message ?? 'Consolidando entregables...')
              )
            );
          } else if (parsed.event === 'mission_complete') {
            const markdown = String(payload.markdown ?? '');
            patchAgent(orchestrator, {
              status: 'done',
              targetDepartment: 'executive',
              activityEmoji: '🏆',
              bubbleText: 'Ka-Chow! Misión completada',
              progress: 100,
            });
            callbacks.onMissionStatus(mission.id, 'done');
            callbacks.onMissionComplete(mission.id, markdown);
            callbacks.onLog(
              makeLog(
                mission.id,
                orchestrator,
                'success',
                'Orquestación real con Gemini completada y guardada en Markdown.'
              )
            );
          } else if (parsed.event === 'error') {
            throw new Error(String(payload.message ?? 'Error en /api/orchestrate.'));
          }
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Error al ejecutar la orquestación con Gemini.';
      patchAgent(orchestrator, {
        status: 'error',
        activityEmoji: '⚠️',
        bubbleText: 'Error al conectar con Gemini',
      });
      callbacks.onLog(makeLog(mission.id, orchestrator, 'error', message));
      callbacks.onError(message);
    } finally {
      if (controller.signal.aborted) {
        cleanupSubagents();
      }
      callbacks.onFinish();
    }
  };

  void execute();

  return () => {
    controller.abort();
    cleanupSubagents();
  };
}
