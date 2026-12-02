import { Mission, MissionPriority, MissionStatus } from '../../types/domain';

interface KanbanBoardProps {
  missions: Mission[];
  selectedMissionId: string;
  runningMissionId: string | null;
  onSelectMission: (missionId: string) => void;
  onMoveMission: (missionId: string, nextStatus: MissionStatus) => void;
  onRunMission: (mission: Mission) => void;
  onEditMission: (mission: Mission) => void;
  onDeleteMission: (missionId: string) => void;
  onCreateMission: () => void;
}

const COLUMNS: { status: MissionStatus; title: string; icon: string; badge: string }[] = [
  {
    status: 'pending',
    title: 'Pendiente',
    icon: 'fa-clock',
    badge: 'bg-slate-700/80 text-slate-300',
  },
  {
    status: 'in_progress',
    title: 'En curso',
    icon: 'fa-bolt',
    badge: 'bg-cyan-500/20 text-cyan-300',
  },
  {
    status: 'review',
    title: 'Revisión',
    icon: 'fa-magnifying-glass',
    badge: 'bg-amber-500/20 text-amber-300',
  },
  {
    status: 'done',
    title: 'Hecho',
    icon: 'fa-circle-check',
    badge: 'bg-emerald-500/20 text-emerald-300',
  },
];

const PRIORITY_BADGE: Record<MissionPriority, { label: string; cls: string }> = {
  high: { label: 'Alta', cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300' },
  medium: { label: 'Media', cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
  low: { label: 'Baja', cls: 'border-slate-600 bg-slate-800 text-slate-300' },
};

const NEXT_STATUS: Record<MissionStatus, MissionStatus | null> = {
  pending: 'in_progress',
  in_progress: 'review',
  review: 'done',
  done: null,
};

export function KanbanBoard({
  missions,
  selectedMissionId,
  runningMissionId,
  onSelectMission,
  onMoveMission,
  onRunMission,
  onEditMission,
  onDeleteMission,
  onCreateMission,
}: KanbanBoardProps) {
  return (
    <section className="glass-panel rounded-2xl p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold tracking-wide text-slate-100 uppercase">
            <i className="fa-solid fa-table-columns mr-2 text-cyan-400" />
            Tablero de Misiones
          </h2>
          <p className="text-xs text-slate-400">
            Selecciona una tarjeta para ver logs y Markdown, o ejecútala en el cuartel 2D.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateMission}
          className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
        >
          <i className="fa-solid fa-plus mr-1.5" />
          Añadir misión
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colMissions = missions.filter((m) => m.status === col.status);

          return (
            <div
              key={col.status}
              className="flex min-h-[220px] flex-col rounded-xl border border-slate-800/80 bg-slate-950/50 p-3"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <i className={`fa-solid ${col.icon} text-slate-400`} />
                  {col.title}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${col.badge}`}>
                  {colMissions.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2.5">
                {colMissions.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-800 p-4 text-center text-[11px] text-slate-500">
                    Sin misiones
                  </div>
                ) : (
                  colMissions.map((mission) => {
                    const isSelected = mission.id === selectedMissionId;
                    const isRunning = mission.id === runningMissionId;
                    const nextStatus = NEXT_STATUS[mission.status];
                    const prio = PRIORITY_BADGE[mission.priority];

                    return (
                      <div
                        key={mission.id}
                        onClick={() => onSelectMission(mission.id)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          isSelected
                            ? 'border-cyan-400/60 bg-slate-800/90 shadow-lg shadow-cyan-950/40'
                            : 'border-slate-800 bg-slate-900/75 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs font-bold text-slate-100">
                            {mission.title}
                          </h3>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${prio.cls}`}
                          >
                            {prio.label}
                          </span>
                        </div>

                        <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-400">
                          {mission.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={Boolean(runningMissionId)}
                              onClick={(e) => {
                                e.stopPropagation();
                                onRunMission(mission);
                              }}
                              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                              title="Simular esta misión en el cuartel 2D"
                            >
                              <i
                                className={`fa-solid ${
                                  isRunning ? 'fa-spinner fa-spin' : 'fa-play'
                                } mr-1`}
                              />
                              {isRunning ? 'En curso' : 'Simular'}
                            </button>

                            {nextStatus && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveMission(mission.id, nextStatus);
                                }}
                                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] text-slate-300 transition hover:border-slate-500 hover:text-white"
                                title="Avanzar columna"
                              >
                                <i className="fa-solid fa-arrow-right" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditMission(mission);
                              }}
                              className="rounded p-1 text-[11px] text-slate-400 hover:bg-slate-700 hover:text-slate-100"
                              title="Editar misión"
                            >
                              <i className="fa-solid fa-pen" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteMission(mission.id);
                              }}
                              className="rounded p-1 text-[11px] text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                              title="Eliminar misión"
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
