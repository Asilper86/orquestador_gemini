import {
  AgentConfig,
  AppDataState,
  ConnectionsConfig,
  EngineMode,
  Mission,
  PresetSpriteOption,
  Project,
  SpriteSheetConfig,
  Workspace,
} from '../types/domain';

export const DEFAULT_OFFICE_BG = '/sprites/office-departments.png';
export const DEFAULT_OFFICE_BG_VERTICAL = '/sprites/office-departments-vertical.png';

export const DEFAULT_SHEET_CONFIG: SpriteSheetConfig = {
  frameWidth: 64,
  frameHeight: 64,
  framesPerRow: 4,
  fps: 6,
  rows: {
    idle: 0,
    working: 1,
    walking: 2,
  },
};

export const PRESET_SPRITES: PresetSpriteOption[] = [
  {
    id: 'rayo-mcqueen',
    label: 'Rayo McQueen (Orquestador)',
    src: '/sprites/rayo-mcqueen.png',
    roleHint: 'orchestrator',
  },
  {
    id: 'squirtle',
    label: 'Squirtle Dev (Programador)',
    src: '/sprites/squirtle.png',
    roleHint: 'developer',
  },
  {
    id: 'walter-white',
    label: 'Walter White (Analista / QA)',
    src: '/sprites/walter-white.png',
    roleHint: 'analyst_qa',
  },
  {
    id: 'willy-wonka',
    label: 'Willy Wonka (Creativo / UI)',
    src: '/sprites/willy-wonka.png',
    roleHint: 'creative',
  },
  {
    id: 'edna-moda',
    label: 'Edna Moda (Alternativo)',
    src: '/sprites/edna-moda.png',
    roleHint: 'creative',
  },
];

export const DEFAULT_CONNECTIONS: ConnectionsConfig = {
  githubUsername: 'Asilper86',
  githubToken: '',
  gmailAddress: 'adriansilesperez@gmail.com',
  geminiAccountEmail: 'adriansilesperez@gmail.com',
  geminiEnabled: true,
  claudeLocalEnabled: true,
  claudeBridgeUrl: 'http://127.0.0.1:8787',
};

export function createDefaultAgents(
  projectId: string,
  engineMode: EngineMode
): AgentConfig[] {
  const isHybrid = engineMode === 'gemini_claude';

  return [
    {
      id: `${projectId}-orchestrator`,
      role: 'orchestrator',
      roleLabel: 'Orquestador / Jefe',
      characterName: 'Rayo McQueen',
      tagline: 'Ka-Chow! Planifica, delega y valida a toda velocidad.',
      provider: 'gemini',
      accentColor: '#38bdf8',
      homeDepartment: 'executive',
      isCore: true,
      systemPrompt:
        'Actúa como Tech Lead y Orquestador principal. Descompón cada misión en pasos claros, asigna cada tarea al agente adecuado y consolida el resultado final asegurando coherencia técnica.',
      sprite: {
        mode: 'static',
        src: '/sprites/rayo-mcqueen.png',
        sheet: { ...DEFAULT_SHEET_CONFIG },
      },
    },
    {
      id: `${projectId}-developer`,
      role: 'developer',
      roleLabel: 'Programador Senior',
      characterName: 'Squirtle',
      tagline: 'Código limpio, arquitectura sólida y cero dramas.',
      provider: isHybrid ? 'claude' : 'gemini',
      accentColor: isHybrid ? '#f59e0b' : '#22d3ee',
      homeDepartment: 'engineering',
      isCore: true,
      systemPrompt:
        'Actúa como Ingeniero Full-Stack Senior. Implementa soluciones modulares, tipadas y mantenibles listas para producción, evitando complejidad innecesaria.',
      sprite: {
        mode: 'static',
        src: '/sprites/squirtle.png',
        sheet: { ...DEFAULT_SHEET_CONFIG },
      },
    },
    {
      id: `${projectId}-analyst`,
      role: 'analyst_qa',
      roleLabel: 'Analista / QA',
      characterName: 'Walter White',
      tagline: 'Precisión del 99.1% en auditoría, tests y casos borde.',
      provider: isHybrid ? 'claude' : 'gemini',
      accentColor: isHybrid ? '#fb923c' : '#60a5fa',
      homeDepartment: 'qa_lab',
      isCore: true,
      systemPrompt:
        'Actúa como Especialista en QA, Seguridad y Análisis de Datos. Detecta vulnerabilidades, cuellos de botella, errores de tipado y casos borde antes de aprobar cualquier entrega.',
      sprite: {
        mode: 'static',
        src: '/sprites/walter-white.png',
        sheet: { ...DEFAULT_SHEET_CONFIG },
      },
    },
    {
      id: `${projectId}-creative`,
      role: 'creative',
      roleLabel: 'Creativo / UI-Copy',
      characterName: 'Willy Wonka',
      tagline: 'Pura imaginación en diseño UI, microcopy y experiencias memorables.',
      provider: 'gemini',
      accentColor: '#06b6d4',
      homeDepartment: 'design',
      isCore: true,
      systemPrompt:
        'Actúa como Director Creativo de UI/UX y Copywriting técnico. Diseña interfaces oscuras visualmente impactantes, flujos claros y documentación impecable.',
      sprite: {
        mode: 'static',
        src: '/sprites/willy-wonka.png',
        sheet: { ...DEFAULT_SHEET_CONFIG },
      },
    },
  ];
}

export function createSeedState(): AppDataState {
  const now = new Date().toISOString();

  const workspaces: Workspace[] = [
    {
      id: 'ws-trabajo',
      name: 'Trabajo',
      description: 'Proyectos corporativos con orquestación híbrida Gemini + Claude Code local.',
      icon: 'fa-briefcase',
      accent: 'amber',
      createdAt: now,
    },
    {
      id: 'ws-personal',
      name: 'Personal',
      description: 'Laboratorio personal, repositorios propios y automatizaciones 100% Gemini.',
      icon: 'fa-rocket',
      accent: 'cyan',
      createdAt: now,
    },
    {
      id: 'ws-freelance',
      name: 'Freelance',
      description: 'Entregas a clientes, prototipos rápidos y sitios desplegados en Netlify.',
      icon: 'fa-gem',
      accent: 'violet',
      createdAt: now,
    },
  ];

  const projects: Project[] = [
    {
      id: 'proj-core-saas',
      workspaceId: 'ws-trabajo',
      name: 'Core SaaS Platform',
      description: 'API interna, panel de analítica y microservicios en producción.',
      techStack: 'React, TypeScript, Node.js, PostgreSQL, Docker',
      githubRepo: 'Asilper86/core-saas-platform',
      githubBranch: 'main',
      systemPrompt:
        'Prioriza seguridad, retrocompatibilidad de endpoints REST y cobertura de tests en flujos críticos de facturación.',
      engineMode: 'gemini_claude',
      claudeBridgeMode: 'claude_code_local',
      officeBackgroundUrl: DEFAULT_OFFICE_BG,
      agents: createDefaultAgents('proj-core-saas', 'gemini_claude'),
      createdAt: now,
    },
    {
      id: 'proj-orquestador-2d',
      workspaceId: 'ws-personal',
      name: 'Orquestador Multiagente 2D',
      description: 'Cuartel general visual 2D para dirigir agentes Gemini y Claude en tiempo real.',
      techStack: 'React, Vite, Tailwind CSS, Canvas 2D, Netlify Functions, Supabase',
      githubRepo: 'Asilper86/orquestador_gemini',
      githubBranch: 'main',
      systemPrompt:
        'Código modular, tipado estricto en TypeScript, estética dark glassmorphism y Canvas pixel-art nítido.',
      engineMode: 'gemini_only',
      claudeBridgeMode: 'claude_code_local',
      officeBackgroundUrl: DEFAULT_OFFICE_BG,
      agents: createDefaultAgents('proj-orquestador-2d', 'gemini_only'),
      createdAt: now,
    },
    {
      id: 'proj-landing-studio',
      workspaceId: 'ws-freelance',
      name: 'Portal Cliente Studio',
      description: 'Web corporativa con panel autogestionable y optimización SEO.',
      techStack: 'React, Vite, Tailwind CSS, Netlify',
      githubRepo: '',
      githubBranch: 'main',
      systemPrompt:
        'Enfócate en tiempos de carga rápidos, accesibilidad AA y mensajes claros orientados a conversión.',
      engineMode: 'gemini_only',
      claudeBridgeMode: 'claude_code_local',
      officeBackgroundUrl: DEFAULT_OFFICE_BG,
      agents: createDefaultAgents('proj-landing-studio', 'gemini_only'),
      createdAt: now,
    },
  ];

  const missions: Mission[] = [
    {
      id: 'mis-1',
      projectId: 'proj-core-saas',
      title: 'Refactorizar middleware de autenticación JWT',
      description:
        'Auditar renovación de tokens, añadir rotación segura de refresh tokens y cubrir casos límite de concurrencia.',
      status: 'pending',
      priority: 'high',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
    },
    {
      id: 'mis-2',
      projectId: 'proj-core-saas',
      title: 'Diseñar vista de métricas en tiempo real',
      description:
        'Definir jerarquía visual de KPIs, microcopy de alertas y estructura de componentes reutilizables.',
      status: 'review',
      priority: 'medium',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: `## Propuesta consolidada — Vista de Métricas

### Arquitectura recomendada (Willy Wonka + Squirtle)
- Contenedor principal con tarjetas glassmorphism e indicadores de energía en tiempo real.
- Separación por estado: Gemini (cian), Claude (ámbar) y alertas críticas (rosa).

\`\`\`tsx
export interface MetricCardProps {
  label: string;
  value: string;
  delta: string;
  tone: 'cyan' | 'amber' | 'rose';
}
\`\`\`

### Checklist QA (Walter White)
- Validado renderizado a 60 FPS sin bloqueos de hilo principal.
- Fallbacks definidos cuando el stream pierde conexión.`,
      logs: [],
    },
    {
      id: 'mis-3',
      projectId: 'proj-orquestador-2d',
      title: 'Validar cuartel pixel-art y sincronización GitHub',
      description:
        'Comprobar desplazamientos de Rayo McQueen, Squirtle, Walter White y Willy Wonka junto a la carga real de repositorios.',
      status: 'pending',
      priority: 'high',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
    },
    {
      id: 'mis-4',
      projectId: 'proj-orquestador-2d',
      title: 'Preparar esquema JSON del orquestador',
      description:
        'Definir contrato de pasos con dependencias para la Netlify Function de la Fase 2.',
      status: 'done',
      priority: 'medium',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: `## Contrato JSON del Planificador

\`\`\`json
{
  "missionSummary": "Ejecución estructurada por roles",
  "steps": [
    { "stepId": "s1", "agentRole": "developer", "instruction": "Implementar servicio", "dependsOn": [] },
    { "stepId": "s2", "agentRole": "analyst_qa", "instruction": "Auditar casos borde", "dependsOn": ["s1"] },
    { "stepId": "s3", "agentRole": "creative", "instruction": "Documentar entrega", "dependsOn": ["s2"] }
  ]
}
\`\`\``,
      logs: [],
    },
    {
      id: 'mis-5',
      projectId: 'proj-landing-studio',
      title: 'Redactar hero y sección de casos de éxito',
      description:
        'Crear propuesta de valor directa, llamadas a la acción y bloques de testimonios.',
      status: 'pending',
      priority: 'low',
      createdAt: now,
      updatedAt: now,
      outputMarkdown: '',
      logs: [],
    },
  ];

  return {
    workspaces,
    projects,
    missions,
    chatsByProject: {},
    activeWorkspaceId: 'ws-trabajo',
    activeProjectId: 'proj-core-saas',
    connections: { ...DEFAULT_CONNECTIONS },
  };
}
