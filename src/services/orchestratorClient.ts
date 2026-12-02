import { HandoffRequest } from '../components/modals/ClaudeHandoffModal';
import {
  AgentConfig,
  AgentRole,
  AgentRuntimeState,
  Mission,
  MissionLog,
  MissionStatus,
  Project,
} from '../types/domain';
import { runClaudeBridgePrompt } from './claudeBridge';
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
  onRequestHandoff: (
    request: HandoffRequest
  ) => Promise<{ mode: 'manual'; output: string } | { mode: 'gemini_fallback' } | { mode: 'cancel' }>;
  onError: (message: string) => void;
  onFinish: () => void;
}

interface PlanStep {
  stepId: string;
  agentRole: 'developer' | 'analyst_qa' | 'creative';
  title: string;
  instruction: string;
  dependsOn: string[];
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

function summarize(text: string): string {
  const first = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('```'));
  if (!first) return 'Paso completado.';
  return first.length > 140 ? `${first.slice(0, 137)}...` : first;
}

function buildClaudeStepPrompt(
  project: Project,
  mission: Mission,
  step: PlanStep,
  roleAgent: AgentConfig,
  depContext: string
): string {
  return [
    `Rol: ${roleAgent.roleLabel} (${roleAgent.characterName})`,
    `Directriz del rol: ${roleAgent.systemPrompt}`,
    `Proyecto: ${project.name} | Stack: ${project.techStack} | Repo: ${project.githubRepo || 'N/A'}`,
    `Contexto proyecto: ${project.systemPrompt || 'Código limpio, modular y tipado.'}`,
    `Misión: ${mission.title} — ${mission.description}`,
    depContext ? `Salidas de pasos previos:\n${depContext}` : '',
    `Paso asignado [${step.stepId} · ${step.title}]:\n${step.instruction}`,
    'Responde en español, técnico, concreto y con bloques de código Markdown si corresponde.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function runRealOrchestration(
  project: Project,
  mission: Mission,
  claudeBridgeUrl: string,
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

  const basePayload = {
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
  };

  const executeGeminiOnly = async () => {
    const response = await fetch('/api/orchestrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ ...basePayload, action: 'full' }),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok || !contentType.includes('text/event-stream')) {
      let errorMsg =
        'El endpoint /api/orchestrate no respondió como stream SSE. Comprueba GEMINI_API_KEY en .env.';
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
            activityEmoji:
              role === 'analyst_qa' ? '🧪' : role === 'creative' ? '🎨' : '💻',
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
              `[${stepId}] ${title} — ${sub.characterName} apoya a ${lead.characterName} (Solo Gemini).`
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
              'Orquestación Solo Gemini completada y guardada en Markdown.'
            )
          );
        } else if (parsed.event === 'error') {
          throw new Error(String(payload.message ?? 'Error en /api/orchestrate.'));
        }
      }
    }
  };

  const executeHybridGeminiClaude = async () => {
    patchAgent(orchestrator, {
      status: 'working',
      targetDepartment: 'meeting',
      activityEmoji: '📋',
      bubbleText: 'Gemini planificando misión híbrida...',
      progress: 20,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'info',
        `Iniciando modo híbrido Gemini + Claude (${project.claudeBridgeMode}) para "${mission.title}".`
      )
    );

    const planRes = await fetch('/api/orchestrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ ...basePayload, action: 'plan' }),
    });
    const planData = (await planRes.json()) as {
      ok?: boolean;
      missionSummary?: string;
      steps?: PlanStep[];
      error?: string;
    };
    if (!planRes.ok || !planData.steps) {
      throw new Error(planData.error || 'No se pudo generar el plan con Gemini.');
    }

    const missionSummary = planData.missionSummary || 'Plan híbrido listo.';
    const steps = planData.steps;

    patchAgent(orchestrator, {
      status: 'walking',
      targetDepartment: 'executive',
      activityEmoji: '📡',
      bubbleText: `Plan híbrido (${steps.length} pasos)`,
      progress: 35,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'action',
        `Plan JSON listo (${steps.length} pasos): ${missionSummary}`
      )
    );

    const completedOutputs: Record<
      string,
      {
        stepId: string;
        agentRole: PlanStep['agentRole'];
        title: string;
        provider: 'gemini' | 'claude';
        output: string;
      }
    > = {};

    const callGeminiStep = async (step: PlanStep, depContext: string) => {
      const res = await fetch('/api/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          ...basePayload,
          action: 'step',
          step,
          dependencyContext: depContext,
        }),
      });
      const data = (await res.json()) as { output?: string; error?: string };
      if (!res.ok || !data.output) {
        throw new Error(data.error || 'Error ejecutando paso en Gemini.');
      }
      return data.output;
    };

    for (const step of steps) {
      const lead = findLead(step.agentRole);
      const dept = getHomeDepartment(step.agentRole, lead.homeDepartment);
      const usesClaude = lead.provider === 'claude';

      const sub = createGeneratedAgentPersona({
        role: step.agentRole,
        engineMode: project.engineMode,
        roleLabel: step.title,
        department: dept,
        isTemporary: true,
        excludeNames: usedNames,
      });
      usedNames.push(sub.characterName);
      activeStepSubagents.set(step.stepId, sub);
      callbacks.onSpawnAgent(sub);

      if (step.agentRole === 'analyst_qa') {
        callbacks.onMissionStatus(mission.id, 'review');
      }

      const depContext = step.dependsOn
        .map((depId) => {
          const prev = completedOutputs[depId];
          if (!prev) return '';
          return `### Salida previa [${depId} · ${prev.title}]\n${prev.output}`;
        })
        .filter(Boolean)
        .join('\n\n');

      patchAgent(lead, {
        status: 'working',
        targetDepartment: dept,
        activityEmoji: usesClaude ? '🟠' : '⚡',
        bubbleText: usesClaude
          ? `Claude ejecutando: ${step.title}`
          : `Gemini ejecutando: ${step.title}`,
        progress: 60,
      });
      patchAgent(sub, {
        status: 'working',
        targetDepartment: dept,
        activityEmoji: usesClaude ? '💻' : '✨',
        bubbleText: step.title,
        progress: 50,
      });

      let outputText = '';
      let actualProvider: 'gemini' | 'claude' = usesClaude ? 'claude' : 'gemini';

      if (usesClaude) {
        const claudePrompt = buildClaudeStepPrompt(
          project,
          mission,
          step,
          lead,
          depContext
        );

        if (project.claudeBridgeMode === 'claude_code_local') {
          callbacks.onLog(
            makeLog(
              mission.id,
              lead,
              'action',
              `[${step.stepId}] Delegando a Claude Code Local (${claudeBridgeUrl})...`
            )
          );
          try {
            outputText = await runClaudeBridgePrompt(
              claudeBridgeUrl,
              claudePrompt,
              controller.signal
            );
          } catch (bridgeErr) {
            const bridgeReason =
              bridgeErr instanceof Error
                ? `Puente local no disponible (${bridgeErr.message}). Usa Handoff manual o ejecuta "npm run bridge" en tu PC.`
                : 'Puente local no disponible.';
            patchAgent(lead, {
              status: 'waiting_handoff',
              activityEmoji: '✋',
              bubbleText: 'Esperando Handoff de Claude...',
            });
            patchAgent(sub, {
              status: 'waiting_handoff',
              activityEmoji: '✋',
              bubbleText: 'Esperando respuesta...',
            });
            callbacks.onLog(makeLog(mission.id, lead, 'warning', bridgeReason));

            const handoffRes = await callbacks.onRequestHandoff({
              stepId: step.stepId,
              agentName: lead.characterName,
              roleLabel: lead.roleLabel,
              stepTitle: step.title,
              prompt: claudePrompt,
              reason: bridgeReason,
            });
            if (handoffRes.mode === 'cancel') {
              throw new Error('Orquestación cancelada durante el Handoff de Claude.');
            }
            if (handoffRes.mode === 'manual') {
              outputText = handoffRes.output;
            } else {
              actualProvider = 'gemini';
              outputText = await callGeminiStep(step, depContext);
            }
          }
        } else if (project.claudeBridgeMode === 'handoff') {
          patchAgent(lead, {
            status: 'waiting_handoff',
            activityEmoji: '✋',
            bubbleText: 'Esperando Handoff manual...',
          });
          const handoffRes = await callbacks.onRequestHandoff({
            stepId: step.stepId,
            agentName: lead.characterName,
            roleLabel: lead.roleLabel,
            stepTitle: step.title,
            prompt: claudePrompt,
            reason: 'Modo Handoff manual configurado para este proyecto.',
          });
          if (handoffRes.mode === 'cancel') {
            throw new Error('Orquestación cancelada por el usuario.');
          }
          if (handoffRes.mode === 'manual') {
            outputText = handoffRes.output;
          } else {
            actualProvider = 'gemini';
            outputText = await callGeminiStep(step, depContext);
          }
        } else {
          callbacks.onLog(
            makeLog(
              mission.id,
              lead,
              'action',
              `[${step.stepId}] Ejecutando con Anthropic API (/api/claude-step)...`
            )
          );
          const apiRes = await fetch('/api/claude-step', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              systemPrompt: lead.systemPrompt,
              prompt: claudePrompt,
            }),
          });
          const apiData = (await apiRes.json()) as { output?: string; error?: string };
          if (!apiRes.ok || !apiData.output) {
            throw new Error(apiData.error || 'Error llamando a /api/claude-step.');
          }
          outputText = apiData.output;
        }
      } else {
        callbacks.onLog(
          makeLog(
            mission.id,
            lead,
            'action',
            `[${step.stepId}] ${step.title} ejecutándose en Gemini...`
          )
        );
        outputText = await callGeminiStep(step, depContext);
      }

      completedOutputs[step.stepId] = {
        stepId: step.stepId,
        agentRole: step.agentRole,
        title: step.title,
        provider: actualProvider,
        output: outputText,
      };

      patchAgent(lead, {
        status: 'done',
        activityEmoji: '✅',
        bubbleText: 'Paso completado',
        progress: 100,
      });
      patchAgent(sub, {
        status: 'done',
        activityEmoji: '👋',
        bubbleText: 'Entregado, saliendo...',
        exiting: true,
        progress: 100,
      });

      callbacks.onLog(
        makeLog(
          mission.id,
          lead,
          'success',
          `[${step.stepId} · ${actualProvider.toUpperCase()}] ${summarize(outputText)}`
        )
      );

      const subToRemove = sub.id;
      const stepKey = step.stepId;
      window.setTimeout(() => {
        callbacks.onDespawnAgent(subToRemove);
        activeStepSubagents.delete(stepKey);
      }, 2400);
    }

    patchAgent(orchestrator, {
      status: 'working',
      targetDepartment: 'meeting',
      activityEmoji: '📄',
      bubbleText: 'Gemini consolidando entrega final...',
      progress: 92,
    });
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'info',
        'Rayo McQueen (Gemini) consolidando entregables de Gemini + Claude...'
      )
    );

    const consRes = await fetch('/api/orchestrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        ...basePayload,
        action: 'consolidate',
        missionSummary,
        stepResults: steps.map((s) => completedOutputs[s.stepId]),
      }),
    });
    const consData = (await consRes.json()) as { markdown?: string; error?: string };
    if (!consRes.ok || !consData.markdown) {
      throw new Error(consData.error || 'Error consolidando el resultado final.');
    }

    patchAgent(orchestrator, {
      status: 'done',
      targetDepartment: 'executive',
      activityEmoji: '🏆',
      bubbleText: 'Ka-Chow! Misión híbrida completada',
      progress: 100,
    });
    callbacks.onMissionStatus(mission.id, 'done');
    callbacks.onMissionComplete(mission.id, consData.markdown);
    callbacks.onLog(
      makeLog(
        mission.id,
        orchestrator,
        'success',
        'Misión híbrida Gemini + Claude completada y guardada en Markdown.'
      )
    );
  };

  const execute = async () => {
    try {
      callbacks.onMissionStatus(mission.id, 'in_progress');
      if (project.engineMode === 'gemini_claude') {
        await executeHybridGeminiClaude();
      } else {
        await executeGeminiOnly();
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Error al ejecutar la orquestación.';
      patchAgent(orchestrator, {
        status: 'error',
        activityEmoji: '⚠️',
        bubbleText: 'Error en orquestación',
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
