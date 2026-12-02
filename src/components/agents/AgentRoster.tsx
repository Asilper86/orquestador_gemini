import { useMemo } from 'react';
import { DEPARTMENTS } from '../../services/officeMap';
import {
  generatePersonAppearance,
  renderPixelPersonPreview,
} from '../../services/pixelPerson';
import { getHomeDepartment } from '../../services/simulator';
import { AgentConfig, AgentRole, AgentRuntimeState } from '../../types/domain';

interface AgentRosterProps {
  agents: AgentConfig[];
  runtimeMap: Record<string, AgentRuntimeState>;
  onSelectAgent: (agent: AgentConfig) => void;
  onGenerateAgent: (role: AgentRole) => void;
  onRemoveAgent: (agentId: string) => void;
}

const STATUS_LABELS: Record<
  AgentRuntimeState['status'],
  { label: string; style: string }
> = {
  idle: {
    label: 'En espera',
    style: 'border-slate-700 bg-slate-800/80 text-slate-300',
  },
  walking: {
    label: 'Caminando',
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

function AgentAvatar({ agent }: { agent: AgentConfig }) {
  const previewUrl = useMemo(() => {
    if (agent.sprite.mode !== 'pixel_person') return '';
    const appearance =
      agent.sprite.appearance ??
      generatePersonAppearance(agent.id, agent.provider);
    return renderPixelPersonPreview(appearance);
  }, [agent.id, agent.provider, agent.sprite.mode, agent.sprite.appearance]);

  if (agent.sprite.mode === 'pixel_person' && previewUrl) {
    return (
      <img
        src={previewUrl}
        alt={agent.characterName}
        className="pixel-canvas h-12 w-12 object-contain"
      />
    );
  }

  if (agent.sprite.mode !== 'placeholder' && agent.sprite.src) {
    return (
      <img
        src={agent.sprite.src}
        alt={agent.characterName}
        className="pixel-canvas h-12 w-12 object-contain"
      />
    );
  }

  return (
    <span className="font-mono text-sm font-bold text-slate-200">
      {agent.characterName.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function AgentRoster({
  agents,
  runtimeMap,
  onSelectAgent,
  onGenerateAgent,
  onRemoveAgent,
}: AgentRosterProps) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold tracking-wider text-slate-200 uppercase">
            <i className="fa-solid fa-users-gear mr-2 text-cyan-400" />
            Equipo Activo en Oficina ({agents.length})
          </h2>
          <p className="text-[11px] text-slate-400">
            Cada agente nuevo genera una persona 2D única que entra por la puerta a su departamento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onGenerateAgent('developer')}
            className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
          >
            <i className="fa-solid fa-user-plus mr-1.5" />
            + Persona Dev
          </button>
          <button
            type="button"
            onClick={() => onGenerateAgent('analyst_qa')}
            className="rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-1.5 text-[11px] font-semibold text-orange-200 transition hover:bg-orange-500/25"
          >
            <i className="fa-solid fa-user-plus mr-1.5" />
            + Persona QA
          </button>
          <button
            type="button"
            onClick={() => onGenerateAgent('creative')}
            className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <i className="fa-solid fa-user-plus mr-1.5" />
            + Persona UI
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {agents.map((agent) => {
          const runtime = runtimeMap[agent.id];
          const statusInfo = STATUS_LABELS[runtime?.status ?? 'idle'];
          const isClaude = agent.provider === 'claude';
          const currentDept =
            runtime?.targetDepartment ??
            getHomeDepartment(agent.role, agent.homeDepartment);

          return (
            <div
              key={agent.id}
              onClick={() => onSelectAgent(agent)}
              className={`glass-card group relative flex cursor-pointer items-center gap-3 rounded-2xl p-3 text-left transition hover:-translate-y-0.5 ${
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
                <AgentAvatar agent={agent} />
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
                  <div className="flex min-w-0 items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-slate-100">
                      {agent.characterName}
                    </p>
                    {agent.isTemporary && (
                      <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 uppercase">
                        Sub
                      </span>
                    )}
                  </div>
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
                    {DEPARTMENTS[currentDept].shortName}
                  </span>
                </p>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusInfo.style}`}
                  >
                    {statusInfo.label}
                  </span>

                  <div className="flex items-center gap-1">
                    {!agent.isCore && !agent.isTemporary && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveAgent(agent.id);
                        }}
                        className="rounded p-1.5 text-[11px] text-slate-400 opacity-100 transition hover:bg-rose-500/20 hover:text-rose-300 lg:opacity-0 lg:group-hover:opacity-100"
                        title="Despedir agente de la oficina"
                      >
                        <i className="fa-solid fa-user-minus" />
                      </button>
                    )}
                    <span className="text-[11px] text-slate-500 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                      <i className="fa-solid fa-pen-to-square" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
