import { useState } from 'react';
import {
  AgentConfig,
  Mission,
  MissionLog,
  OfficeChatMessage,
} from '../../types/domain';
import { MarkdownView } from './MarkdownView';

interface LiveConsoleAndOutputProps {
  agents: AgentConfig[];
  mission: Mission | undefined;
  liveLogs: MissionLog[];
  chatMessages: OfficeChatMessage[];
  onSendChat: (text: string) => void;
  onCreateMissionFromChat: (msg: OfficeChatMessage) => void;
  onClearLogs: () => void;
}

const LEVEL_ICON: Record<MissionLog['level'], string> = {
  info: 'fa-circle-info text-sky-400',
  action: 'fa-terminal text-cyan-300',
  success: 'fa-circle-check text-emerald-400',
  warning: 'fa-triangle-exclamation text-amber-400',
  error: 'fa-circle-xmark text-rose-400',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function LiveConsoleAndOutput({
  agents,
  mission,
  liveLogs,
  chatMessages,
  onSendChat,
  onCreateMissionFromChat,
  onClearLogs,
}: LiveConsoleAndOutputProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'logs'>('chat');
  const [agentFilter, setAgentFilter] = useState<string>('all');
  const [chatInput, setChatInput] = useState('');

  const combinedLogs = liveLogs.length > 0 ? liveLogs : mission?.logs ?? [];
  const filteredLogs =
    agentFilter === 'all'
      ? combinedLogs
      : combinedLogs.filter((log) => log.agentId === agentFilter);

  const handleSubmitChat = (event: React.FormEvent) => {
    event.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <section className="glass-panel flex flex-col rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                activeTab === 'chat'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-comments mr-1.5" />
              Chat de Oficina
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                activeTab === 'logs'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-terminal mr-1.5" />
              Logs ({combinedLogs.length})
            </button>
          </div>

          {activeTab === 'logs' && (
            <button
              type="button"
              onClick={onClearLogs}
              className="rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-400 transition hover:text-slate-100"
            >
              <i className="fa-solid fa-broom mr-1" />
              Limpiar
            </button>
          )}
        </div>

        {activeTab === 'chat' ? (
          <div className="flex flex-col gap-2.5">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
              {['/tarea ', '/spawn dev', '/spawn qa', '/spawn ui', '/reunion', '/cafe', '/despachos', '/status'].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    if (cmd === '/tarea ') {
                      setChatInput('/tarea ');
                    } else {
                      onSendChat(cmd);
                    }
                  }}
                  className="shrink-0 rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 font-mono text-cyan-300 transition hover:border-cyan-400/60 hover:bg-cyan-500/15 sm:py-0.5"
                >
                  {cmd.trim()}
                </button>
              ))}
            </div>

            <div className="h-60 overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950/80 p-3 text-xs">
              <div className="space-y-2.5">
                {chatMessages.map((msg) => {
                  const isUser = msg.senderType === 'user';
                  const isClaude = msg.provider === 'claude';
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl border px-3 py-2 ${
                        isUser
                          ? 'ml-8 border-cyan-500/35 bg-cyan-950/35 text-slate-100'
                          : msg.senderType === 'system'
                          ? 'border-slate-800 bg-slate-900/50 text-slate-400'
                          : isClaude
                          ? 'mr-8 border-amber-500/30 bg-amber-950/20 text-slate-200'
                          : 'mr-8 border-slate-800 bg-slate-900/80 text-slate-200'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                        <span
                          className={`font-bold ${
                            isUser
                              ? 'text-cyan-300'
                              : isClaude
                              ? 'text-amber-300'
                              : 'text-sky-300'
                          }`}
                        >
                          {msg.senderName}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onCreateMissionFromChat(msg)}
                            className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                            title="Convertir este mensaje en tarea del Kanban"
                          >
                            + A tarea
                          </button>
                          <span className="text-slate-500">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                      </div>
                      <p className="leading-relaxed">{msg.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmitChat} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Escribe a la oficina o usa /reunion, /cafe, /despachos, /status..."
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
              >
                <i className="fa-solid fa-paper-plane" />
              </button>
            </form>
          </div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAgentFilter('all')}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  agentFilter === 'all'
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                Todos ({combinedLogs.length})
              </button>
              {agents.map((agent) => {
                const active = agentFilter === agent.id;
                const isClaude = agent.provider === 'claude';
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => setAgentFilter(agent.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? isClaude
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                          : 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {agent.characterName}
                  </button>
                );
              })}
            </div>

            <div className="h-[268px] overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950/85 p-3 font-mono text-xs">
              {filteredLogs.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-500">
                  Sin eventos todavía. Lanza una simulación para ver la actividad por departamento.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredLogs.map((log) => {
                    const isClaude = log.provider === 'claude';
                    return (
                      <div
                        key={log.id}
                        className="flex items-start gap-2 rounded-lg border border-slate-800/60 bg-slate-900/50 px-2.5 py-2"
                      >
                        <i
                          className={`fa-solid ${LEVEL_ICON[log.level]} mt-0.5 text-[11px]`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] text-slate-500">
                              {formatTime(log.timestamp)}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                isClaude
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-cyan-500/20 text-cyan-300'
                              }`}
                            >
                              {log.agentName} · {isClaude ? 'CLAUDE' : 'GEMINI'}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-200">{log.message}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <section className="glass-panel flex flex-col rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-wide text-slate-100 uppercase">
              <i className="fa-solid fa-file-code mr-2 text-amber-400" />
              Resultado Consolidado
            </h2>
            <p className="truncate text-xs text-slate-400">
              {mission ? mission.title : 'Ninguna misión seleccionada'}
            </p>
          </div>
        </div>

        <div className="h-[324px] overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950/65 p-4">
          <MarkdownView content={mission?.outputMarkdown ?? ''} />
        </div>
      </section>
    </div>
  );
}
