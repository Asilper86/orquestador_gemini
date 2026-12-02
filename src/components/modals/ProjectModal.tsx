import { useState } from 'react';
import {
  ClaudeBridgeMode,
  EngineMode,
  GitHubRepoSummary,
  Project,
} from '../../types/domain';

interface ProjectModalProps {
  project: Project | null;
  workspaceId: string;
  repos: GitHubRepoSummary[];
  loadingRepos: boolean;
  onSyncRepos: () => void;
  onClose: () => void;
  onSave: (
    data: {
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
  ) => void;
}

export function ProjectModal({
  project,
  workspaceId,
  repos,
  loadingRepos,
  onSyncRepos,
  onClose,
  onSave,
}: ProjectModalProps) {
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [techStack, setTechStack] = useState(
    project?.techStack ?? 'React, TypeScript, Tailwind CSS'
  );
  const [githubRepo, setGithubRepo] = useState(project?.githubRepo ?? '');
  const [githubBranch, setGithubBranch] = useState(project?.githubBranch ?? 'main');
  const [systemPrompt, setSystemPrompt] = useState(project?.systemPrompt ?? '');
  const [engineMode, setEngineMode] = useState<EngineMode>(
    project?.engineMode ??
      (workspaceId === 'ws-trabajo' ? 'gemini_claude' : 'gemini_only')
  );
  const [claudeBridgeMode, setClaudeBridgeMode] = useState<ClaudeBridgeMode>(
    project?.claudeBridgeMode ?? 'claude_code_local'
  );

  const handlePickRepo = (fullName: string) => {
    setGithubRepo(fullName);
    const match = repos.find((r) => r.fullName === fullName);
    if (!match) return;
    setGithubBranch(match.defaultBranch || 'main');
    if (!name.trim()) {
      setName(match.name);
    }
    if (!description.trim() && match.description) {
      setDescription(match.description);
    }
    if (match.language && !techStack.toLowerCase().includes(match.language.toLowerCase())) {
      setTechStack(
        techStack.trim() ? `${match.language}, ${techStack}` : match.language
      );
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        workspaceId: project?.workspaceId ?? workspaceId,
        name: name.trim(),
        description: description.trim(),
        techStack: techStack.trim(),
        githubRepo: githubRepo.trim(),
        githubBranch: githubBranch.trim() || 'main',
        systemPrompt: systemPrompt.trim(),
        engineMode,
        claudeBridgeMode,
      },
      project?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="glass-panel max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-slate-100">
            {project ? 'Configurar Proyecto' : 'Nuevo Proyecto'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-200">
                <i className="fa-brands fa-github mr-1.5 text-cyan-400" />
                Vincular repositorio de GitHub
              </label>
              <button
                type="button"
                disabled={loadingRepos}
                onClick={onSyncRepos}
                className="rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <i
                  className={`fa-solid ${
                    loadingRepos ? 'fa-spinner fa-spin' : 'fa-rotate'
                  } mr-1`}
                />
                {repos.length > 0 ? `Actualizar (${repos.length})` : 'Cargar repos'}
              </button>
            </div>

            {repos.length > 0 && (
              <select
                value={repos.some((r) => r.fullName === githubRepo) ? githubRepo : ''}
                onChange={(e) => handlePickRepo(e.target.value)}
                className="mb-2 w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value="">-- Elegir entre tus repositorios de GitHub --</option>
                {repos.map((repo) => (
                  <option key={repo.id} value={repo.fullName}>
                    {repo.fullName} {repo.private ? '(Privado)' : '(Público)'} ·{' '}
                    {repo.language}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px]">
              <input
                type="text"
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="usuario/repositorio"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="text"
                value={githubBranch}
                onChange={(e) => setGithubBranch(e.target.value)}
                placeholder="main"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                title="Rama por defecto"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Nombre del proyecto
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Core API Facturación"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Stack / Contexto técnico
              </label>
              <input
                type="text"
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                placeholder="React, Node.js, PostgreSQL..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Descripción
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Objetivo principal del proyecto"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Modo de motor (`engine_mode`)
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setEngineMode('gemini_only')}
                className={`rounded-xl border p-3 text-left transition ${
                  engineMode === 'gemini_only'
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-slate-700 bg-slate-900/70 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-200">
                  <i className="fa-solid fa-bolt text-cyan-400" />
                  Solo Gemini
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Gemini orquesta y ejecuta todos los agentes. Ideal para proyectos personales.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setEngineMode('gemini_claude')}
                className={`rounded-xl border p-3 text-left transition ${
                  engineMode === 'gemini_claude'
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-slate-700 bg-slate-900/70 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                  <i className="fa-solid fa-network-wired text-amber-400" />
                  Gemini + Claude
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Gemini planifica y revisa; Claude ejecuta tareas técnicas pesadas.
                </p>
              </button>
            </div>
          </div>

          {engineMode === 'gemini_claude' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-amber-300">
                Conexión con Claude
              </label>
              <select
                value={claudeBridgeMode}
                onChange={(e) => setClaudeBridgeMode(e.target.value as ClaudeBridgeMode)}
                className="w-full rounded-xl border border-amber-500/40 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                <option value="claude_code_local">Puente Local (Claude Code CLI)</option>
                <option value="handoff">Modo Handoff Manual (Copiar / Pegar)</option>
                <option value="api">API Directa de Anthropic</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              System Prompt base del proyecto
            </label>
            <textarea
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Convenciones de código, arquitectura, restricciones de negocio..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              Guardar proyecto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
