import { useEffect, useState } from 'react';
import { fetchRepoIssues } from '../../services/github';
import { GitHubIssueSummary } from '../../types/domain';

interface GitHubIssuesModalProps {
  repoFullName: string;
  githubToken: string;
  onClose: () => void;
  onImportIssue: (issue: GitHubIssueSummary) => void;
}

export function GitHubIssuesModal({
  repoFullName,
  githubToken,
  onClose,
  onImportIssue,
}: GitHubIssuesModalProps) {
  const [issues, setIssues] = useState<GitHubIssueSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchRepoIssues(repoFullName, githubToken)
      .then((list) => {
        if (active) setIssues(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudieron cargar las issues del repositorio.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repoFullName, githubToken]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="glass-panel max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              <i className="fa-brands fa-github mr-2 text-cyan-400" />
              Issues abiertas · {repoFullName}
            </h3>
            <p className="text-xs text-slate-400">
              Convierte cualquier issue real de GitHub en una misión del Kanban.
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
            <i className="fa-solid fa-spinner fa-spin mr-2 text-cyan-400" />
            Consultando GitHub API...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
            <i className="fa-solid fa-triangle-exclamation mr-2" />
            {error}
          </div>
        ) : issues.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
            No hay issues abiertas en este repositorio ahora mismo.
          </div>
        ) : (
          <div className="space-y-2.5">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-cyan-300">
                      #{issue.number}
                    </span>
                    <p className="truncate text-xs font-bold text-slate-100">
                      {issue.title}
                    </p>
                  </div>
                  {issue.body && (
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                      {issue.body}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onImportIssue(issue)}
                  className="shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <i className="fa-solid fa-download mr-1" />
                  Importar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
