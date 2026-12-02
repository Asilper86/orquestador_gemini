import { useState } from 'react';
import { DEFAULT_OFFICE_BG } from '../../data/seed';

interface OfficeBgModalProps {
  currentUrl: string;
  onClose: () => void;
  onSave: (url: string) => void;
}

export function OfficeBgModal({
  currentUrl,
  onClose,
  onSave,
}: OfficeBgModalProps) {
  const [url, setUrl] = useState(currentUrl || DEFAULT_OFFICE_BG);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="glass-panel w-full max-w-lg rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              Mapa de la Oficina 2D
            </h3>
            <p className="text-xs text-slate-400">
              Recomendado: PNG 1024×576 px (16:9). Elige entre los mapas incluidos o sube el tuyo.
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

        <div className="space-y-4">
          <div className="flex h-44 items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
            {url ? (
              <img
                src={url}
                alt="Vista previa mapa"
                className="pixel-canvas h-full w-full object-cover"
              />
            ) : (
              <div className="text-center text-xs text-slate-400">
                <i className="fa-solid fa-layer-group mb-2 text-2xl text-cyan-400" />
                <p>Sin mapa seleccionado</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setUrl('/sprites/office-departments.png')}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                url === '/sprites/office-departments.png'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <i className="fa-solid fa-building mr-1.5" />
              Oficina 6 Departamentos (RPG)
            </button>
            <button
              type="button"
              onClick={() => setUrl('/sprites/office-hq.png')}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                url === '/sprites/office-hq.png'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <i className="fa-solid fa-microchip mr-1.5" />
              Cuartel Sci-Fi Central
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="/sprites/office-departments.png"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
            <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20">
              <i className="fa-solid fa-upload mr-1.5" />
              Subir PNG personalizado
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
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
              type="button"
              onClick={() => onSave(url.trim())}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              Aplicar mapa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
