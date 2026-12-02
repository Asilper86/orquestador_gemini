import { useState } from 'react';

export interface HandoffRequest {
  stepId: string;
  agentName: string;
  roleLabel: string;
  stepTitle: string;
  prompt: string;
  reason: string;
}

interface ClaudeHandoffModalProps {
  request: HandoffRequest;
  onSubmitResponse: (responseText: string) => void;
  onFallbackGemini: () => void;
  onCancel: () => void;
}

export function ClaudeHandoffModal({
  request,
  onSubmitResponse,
  onFallbackGemini,
  onCancel,
}: ClaudeHandoffModalProps) {
  const [responseText, setResponseText] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(request.prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!responseText.trim()) return;
    onSubmitResponse(responseText.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="glass-panel max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border-amber-500/45 p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
              <i className="fa-solid fa-hand" />
              Handoff Claude · {request.agentName}
            </span>
            <h3 className="mt-1.5 text-base font-bold text-slate-100">
              [{request.stepId}] {request.stepTitle}
            </h3>
            <p className="text-xs text-slate-400">{request.reason}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-amber-200">
                1. Prompt preparado para Claude
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-lg border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <i className={`fa-solid ${copied ? 'fa-check' : 'fa-copy'} mr-1.5`} />
                {copied ? 'Copiado' : 'Copiar prompt'}
              </button>
            </div>
            <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/90 p-3 font-mono text-[11px] text-slate-300">
              {request.prompt}
            </pre>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-200">
                2. Pega aquí la respuesta de Claude
              </label>
              <textarea
                rows={6}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Pega la solución de Claude para que Rayo McQueen (Gemini) continúe y consolide la misión..."
                className="w-full rounded-xl border border-amber-500/35 bg-slate-900/90 p-3 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onFallbackGemini}
                className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <i className="fa-solid fa-bolt mr-1.5" />
                Ejecutar este paso con Gemini
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
                >
                  <i className="fa-solid fa-paper-plane mr-1.5" />
                  Entregar respuesta
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
