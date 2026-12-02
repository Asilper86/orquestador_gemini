import { Project, Workspace } from '../../types/domain';

interface SidebarProps {
  workspaces: Workspace[];
  projects: Project[];
  activeWorkspaceId: string;
  activeProjectId: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectProject: (projectId: string) => void;
  onCreateWorkspace: () => void;
  onEditWorkspace: (workspace: Workspace) => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onResetDemo: () => void;
  cloudStatus: 'local' | 'syncing' | 'synced';
  userEmail?: string;
  onSignOut?: () => void;
}

const ACCENT_STYLES: Record<Workspace['accent'], string> = {
  cyan: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
  amber: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
  violet: 'text-violet-300 bg-violet-500/15 border-violet-500/30',
  emerald: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
};

export function Sidebar({
  workspaces,
  projects,
  activeWorkspaceId,
  activeProjectId,
  mobileOpen,
  onCloseMobile,
  onSelectWorkspace,
  onSelectProject,
  onCreateWorkspace,
  onEditWorkspace,
  onDeleteWorkspace,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onResetDemo,
  cloudStatus,
  userEmail,
  onSignOut,
}: SidebarProps) {
  const workspaceProjects = projects.filter(
    (p) => p.workspaceId === activeWorkspaceId
  );
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const handleSelectProjectAndClose = (projectId: string) => {
    onSelectProject(projectId);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`glass-panel safe-top safe-bottom fixed inset-y-0 left-0 z-50 flex w-[84vw] max-w-[320px] shrink-0 flex-col justify-between overflow-y-auto border-r border-slate-800/80 transition-transform duration-300 lg:static lg:z-auto lg:w-72 lg:max-w-none lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-6 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/20">
                <i className="fa-solid fa-microchip text-lg" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-wide text-slate-100">
                  ORQUESTADOR HQ
                </h1>
                <p className="text-[11px] text-slate-400">
                  Gemini + Claude · 2D Studio
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseMobile}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-300 lg:hidden"
              aria-label="Cerrar menú"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Áreas / Workspaces
              </span>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onCreateWorkspace();
                }}
                className="rounded-lg border border-slate-700/70 bg-slate-800/70 px-2.5 py-1 text-[11px] text-cyan-300 transition hover:border-cyan-400/60 hover:bg-cyan-500/10"
              >
                <i className="fa-solid fa-plus mr-1" />
                Área
              </button>
            </div>

            <div className="space-y-1.5">
              {workspaces.map((ws) => {
                const isActive = ws.id === activeWorkspaceId;
                const count = projects.filter((p) => p.workspaceId === ws.id).length;

                return (
                  <div
                    key={ws.id}
                    className={`group flex items-center justify-between rounded-xl border px-3 py-2.5 transition ${
                      isActive
                        ? 'border-cyan-500/40 bg-slate-800/90 shadow-md shadow-cyan-950/40'
                        : 'border-transparent bg-slate-900/40 hover:border-slate-700/60 hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectWorkspace(ws.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs ${ACCENT_STYLES[ws.accent]}`}
                      >
                        <i className={`fa-solid ${ws.icon}`} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-100">
                          {ws.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {count} {count === 1 ? 'proyecto' : 'proyectos'}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          onCloseMobile();
                          onEditWorkspace(ws);
                        }}
                        className="rounded p-1.5 text-xs text-slate-400 hover:bg-slate-700 hover:text-slate-100"
                        title="Editar área"
                      >
                        <i className="fa-solid fa-pen" />
                      </button>
                      {workspaces.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteWorkspace(ws.id)}
                          className="rounded p-1.5 text-xs text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                          title="Eliminar área"
                        >
                          <i className="fa-solid fa-trash" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="truncate text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Proyectos · {activeWorkspace?.name ?? ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onCreateProject();
                }}
                className="rounded-lg border border-slate-700/70 bg-slate-800/70 px-2.5 py-1 text-[11px] text-cyan-300 transition hover:border-cyan-400/60 hover:bg-cyan-500/10"
              >
                <i className="fa-solid fa-plus mr-1" />
                Proyecto
              </button>
            </div>

            <div className="space-y-2">
              {workspaceProjects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700/70 p-4 text-center text-xs text-slate-400">
                  No hay proyectos en esta área todavía.
                </div>
              ) : (
                workspaceProjects.map((project) => {
                  const isActive = project.id === activeProjectId;
                  const isHybrid = project.engineMode === 'gemini_claude';

                  return (
                    <div
                      key={project.id}
                      className={`group rounded-xl border p-3 transition ${
                        isActive
                          ? isHybrid
                            ? 'border-amber-500/45 bg-gradient-to-br from-slate-800/95 to-amber-950/20'
                            : 'border-cyan-500/45 bg-gradient-to-br from-slate-800/95 to-cyan-950/20'
                          : 'border-slate-800/80 bg-slate-900/50 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectProjectAndClose(project.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-semibold text-slate-100">
                            {project.name}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                            {project.description}
                          </p>
                        </button>
                        <div className="flex items-center gap-1 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => {
                              onCloseMobile();
                              onEditProject(project);
                            }}
                            className="rounded p-1.5 text-xs text-slate-400 hover:bg-slate-700 hover:text-slate-100"
                            title="Editar proyecto"
                          >
                            <i className="fa-solid fa-sliders" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(project.id)}
                            className="rounded p-1.5 text-xs text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                            title="Eliminar proyecto"
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            isHybrid
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isHybrid ? 'bg-amber-400' : 'bg-cyan-400'
                            }`}
                          />
                          {isHybrid ? 'Gemini + Claude' : 'Solo Gemini'}
                        </span>

                        {project.githubRepo && (
                          <span
                            className="truncate text-[10px] text-slate-400"
                            title={project.githubRepo}
                          >
                            <i className="fa-brands fa-github mr-1" />
                            {project.githubRepo.split('/').pop()}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <i
                className={`fa-solid ${
                  cloudStatus === 'synced'
                    ? 'fa-cloud text-emerald-400'
                    : cloudStatus === 'syncing'
                    ? 'fa-rotate fa-spin text-cyan-400'
                    : 'fa-database text-cyan-400'
                }`}
              />
              {cloudStatus === 'synced'
                ? 'Supabase Sync ON'
                : cloudStatus === 'syncing'
                ? 'Sincronizando...'
                : 'Modo localStorage'}
            </span>
            <button
              type="button"
              onClick={onResetDemo}
              className="text-slate-400 transition hover:text-amber-300"
            >
              <i className="fa-solid fa-rotate-left mr-1" />
              Reset
            </button>
          </div>
          {userEmail && onSignOut && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-[10px]">
              <span className="truncate text-slate-300">{userEmail}</span>
              <button
                type="button"
                onClick={onSignOut}
                className="shrink-0 font-semibold text-rose-300 hover:text-rose-200"
              >
                Salir
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
