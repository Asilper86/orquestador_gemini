import { GoogleGenAI, Type } from '@google/genai';

type SubagentRole = 'developer' | 'analyst_qa' | 'creative';

interface IncomingAgent {
  id: string;
  role: 'orchestrator' | SubagentRole;
  roleLabel: string;
  characterName: string;
  provider: 'gemini' | 'claude';
  systemPrompt: string;
}

interface PlanStep {
  stepId: string;
  agentRole: SubagentRole;
  title: string;
  instruction: string;
  dependsOn: string[];
}

interface StepResultPayload {
  stepId: string;
  agentRole: SubagentRole;
  title: string;
  provider: 'gemini' | 'claude';
  output: string;
}

interface OrchestratePayload {
  action?: 'full' | 'plan' | 'step' | 'consolidate';
  project: {
    name: string;
    description: string;
    techStack: string;
    githubRepo: string;
    systemPrompt: string;
    engineMode: 'gemini_only' | 'gemini_claude';
  };
  mission: {
    id: string;
    title: string;
    description: string;
  };
  agents: IncomingAgent[];
  step?: PlanStep;
  dependencyContext?: string;
  missionSummary?: string;
  stepResults?: StepResultPayload[];
}

interface OrchestrationPlan {
  missionSummary: string;
  steps: PlanStep[];
}

const PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    missionSummary: {
      type: Type.STRING,
      description: 'Resumen corto en español del plan de ejecución.',
    },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepId: { type: Type.STRING },
          agentRole: {
            type: Type.STRING,
            enum: ['developer', 'analyst_qa', 'creative'],
          },
          title: { type: Type.STRING },
          instruction: { type: Type.STRING },
          dependsOn: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['stepId', 'agentRole', 'title', 'instruction', 'dependsOn'],
      },
    },
  },
  required: ['missionSummary', 'steps'],
};

function orderStepsByDependencies(steps: PlanStep[]): PlanStep[] {
  const remaining = [...steps];
  const ordered: PlanStep[] = [];
  const completed = new Set<string>();

  while (remaining.length > 0) {
    let progressed = false;
    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i];
      const ready = candidate.dependsOn.every((dep) => completed.has(dep));
      if (ready) {
        ordered.push(candidate);
        completed.add(candidate.stepId);
        remaining.splice(i, 1);
        progressed = true;
        break;
      }
    }
    if (!progressed) {
      const next = remaining.shift();
      if (next) {
        ordered.push(next);
        completed.add(next.stepId);
      }
    }
  }

  return ordered;
}

function summarizeText(text: string): string {
  const firstNonEmpty = text
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('```'));
  if (!firstNonEmpty) return 'Paso completado.';
  return firstNonEmpty.length > 140
    ? `${firstNonEmpty.slice(0, 137)}...`
    : firstNonEmpty;
}

function buildProjectContext(project: OrchestratePayload['project']): string {
  return [
    `Proyecto: ${project.name}`,
    `Descripción: ${project.description || 'N/A'}`,
    `Stack técnico: ${project.techStack || 'N/A'}`,
    `Repositorio GitHub: ${project.githubRepo || 'N/A'}`,
    `Directrices del proyecto: ${project.systemPrompt || 'Código limpio y modular.'}`,
  ].join('\n');
}

function isRetryableModelError(msg: string): boolean {
  const upper = msg.toUpperCase();
  return (
    upper.includes('404') ||
    upper.includes('NOT_FOUND') ||
    upper.includes('503') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('OVERLOADED') ||
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED')
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error:
          'Falta GEMINI_API_KEY en el servidor. Añádela en tu archivo .env local o en Netlify.',
      },
      { status: 503 }
    );
  }

  let body: OrchestratePayload;
  try {
    body = (await request.json()) as OrchestratePayload;
  } catch {
    return Response.json({ error: 'JSON inválido en la petición.' }, { status: 400 });
  }

  if (!body.project?.name || !body.mission?.title) {
    return Response.json(
      { error: 'Faltan datos del proyecto o de la misión.' },
      { status: 400 }
    );
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const modelCandidates = [
    configuredModel,
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-2.5-flash-lite',
  ].filter((m, idx, arr): m is string => Boolean(m) && arr.indexOf(m) === idx);

  let activeModel = modelCandidates[0];
  const ai = new GoogleGenAI({ apiKey });

  async function generateWithFallback(
    contents: string,
    config: Parameters<typeof ai.models.generateContent>[0]['config']
  ) {
    let lastError: unknown;
    const ordered = [
      activeModel,
      ...modelCandidates.filter((m) => m !== activeModel),
    ];

    for (let pass = 0; pass < 2; pass += 1) {
      for (const candidate of ordered) {
        try {
          const res = await ai.models.generateContent({
            model: candidate,
            contents,
            config,
          });
          activeModel = candidate;
          return res;
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (!isRetryableModelError(msg)) {
            throw err;
          }
        }
      }
      if (pass === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
    throw lastError;
  }

  const projectContext = buildProjectContext(body.project);
  const orchestrator = body.agents.find((a) => a.role === 'orchestrator');

  async function createPlan(): Promise<{ missionSummary: string; steps: PlanStep[] }> {
    const planResponse = await generateWithFallback(
      `${projectContext}\n\nMisión a orquestar:\nTítulo: ${body.mission.title}\nInstrucciones: ${body.mission.description}\n\nGenera un plan concreto de 2 a 4 pasos usando los roles disponibles (developer, analyst_qa, creative) en español.`,
      {
        systemInstruction:
          orchestrator?.systemPrompt ||
          'Eres el Tech Lead Orquestador. Divide la misión en pasos accionables y claros con dependencias lógicas.',
        responseMimeType: 'application/json',
        responseSchema: PLAN_SCHEMA,
      }
    );

    const rawPlan = planResponse.text?.trim() || '{}';
    const parsedPlan = JSON.parse(rawPlan) as OrchestrationPlan;
    const rawSteps = Array.isArray(parsedPlan.steps) ? parsedPlan.steps : [];

    const normalizedSteps: PlanStep[] =
      rawSteps.length > 0
        ? rawSteps.slice(0, 5)
        : [
            {
              stepId: 's1',
              agentRole: 'developer',
              title: 'Implementación técnica',
              instruction: `Desarrollar la solución principal para: ${body.mission.title}`,
              dependsOn: [],
            },
            {
              stepId: 's2',
              agentRole: 'analyst_qa',
              title: 'Auditoría QA y casos borde',
              instruction: 'Revisar seguridad, tipado y posibles fallos.',
              dependsOn: ['s1'],
            },
            {
              stepId: 's3',
              agentRole: 'creative',
              title: 'Documentación y UX',
              instruction: 'Pulir textos, interfaz y guía de uso.',
              dependsOn: ['s2'],
            },
          ];

    return {
      missionSummary:
        parsedPlan.missionSummary ||
        `Plan de ${normalizedSteps.length} pasos generado por Gemini.`,
      steps: orderStepsByDependencies(normalizedSteps),
    };
  }

  async function executeSingleGeminiStep(
    step: PlanStep,
    dependencyContext: string
  ): Promise<{ output: string; summary: string }> {
    const roleAgent = body.agents.find((a) => a.role === step.agentRole);
    const stepPrompt = [
      projectContext,
      `Misión global: ${body.mission.title} — ${body.mission.description}`,
      dependencyContext ? `Contexto de pasos previos:\n${dependencyContext}` : '',
      `Tu paso asignado (${step.stepId} · ${step.title}):\n${step.instruction}`,
      'Responde en español, de forma técnica, concisa y accionable. Incluye bloques de código Markdown si aplica.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const stepResult = await generateWithFallback(stepPrompt, {
      systemInstruction:
        roleAgent?.systemPrompt ||
        `Actúa como especialista en el rol ${step.agentRole}. Entrega soluciones limpias, modulares y listas para producción.`,
    });

    const output = stepResult.text?.trim() || 'Sin respuesta generada en este paso.';
    return { output, summary: summarizeText(output) };
  }

  async function consolidateResults(
    missionSummary: string,
    results: StepResultPayload[]
  ): Promise<string> {
    const allStepText = results
      .map(
        (res) =>
          `## Paso ${res.stepId} (${res.agentRole} · ${res.provider.toUpperCase()} · ${res.title})\n${res.output}`
      )
      .join('\n\n');

    const finalResult = await generateWithFallback(
      `${projectContext}\n\nMisión: ${body.mission.title}\nResumen del plan: ${missionSummary}\n\nEntregables del equipo:\n${allStepText}\n\nConsolida todo en un documento Markdown limpio en español con: resumen ejecutivo, implementación final con bloques de código copiables y checklist de verificación QA.`,
      {
        systemInstruction:
          orchestrator?.systemPrompt ||
          'Consolida el trabajo del equipo en un único entregable Markdown claro, estructurado y sin relleno.',
      }
    );

    return finalResult.text?.trim() || allStepText;
  }

  const action = body.action ?? 'full';

  if (action === 'plan') {
    try {
      const plan = await createPlan();
      return Response.json({ ok: true, model: activeModel, ...plan });
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Error al generar el plan.' },
        { status: 502 }
      );
    }
  }

  if (action === 'step') {
    if (!body.step) {
      return Response.json({ error: 'Falta el paso a ejecutar.' }, { status: 400 });
    }
    try {
      const result = await executeSingleGeminiStep(
        body.step,
        body.dependencyContext || ''
      );
      return Response.json({ ok: true, model: activeModel, ...result });
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Error ejecutando paso Gemini.' },
        { status: 502 }
      );
    }
  }

  if (action === 'consolidate') {
    try {
      const markdown = await consolidateResults(
        body.missionSummary || '',
        body.stepResults ?? []
      );
      return Response.json({ ok: true, model: activeModel, markdown });
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Error consolidando resultados.' },
        { status: 502 }
      );
    }
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
      };

      try {
        send('orchestrator_planning', {
          message: `Analizando "${body.mission.title}" con ${activeModel}...`,
          model: activeModel,
        });

        const plan = await createPlan();
        send('plan_ready', plan);

        const stepOutputs: Record<string, StepResultPayload> = {};

        for (const step of plan.steps) {
          send('step_start', {
            stepId: step.stepId,
            agentRole: step.agentRole,
            title: step.title,
            instruction: step.instruction,
            provider: 'gemini',
          });

          const depContext = step.dependsOn
            .map((depId) => {
              const prev = stepOutputs[depId];
              if (!prev) return '';
              return `### Salida previa [${depId} · ${prev.title}]\n${prev.output}`;
            })
            .filter(Boolean)
            .join('\n\n');

          const stepRes = await executeSingleGeminiStep(step, depContext);

          stepOutputs[step.stepId] = {
            stepId: step.stepId,
            agentRole: step.agentRole,
            title: step.title,
            provider: 'gemini',
            output: stepRes.output,
          };

          send('step_done', {
            stepId: step.stepId,
            agentRole: step.agentRole,
            title: step.title,
            summary: stepRes.summary,
            output: stepRes.output,
          });
        }

        send('consolidating', {
          message: 'Consolidando entregables de todos los departamentos...',
        });

        const finalMarkdown = await consolidateResults(
          plan.missionSummary,
          plan.steps.map((s) => stepOutputs[s.stepId])
        );

        send('mission_complete', {
          markdown: finalMarkdown,
          missionSummary: plan.missionSummary,
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Error inesperado durante la orquestación con Gemini.';
        send('error', { message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
