import { useState } from 'react';
import { ALLOWED_OWNER_EMAIL, getSupabaseClient } from '../../services/supabase';

interface LoginScreenProps {
  blockedEmailMessage?: string;
}

export function LoginScreen({ blockedEmailMessage }: LoginScreenProps) {
  const [email, setEmail] = useState(ALLOWED_OWNER_EMAIL);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(blockedEmailMessage || '');

  const handleEmailLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail !== ALLOWED_OWNER_EMAIL) {
      setError(`Acceso restringido exclusivamente a ${ALLOWED_OWNER_EMAIL}.`);
      return;
    }

    setLoading(true);
    setError('');
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    setLoading(false);

    if (authErr) {
      setError(authErr.message);
    }
  };

  const handleGoogleLogin = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setLoading(true);
    setError('');

    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    setLoading(false);

    if (authErr) {
      setError(authErr.message);
    }
  };

  return (
    <div className="safe-top safe-bottom flex min-h-[100dvh] items-center justify-center p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/40 bg-slate-900/90 shadow-lg shadow-cyan-500/20">
            <img
              src="/sprites/rayo-mcqueen.png"
              alt="Orquestador HQ"
              className="pixel-canvas h-12 w-12 object-contain"
            />
          </div>
          <h1 className="text-lg font-bold tracking-wide text-slate-100">
            ORQUESTADOR HQ · 2D
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Acceso privado cerrado · Sincronizado en todos tus dispositivos
          </p>
        </div>

        {(error || blockedEmailMessage) && (
          <div className="mb-4 rounded-xl border border-rose-500/45 bg-rose-950/60 p-3 text-xs text-rose-200">
            <i className="fa-solid fa-shield-halved mr-1.5 text-rose-400" />
            {error || blockedEmailMessage}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGoogleLogin()}
          className="mb-4 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-xs font-bold text-slate-100 transition hover:border-cyan-400/60 hover:bg-slate-800 disabled:opacity-50"
        >
          <i className="fa-brands fa-google text-cyan-400" />
          Continuar con Google ({ALLOWED_OWNER_EMAIL})
        </button>

        <div className="my-4 flex items-center gap-3 text-[10px] text-slate-500 uppercase">
          <div className="h-px flex-1 bg-slate-800" />
          <span>o con contraseña</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Correo autorizado
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? (
              <>
                <i className="fa-solid fa-spinner fa-spin mr-1.5" />
                Verificando sesión...
              </>
            ) : (
              <>
                <i className="fa-solid fa-lock-open mr-1.5" />
                Entrar al Cuartel General
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-slate-500">
          Registro público desactivado · Políticas RLS activas en Supabase
        </p>
      </div>
    </div>
  );
}
