import { useState } from 'react';
import { fetchGitHubRepos } from '../../services/github';
import { ConnectionsConfig, GitHubRepoSummary } from '../../types/domain';

interface ConnectionsModalProps {
  connections: ConnectionsConfig;
  repos: GitHubRepoSummary[];
  onClose: () => void;
  onSave: (updated: ConnectionsConfig, fetchedRepos?: GitHubRepoSummary[]) => void;
}

export function ConnectionsModal({
  connections,
  repos,
  onClose,
  onSave,
}: ConnectionsModalProps) {
  const [githubUsername, setGithubUsername] = useState(connections.githubUsername);
  const [githubToken, setGithubToken] = useState(connections.githubToken);
  const [gmailAddress, setGmailAddress] = useState(connections.gmailAddress);
  const [geminiAccountEmail, setGeminiAccountEmail] = useState(
    connections.geminiAccountEmail
  );
  const [geminiEnabled, setGeminiEnabled] = useState(connections.geminiEnabled);
  const [claudeLocalEnabled, setClaudeLocalEnabled] = useState(
    connections.claudeLocalEnabled
  );
  const [claudeBridgeUrl, setClaudeBridgeUrl] = useState(
    connections.claudeBridgeUrl
  );

  const [testingGithub, setTestingGithub] = useState(false);
  const [githubMessage, setGithubMessage] = useState('');
  const [githubError, setGithubError] = useState('');
  const [previewRepos, setPreviewRepos] = useState<GitHubRepoSummary[]>(repos);

  const handleTestGitHub = async () => {
    setTestingGithub(true);
    setGithubError('');
    setGithubMessage('');
    try {
      const list = await fetchGitHubRepos(githubUsername, githubToken);
      setPreviewRepos(list);
      const privCount = list.filter((r) => r.private).length;
      setGithubMessage(
        `Conectado: ${list.length} repositorios detectados (${privCount} privados).`
      );
    } catch (err) {
      setGithubError(
        err instanceof Error ? err.message : 'No se pudo conectar con GitHub.'
      );
    } finally {
      setTestingGithub(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave(
      {
        githubUsername: githubUsername.trim(),
        githubToken: githubToken.trim(),
        gmailAddress: gmailAddress.trim(),
        geminiAccountEmail: geminiAccountEmail.trim(),
        geminiEnabled,
        claudeLocalEnabled,
        claudeBridgeUrl: claudeBridgeUrl.trim() || 'http://127.0.0.1:8787',
      },
      previewRepos
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="glass-panel max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              <i className="fa-solid fa-plug-circle-bolt mr-2 text-cyan-400" />
              Centro de Conexiones y Cuentas
            </h3>
            <p className="text-xs text-slate-400">
              Vincula tus repositorios de GitHub, tu cuenta Gmail y el estado de tus motores Gemini y Claude.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-100">
                  <i className="fa-brands fa-github text-base" />
                </span>
                <div>
                  <h4 className="text-xs font-bold text-slate-100 uppercase">
                    GitHub · Repositorios e Issues
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Conecta tu usuario para repos públicos o añade un PAT para repos privados.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={testingGithub}
                onClick={handleTestGitHub}
                className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <i
                  className={`fa-solid ${
                    testingGithub ? 'fa-spinner fa-spin' : 'fa-rotate'
                  } mr-1.5`}
                />
                Sincronizar repos
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Usuario de GitHub
                </label>
                <input
                  type="text"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="Asilper86"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Personal Access Token (opcional · repos privados)
                </label>
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_... o github_pat_..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            {githubMessage && (
              <p className="mt-2.5 text-xs text-emerald-300">
                <i className="fa-solid fa-circle-check mr-1.5" />
                {githubMessage}
              </p>
            )}
            {githubError && (
              <p className="mt-2.5 text-xs text-rose-300">
                <i className="fa-solid fa-circle-exclamation mr-1.5" />
                {githubError}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
                <i className="fa-solid fa-envelope text-sm" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-100 uppercase">
                  Cuenta Google / Gmail
                </h4>
                <p className="text-[11px] text-slate-400">
                  Identidad principal para acceso privado vía Google OAuth en Supabase (Fase 4).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Correo Gmail autorizado
                </label>
                <input
                  type="email"
                  value={gmailAddress}
                  onChange={(e) => setGmailAddress(e.target.value)}
                  placeholder="tu-correo@gmail.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <div className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300">
                  <i className="fa-brands fa-google mr-1.5 text-cyan-400" />
                  OAuth Gmail listo para activar en Supabase Auth
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-cyan-500/35 bg-cyan-950/20 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-200">
                  <i className="fa-solid fa-bolt mr-1.5 text-cyan-400" />
                  Cuenta Gemini
                </span>
                <button
                  type="button"
                  onClick={() => setGeminiEnabled((v) => !v)}
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    geminiEnabled
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                  }`}
                >
                  {geminiEnabled ? 'ACTIVA' : 'PAUSADA'}
                </button>
              </div>
              <label className="mb-1 block text-[11px] text-slate-300">
                Cuenta Google AI Studio
              </label>
              <input
                type="email"
                value={geminiAccountEmail}
                onChange={(e) => setGeminiAccountEmail(e.target.value)}
                className="w-full rounded-xl border border-cyan-500/30 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <p className="mt-2 text-[10px] text-slate-400">
                La clave <code className="text-cyan-300">GEMINI_API_KEY</code> se conectará de forma segura en Netlify Functions (Fase 2).
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/35 bg-amber-950/20 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-200">
                  <i className="fa-solid fa-terminal mr-1.5 text-amber-400" />
                  Claude Code Local
                </span>
                <button
                  type="button"
                  onClick={() => setClaudeLocalEnabled((v) => !v)}
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    claudeLocalEnabled
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                  }`}
                >
                  {claudeLocalEnabled ? 'ACTIVA' : 'PAUSADA'}
                </button>
              </div>
              <label className="mb-1 block text-[11px] text-slate-300">
                URL del Puente Local (Fase 3)
              </label>
              <input
                type="text"
                value={claudeBridgeUrl}
                onChange={(e) => setClaudeBridgeUrl(e.target.value)}
                className="w-full rounded-xl border border-amber-500/30 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
              />
              <p className="mt-2 text-[10px] text-slate-400">
                CLI detectado en tu PC (<code className="text-amber-300">claude.exe</code>). Usará tu sesión local activa.
              </p>
            </div>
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
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
            >
              Guardar conexiones
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
