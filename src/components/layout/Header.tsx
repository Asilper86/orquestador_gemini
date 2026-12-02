import { ConnectionsConfig, Project, Workspace } from '../../types/domain';

interface HeaderProps {
  workspace: Workspace | undefined;
  project: Project | undefined;
  connections: ConnectionsConfig;
  repoCount: number;
  isRunning: boolean;
  onOpenMobileMenu: () => void;
  onRunReal: () => void;
  onSimulate: () => void;
  onStopExecution: () => void;
  onEditProject: () => void;
  onConfigureOfficeBg: () => void;
  onOpenConnections: () => void;
  onOpenClaudeSessions: () => void;
  onImportGitHubIssues: () => void;
  onCreateMission: () => void;
}

export function Header({
  workspace,
  project,
  connections,
  repoCount,
  isRunning,
  onOpenMobileMenu,
  onRunReal,
  onSimulate,
  onStopExecution,
  onEditProject,
  onConfigureOfficeBg,
  onOpenConnections,
  onOpenClaudeSessions,
  onImportGitHubIssues,
  onCreateMission,
}: HeaderProps) {
  if (!project) {
    return (
      <header className="glass-panel safe-top sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-200 lg:hidden"
          aria-label="Abrir menú"
        >
          <i className="fa-solid fa-bars" />
        </button>
        <p className="truncate text-xs text-slate-400 sm:text-sm">
          Selecciona o crea un proyecto para comenzar.
        </p>
        <button
          type="button"
          onClick={onOpenConnections}
          className="shrink-0 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200"
        >
          <i className="fa-solid fa-plug-circle-bolt mr-1.5" />
          Cuentas
        </button>
      </header>
    );
  }

  const isHybrid = project.engineMode === 'gemini_claude';

  return (
    <header className="glass-panel safe-top sticky top-0 z-20 flex flex-col gap-2.5 border-b border-slate-800/80 px-3.5 pb-3 sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-slate-200 active:scale-95 lg:hidden"
            aria-label="Abrir menú de áreas y proyectos"
          >
            <i className="fa-solid fa-bars text-sm" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="truncate font-medium text-slate-300">
                {workspace?.name ?? 'Área'}
              </span>
              <i className="fa-solid fa-chevron-right text-[8px] text-slate-600" />
              <span className="truncate text-xs font-bold text-slate-100 sm:text-sm">
                {project.name}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold sm:px-3 sm:py-1 sm:text-xs ${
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
                <span>{isHybrid ? 'Gemini + Claude' : 'Solo Gemini'}</span>
                {isHybrid && (
                  <span className="hidden rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] text-amber-200 sm:inline">
                    {project.claudeBridgeMode === 'claude_code_local'
                      ? 'Claude Code Local'
                      : project.claudeBridgeMode === 'handoff'
                      ? 'Handoff Manual'
                      : 'API Directa'}
                  </span>
                )}
              </div>

              {project.githubRepo && (
                <a
                  href={`https://github.com/${project.githubRepo}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-0.5 text-[11px] text-slate-200 transition hover:border-cyan-400/50 sm:inline-flex"
                >
                  <i className="fa-brands fa-github text-cyan-400" />
                  {project.githubRepo}
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            {isHybrid && (
              <button
                type="button"
                onClick={onOpenClaudeSessions}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                title="Importar chats y proyectos de Claude Code local"
              >
                <i className="fa-solid fa-terminal mr-1.5 text-amber-400" />
                Chats Claude
              </button>
            )}
            {project.githubRepo && (
              <button
                type="button"
                onClick={onImportGitHubIssues}
                className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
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
              Mapa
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
          </div>

          {isRunning ? (
            <button
              type="button"
              onClick={onStopExecution}
              className="rounded-xl border border-rose-500/50 bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-200 active:scale-95"
            >
              <i className="fa-solid fa-stop mr-1.5" />
              <span className="hidden sm:inline">Detener</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onSimulate}
                className="rounded-xl border border-slate-700 bg-slate-900/90 px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white active:scale-95"
                title="Ejecutar simulación offline sin consumir API"
              >
                <i className="fa-solid fa-flask sm:mr-1" />
                <span className="hidden sm:inline">Simular</span>
              </button>
              <button
                type="button"
                onClick={onRunReal}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg transition active:scale-95 sm:px-4 ${
                  isHybrid
                    ? 'bg-gradient-to-r from-cyan-400 to-amber-400 shadow-amber-500/25'
                    : 'bg-gradient-to-r from-cyan-400 to-sky-500 shadow-cyan-500/25'
                }`}
                title={
                  isHybrid
                    ? 'Orquestar en modo híbrido Gemini + Claude'
                    : 'Orquestar misión real con Gemini (/api/orchestrate)'
                }
              >
                <i className="fa-solid fa-bolt sm:mr-1.5" />
                <span className="ml-1 sm:ml-0">
                  {isHybrid ? 'Ejecutar' : 'Gemini'}
                </span>
                <span className="hidden xl:inline">
                  {isHybrid ? ' Híbrido' : ' Real'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/80 pt-2 text-[11px]">
        <button
          type="button"
          onClick={onOpenConnections}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-slate-200"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              repoCount > 0 ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <i className="fa-brands fa-github text-slate-300" />
          <span>{connections.githubUsername || 'GitHub'}</span>
          {repoCount > 0 && <span className="text-emerald-300">({repoCount})</span>}
        </button>

        <button
          type="button"
          onClick={onOpenConnections}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-slate-200"
        >
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          <i className="fa-solid fa-envelope text-rose-300" />
          <span>{connections.gmailAddress || 'Gmail'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenConnections}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-cyan-200"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connections.geminiEnabled ? 'bg-cyan-400' : 'bg-slate-500'
            }`}
          />
          Gemini
        </button>

        <button
          type="button"
          onClick={onOpenConnections}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-amber-200"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connections.claudeLocalEnabled ? 'bg-amber-400' : 'bg-slate-500'
            }`}
          />
          Claude
        </button>

        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          {isHybrid && (
            <button
              type="button"
              onClick={onOpenClaudeSessions}
              className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-amber-200"
            >
              <i className="fa-solid fa-terminal mr-1" />
              Chats
            </button>
          )}
          {project.githubRepo && (
            <button
              type="button"
              onClick={onImportGitHubIssues}
              className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-cyan-200"
            >
              <i className="fa-brands fa-github mr-1" />
              Issues
            </button>
          )}
          <button
            type="button"
            onClick={onConfigureOfficeBg}
            className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200"
          >
            <i className="fa-solid fa-image mr-1 text-cyan-400" />
            Mapa
          </button>
          <button
            type="button"
            onClick={onEditProject}
            className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200"
          >
            <i className="fa-solid fa-sliders mr-1 text-slate-400" />
            Config
          </button>
        </div>
      </div>
    </header>
  );
}
