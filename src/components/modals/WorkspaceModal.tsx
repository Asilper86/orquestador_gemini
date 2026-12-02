import { useState } from 'react';
import { Workspace } from '../../types/domain';

interface WorkspaceModalProps {
  workspace: Workspace | null;
  onClose: () => void;
  onSave: (data: Omit<Workspace, 'id' | 'createdAt'>, existingId?: string) => void;
}

const ICONS = ['fa-briefcase', 'fa-rocket', 'fa-gem', 'fa-flask', 'fa-code', 'fa-building'];
const ACCENTS: Workspace['accent'][] = ['cyan', 'amber', 'violet', 'emerald'];

export function WorkspaceModal({
  workspace,
  onClose,
  onSave,
}: WorkspaceModalProps) {
  const [name, setName] = useState(workspace?.name ?? '');
  const [description, setDescription] = useState(workspace?.description ?? '');
  const [icon, setIcon] = useState(workspace?.icon ?? 'fa-rocket');
  const [accent, setAccent] = useState<Workspace['accent']>(workspace?.accent ?? 'cyan');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        name: name.trim(),
        description: description.trim(),
        icon,
        accent,
      },
      workspace?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-slate-100">
            {workspace ? 'Editar Área' : 'Nueva Área / Workspace'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Nombre del área
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Trabajo, Personal, Laboratorio..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Descripción
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tipo de proyectos que agrupa esta área"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Icono
            </label>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setIcon(item)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border text-sm transition ${
                    icon === item
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <i className={`fa-solid ${item}`} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Color de acento
            </label>
            <div className="flex gap-2">
              {ACCENTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setAccent(color)}
                  className={`flex-1 rounded-xl border py-1.5 text-xs font-semibold capitalize transition ${
                    accent === color
                      ? 'border-cyan-400 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400'
                  }`}
                >
                  {color}
                </button>
              ))}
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
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
