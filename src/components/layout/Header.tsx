import { ConnectionsConfig, Project, Workspace } from '../../types/domain';

interface HeaderProps {
  workspace: Workspace | undefined;
  project: Project | undefined;
  connections: ConnectionsConfig;
  repoCount: number;
  isSimulating: boolean;
  onSimulate: () => void;
  onStopSimulation: () => void;
  onEditProject: () => void;
  onConfigureOfficeBg: () => void;
  onOpenConnections: () => void;
  onImportGitHubIssues: () => void;
  onCreateMission: () => void;
}

export function Header({
  workspace,
  project,
  connections,
  repoCount,
  isSimulating,
  onSimulate,
  onStopSimulation,
  onEditProject,
  onConfigureOfficeBg,
  onOpenConnections,
  onImportGitHubIssues,
  onCreateMission,
}: HeaderProps) {
  if (!project) {
    return (
      <header className="glass-panel flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
        <p className="text-sm text-slate-400">
          Selecciona o crea un proyecto en el panel izquierdo para comenzar.
        </p>
        <button
          type="button"
          onClick={onOpenConnections}
          className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200"
        >
          <i className="fa-solid fa-plug-circle-bolt mr-1.5" />
          Cuentas y Conexiones
        </button>
      </header>
    );
  }

  const isHybrid = project.engineMode === 'gemini_claude';

  return (
    <header className="glass-panel sticky top-0 z-20 flex flex-col gap-3 border-b border-slate-800/80 px-5 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-medium text-slate-300">
              {workspace?.name ?? 'Área'}
            </span>
            <i className="fa-solid fa-chevron-right text-[9px] text-slate-600" />
            <span className="text-sm font-bold text-slate-100">{project.name}</span>
            {project.githubRepo && (
              <a
                href={`https://github.com/${project.githubRepo}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-0.5 text-[11px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                <i className="fa-brands fa-github text-cyan-400" />
                {project.githubRepo}
                {project.githubBranch && (
                  <span className="rounded bg-slate-800 px-1.5 text-[10px] text-slate-400">
                    {project.githubBranch}
                  </span>
                )}
              </a>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold shadow-sm ${
                isHybrid
                  ? 'border-amber-500/50 bg-gradient-to-r from-cyan-500/20 via-slate-900/80 to-amber-500/25 text-amber-200'
                  : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
              }`}
            >
              <i
                className={`fa-solid ${
                  isHybrid
                    ? 'fa-network-wired text-amber-400'
                    : 'fa-bolt text-cyan-400'
                }`}
              />
              <span>
                {isHybrid ? 'Motor: Gemini + Claude' : 'Motor: Solo Gemini'}
              </span>
              {isHybrid && (
                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] text-amber-200">
                  {project.claudeBridgeMode === 'claude_code_local'
                    ? 'Claude Code Local'
                    : project.claudeBridgeMode === 'handoff'
                    ? 'Handoff Manual'
                    : 'API Directa'}
                </span>
              )}
            </div>

            <span className="hidden text-xs text-slate-400 xl:inline">
              <i className="fa-solid fa-layer-group mr-1.5 text-slate-500" />
              {project.techStack}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.githubRepo && (
            <button
              type="button"
              onClick={onImportGitHubIssues}
              className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
              title="Importar issues abiertos del repositorio como misiones"
            >
              <i className="fa-brands fa-github mr-1.5 text-cyan-400" />
              Issues
            </button>
          )}

          <button
            type="button"
            onClick={onConfigureOfficeBg}
            className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
          >
            <i className="fa-solid fa-image mr-1.5 text-cyan-400" />
            Fondo HQ
          </button>

          <button
            type="button"
            onClick={onEditProject}
            className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500"
          >
            <i className="fa-solid fa-sliders mr-1.5 text-slate-400" />
            Proyecto
          </button>

          <button
            type="button"
            onClick={onCreateMission}
            className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <i className="fa-solid fa-plus mr-1.5" />
            Misión
          </button>

          {isSimulating ? (
            <button
              type="button"
              onClick={onStopSimulation}
              className="rounded-xl border border-rose-500/50 bg-rose-500/20 px-4 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/30"
            >
              <i className="fa-solid fa-stop mr-1.5" />
              Detener
            </button>
          ) : (
            <button
              type="button"
              onClick={onSimulate}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110 ${
                isHybrid
                  ? 'bg-gradient-to-r from-cyan-400 to-amber-400 shadow-amber-500/25'
                  : 'bg-gradient-to-r from-cyan-400 to-sky-500 shadow-cyan-500/25'
              }`}
            >
              <i className="fa-solid fa-play mr-1.5" />
              Simular Orquestación
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenConnections}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/75 px-2.5 py-1 text-slate-200 transition hover:border-cyan-400/50"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                repoCount > 0 ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <i className="fa-brands fa-github text-slate-300" />
            <span>{connections.githubUsername || 'GitHub'}</span>
            {repoCount > 0 && (
              <span className="text-emerald-300">({repoCount} repos)</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenConnections}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/75 px-2.5 py-1 text-slate-200 transition hover:border-rose-400/50"
          >
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            <i className="fa-solid fa-envelope text-rose-300" />
            <span>{connections.gmailAddress || 'Gmail'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenConnections}
            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-cyan-200 transition hover:border-cyan-400"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connections.geminiEnabled
                  ? 'bg-cyan-400 shadow-[0_0_6px_#22d3ee]'
                  : 'bg-slate-500'
              }`}
            />
            Gemini {connections.geminiEnabled ? 'Activo' : 'Pausado'}
          </button>

          <button
            type="button"
            onClick={onOpenConnections}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-amber-200 transition hover:border-amber-400"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connections.claudeLocalEnabled
                  ? 'bg-amber-400 shadow-[0_0_6px_#f59e0b]'
                  : 'bg-slate-500'
              }`}
            />
            Claude Local {connections.claudeLocalEnabled ? 'Activo' : 'Pausado'}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenConnections}
          className="font-semibold text-cyan-300 transition hover:text-cyan-200"
        >
          <i className="fa-solid fa-plug mr-1" />
          Gestionar cuentas
        </button>
      </div>
    </header>
  );
}
