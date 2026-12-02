import { useEffect, useState } from 'react';
import {
  checkClaudeBridgeHealth,
  fetchLocalClaudeSessions,
  LocalClaudeSession,
} from '../../services/claudeBridge';

interface ClaudeSessionsModalProps {
  bridgeUrl: string;
  onClose: () => void;
  onImportAsMission: (session: LocalClaudeSession) => void;
  onImportAsProject: (session: LocalClaudeSession) => void;
}

export function ClaudeSessionsModal({
  bridgeUrl,
  onClose,
  onImportAsMission,
  onImportAsProject,
}: ClaudeSessionsModalProps) {
  const [sessions, setSessions] = useState<LocalClaudeSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [bridgeOnline, setBridgeOnline] = useState(false);
  const [claudeVersion, setClaudeVersion] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    checkClaudeBridgeHealth(bridgeUrl)
      .then(async (health) => {
        if (!active) return;
        setBridgeOnline(health.online);
        setClaudeVersion(health.claudeVersion);
        if (!health.online) {
          setError(
            'El Puente Local no está encendido. Ejecuta "npm run bridge" en otra terminal en tu PC.'
          );
          return;
        }
        const list = await fetchLocalClaudeSessions(bridgeUrl);
        if (active) setSessions(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudieron leer las sesiones locales de Claude Code.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bridgeUrl]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="glass-panel max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              <i className="fa-solid fa-terminal mr-2 text-amber-400" />
              Chats y Proyectos de Claude Code Local
            </h3>
            <p className="text-xs text-slate-400">
              {bridgeOnline
                ? `Puente activo (${claudeVersion || 'Claude CLI listo'}) · Importa sesiones locales a tareas o proyectos.`
                : `Puente configurado en ${bridgeUrl}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2 text-amber-400" />
            Consultando Puente Local de Claude Code...
          </div>
        ) : error ? (
          <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-xs text-amber-200">
            <p>
              <i className="fa-solid fa-triangle-exclamation mr-2" />
              {error}
            </p>
            <pre className="rounded-lg bg-slate-950/80 p-2.5 font-mono text-[11px] text-amber-300">
              npm run bridge
            </pre>
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
            El puente está conectado, pero aún no hay sesiones recientes en <code>~/.claude/projects</code>.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      {session.projectFolder}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(session.updatedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-200">
                    {session.preview}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onImportAsMission(session)}
                    className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    + A Misión
                  </button>
                  <button
                    type="button"
                    onClick={() => onImportAsProject(session)}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    + Proyecto
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
