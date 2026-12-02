import { useState } from 'react';
import { PRESET_SPRITES } from '../../data/seed';
import { AgentConfig, AgentProvider, EngineMode, SpriteMode } from '../../types/domain';

interface AgentModalProps {
  agent: AgentConfig;
  projectEngineMode: EngineMode;
  onClose: () => void;
  onSave: (updated: AgentConfig) => void;
}

export function AgentModal({
  agent,
  projectEngineMode,
  onClose,
  onSave,
}: AgentModalProps) {
  const [characterName, setCharacterName] = useState(agent.characterName);
  const [roleLabel, setRoleLabel] = useState(agent.roleLabel);
  const [tagline, setTagline] = useState(agent.tagline);
  const [provider, setProvider] = useState<AgentProvider>(agent.provider);
  const [systemPrompt, setSystemPrompt] = useState(agent.systemPrompt);
  const [spriteMode, setSpriteMode] = useState<SpriteMode>(agent.sprite.mode);
  const [spriteSrc, setSpriteSrc] = useState(agent.sprite.src);
  const [frameWidth, setFrameWidth] = useState(agent.sprite.sheet.frameWidth);
  const [frameHeight, setFrameHeight] = useState(agent.sprite.sheet.frameHeight);
  const [framesPerRow, setFramesPerRow] = useState(agent.sprite.sheet.framesPerRow);
  const [fps, setFps] = useState(agent.sprite.sheet.fps);
  const [rowIdle, setRowIdle] = useState(agent.sprite.sheet.rows.idle);
  const [rowWorking, setRowWorking] = useState(agent.sprite.sheet.rows.working);
  const [rowWalking, setRowWalking] = useState(agent.sprite.sheet.rows.walking);

  const canUseClaude =
    projectEngineMode === 'gemini_claude' &&
    agent.role !== 'orchestrator' &&
    agent.role !== 'creative';

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSpriteSrc(reader.result);
        if (spriteMode === 'placeholder') {
          setSpriteMode('static');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const resolvedProvider: AgentProvider = canUseClaude ? provider : 'gemini';
    onSave({
      ...agent,
      characterName: characterName.trim() || agent.characterName,
      roleLabel: roleLabel.trim() || agent.roleLabel,
      tagline: tagline.trim(),
      provider: resolvedProvider,
      accentColor: resolvedProvider === 'claude' ? '#f59e0b' : '#38bdf8',
      systemPrompt: systemPrompt.trim(),
      sprite: {
        mode: spriteMode,
        src: spriteSrc.trim(),
        sheet: {
          frameWidth: Math.max(16, Number(frameWidth) || 64),
          frameHeight: Math.max(16, Number(frameHeight) || 64),
          framesPerRow: Math.max(1, Number(framesPerRow) || 4),
          fps: Math.max(1, Number(fps) || 6),
          rows: {
            idle: Math.max(0, Number(rowIdle) || 0),
            working: Math.max(0, Number(rowWorking) || 1),
            walking: Math.max(0, Number(rowWalking) || 2),
          },
        },
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="glass-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              Configurar Agente · {agent.roleLabel}
            </h3>
            <p className="text-xs text-slate-400">
              Personaliza personaje, motor IA, prompt del rol y sprite 2D.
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Personaje
              </label>
              <input
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Etiqueta del rol
              </label>
              <input
                type="text"
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Lema / Tagline
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Proveedor IA
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setProvider('gemini')}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                    provider === 'gemini' || !canUseClaude
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  Gemini
                </button>
                <button
                  type="button"
                  disabled={!canUseClaude}
                  onClick={() => setProvider('claude')}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    canUseClaude && provider === 'claude'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  Claude
                </button>
              </div>
              {!canUseClaude && (
                <p className="mt-1 text-[10px] text-slate-500">
                  {agent.role === 'orchestrator'
                    ? 'El Orquestador siempre utiliza Gemini.'
                    : projectEngineMode === 'gemini_only'
                    ? 'Proyecto en modo Solo Gemini.'
                    : 'Este rol utiliza Gemini por configuración base.'}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              System Prompt del agente
            </label>
            <textarea
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold tracking-wide text-cyan-300 uppercase">
                <i className="fa-solid fa-gamepad mr-1.5" />
                Gestor de Sprites 2D
              </h4>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'static', label: 'PNG Estático' },
                    { id: 'sheet', label: 'Sprite Sheet' },
                    { id: 'placeholder', label: 'Placeholder' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSpriteMode(mode.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      spriteMode === mode.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[100px_1fr]">
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 p-3">
                {spriteMode !== 'placeholder' && spriteSrc ? (
                  <img
                    src={spriteSrc}
                    alt={characterName}
                    className="pixel-canvas h-16 w-16 object-contain"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-cyan-400 bg-slate-800 font-mono text-base font-bold text-slate-100">
                    {characterName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="mt-2 text-[10px] text-slate-400">Vista previa</span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Sprites incluidos en public/sprites/
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_SPRITES.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSpriteSrc(preset.src);
                          setSpriteMode('static');
                        }}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                          spriteSrc === preset.src
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {preset.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={spriteSrc}
                    onChange={(e) => setSpriteSrc(e.target.value)}
                    placeholder="/sprites/mi-personaje.png"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20">
                    <i className="fa-solid fa-upload mr-1.5" />
                    Subir PNG / Sheet
                    <input
                      type="file"
                      accept="image/png,image/webp,image/gif"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {spriteMode === 'sheet' && (
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    frameWidth (px)
                  </label>
                  <input
                    type="number"
                    value={frameWidth}
                    onChange={(e) => setFrameWidth(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    frameHeight (px)
                  </label>
                  <input
                    type="number"
                    value={frameHeight}
                    onChange={(e) => setFrameHeight(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    Frames por fila
                  </label>
                  <input
                    type="number"
                    value={framesPerRow}
                    onChange={(e) => setFramesPerRow(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    FPS animación
                  </label>
                  <input
                    type="number"
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    Fila idle
                  </label>
                  <input
                    type="number"
                    value={rowIdle}
                    onChange={(e) => setRowIdle(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    Fila working
                  </label>
                  <input
                    type="number"
                    value={rowWorking}
                    onChange={(e) => setRowWorking(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    Fila walking
                  </label>
                  <input
                    type="number"
                    value={rowWalking}
                    onChange={(e) => setRowWalking(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
              </div>
            )}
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
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
