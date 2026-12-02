import { DEPARTMENTS } from '../../services/officeMap';
import { getHomeDepartment } from '../../services/simulator';
import { AgentConfig, AgentRuntimeState } from '../../types/domain';

interface AgentRosterProps {
  agents: AgentConfig[];
  runtimeMap: Record<string, AgentRuntimeState>;
  onSelectAgent: (agent: AgentConfig) => void;
}

const STATUS_LABELS: Record<AgentRuntimeState['status'], { label: string; style: string }> = {
  idle: {
    label: 'En espera',
    style: 'border-slate-700 bg-slate-800/80 text-slate-300',
  },
  walking: {
    label: 'Moviéndose',
    style: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  working: {
    label: 'Trabajando',
    style: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
  },
  waiting_handoff: {
    label: 'Esperando Handoff',
    style: 'border-amber-500/50 bg-amber-500/20 text-amber-200',
  },
  done: {
    label: 'Completado',
    style: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
  },
  error: {
    label: 'Error',
    style: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
  },
};

export function AgentRoster({
  agents,
  runtimeMap,
  onSelectAgent,
}: AgentRosterProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {agents.map((agent) => {
        const runtime = runtimeMap[agent.id];
        const statusInfo = STATUS_LABELS[runtime?.status ?? 'idle'];
        const isClaude = agent.provider === 'claude';

        return (
          <button
            key={agent.id}
            type="button"
            onClick={() => onSelectAgent(agent)}
            className={`glass-card group flex items-center gap-3 rounded-2xl p-3 text-left transition hover:-translate-y-0.5 ${
              isClaude
                ? 'hover:border-amber-400/50 hover:shadow-lg hover:shadow-amber-950/30'
                : 'hover:border-cyan-400/50 hover:shadow-lg hover:shadow-cyan-950/30'
            }`}
          >
            <div
              className={`relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-slate-950/80 ${
                isClaude ? 'border-amber-500/40' : 'border-cyan-500/40'
              }`}
            >
              {agent.sprite.mode !== 'placeholder' && agent.sprite.src ? (
                <img
                  src={agent.sprite.src}
                  alt={agent.characterName}
                  className="pixel-canvas h-12 w-12 object-contain"
                />
              ) : (
                <span className="font-mono text-sm font-bold text-slate-200">
                  {agent.characterName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span
                className={`absolute right-1 bottom-1 h-2.5 w-2.5 rounded-full border border-slate-950 ${
                  runtime?.status === 'working'
                    ? 'animate-pulse bg-cyan-400'
                    : runtime?.status === 'done'
                    ? 'bg-emerald-400'
                    : runtime?.status === 'waiting_handoff'
                    ? 'animate-pulse bg-amber-400'
                    : 'bg-slate-500'
                }`}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="truncate text-sm font-bold text-slate-100">
                  {agent.characterName}
                </p>
                <span
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    isClaude
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                  }`}
                >
                  {isClaude ? 'Claude' : 'Gemini'}
                </span>
              </div>

              <p className="truncate text-[11px] text-slate-400">
                {agent.roleLabel} ·{' '}
                <span className="text-slate-300">
                  {
                    DEPARTMENTS[
                      runtime?.targetDepartment ?? getHomeDepartment(agent.role)
                    ].shortName
                  }
                </span>
              </p>

              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusInfo.style}`}
                >
                  {statusInfo.label}
                </span>
                <span className="text-[10px] text-slate-500 opacity-0 transition group-hover:opacity-100">
                  <i className="fa-solid fa-pen-to-square mr-1" />
                  Editar
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
