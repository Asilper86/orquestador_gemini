import { useEffect, useRef, useState } from 'react';
import {
  buildDoorToDoorPath,
  DEPARTMENT_LIST,
  DEPARTMENTS,
  getDepartmentAtPoint,
  MAP_HEIGHT,
  MAP_WIDTH,
  Point,
} from '../../services/officeMap';
import { getHomeDepartment } from '../../services/simulator';
import {
  AgentConfig,
  AgentRuntimeState,
  DepartmentId,
  EngineMode,
} from '../../types/domain';

interface OfficeCanvasProps {
  agents: AgentConfig[];
  runtimeMap: Record<string, AgentRuntimeState>;
  engineMode: EngineMode;
  backgroundUrl: string;
  activeMissionTitle?: string;
  isSimulating: boolean;
  ambientLifeEnabled: boolean;
  onToggleAmbientLife: () => void;
  onQuickCommand: (command: 'meeting' | 'lounge' | 'home') => void;
  onSelectDepartment: (department: DepartmentId) => void;
  onSelectAgent: (agent: AgentConfig) => void;
}

interface AgentVisualActor {
  x: number;
  y: number;
  facingLeft: boolean;
  targetDepartment: DepartmentId;
  path: Point[];
}

function wrapBubbleText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawAmbientProps(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  meetingOccupied: boolean
) {
  for (let i = 0; i < 3; i += 1) {
    const phase = (timeSec * 0.7 + i * 0.33) % 1;
    const sx = 404 + Math.sin(timeSec * 3 + i * 2) * 4;
    const sy = 406 - phase * 22;
    ctx.fillStyle = `rgba(226, 232, 240, ${(1 - phase) * 0.45})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 3 + phase * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let row = 0; row < 4; row += 1) {
    const blink = Math.sin(timeSec * 4 + row * 1.9) > 0;
    ctx.fillStyle = blink ? '#22d3ee' : '#f59e0b';
    ctx.fillRect(916 + (row % 2) * 52, 74 + row * 15, 4, 3);
  }

  for (let b = 0; b < 3; b += 1) {
    const phase = (timeSec * 0.9 + b * 0.35) % 1;
    const bx = 178 + b * 24 + Math.sin(timeSec * 4 + b) * 2;
    const by = 496 - phase * 18;
    ctx.fillStyle = `rgba(56, 189, 248, ${(1 - phase) * 0.7})`;
    ctx.beginPath();
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (meetingOccupied) {
    const pulse = 0.14 + 0.08 * Math.sin(timeSec * 4);
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
    drawRoundedRect(ctx, 458, 22, 108, 56, 4);
    ctx.fill();
  }
}

function drawDepartmentOverlays(
  ctx: CanvasRenderingContext2D,
  hoveredDept: DepartmentId | null,
  selectedDept: DepartmentId | null,
  occupants: Record<DepartmentId, number>,
  workingDepts: Set<DepartmentId>
) {
  for (const dept of DEPARTMENT_LIST) {
    const isHovered = hoveredDept === dept.id;
    const isSelected = selectedDept === dept.id;
    const isWorking = workingDepts.has(dept.id);
    const count = occupants[dept.id] ?? 0;

    if (isHovered || isSelected || isWorking) {
      ctx.save();
      ctx.strokeStyle = isWorking
        ? dept.accent
        : isSelected
        ? '#38bdf8'
        : 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = isWorking || isSelected ? 2.5 : 1.5;
      drawRoundedRect(
        ctx,
        dept.bounds.x + 2,
        dept.bounds.y + 2,
        dept.bounds.w - 4,
        dept.bounds.h - 4,
        8
      );
      ctx.stroke();

      if (isHovered) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
        ctx.fill();
      }
      ctx.restore();
    }

    const label = count > 0 ? `${dept.shortName} · ${count}` : dept.shortName;
    ctx.font = 'bold 10px monospace';
    const w = Math.max(82, ctx.measureText(label).width + 24);
    const lx = dept.bounds.x + 10;
    const ly = dept.bounds.y + 8;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    drawRoundedRect(ctx, lx, ly, w, 20, 6);
    ctx.fill();
    ctx.strokeStyle = isWorking ? dept.accent : 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = isWorking ? dept.accent : count > 0 ? '#38bdf8' : '#64748b';
    ctx.beginPath();
    ctx.arc(lx + 9, ly + 10, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(label, lx + 17, ly + 13.5);
  }
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  emoji: string | undefined,
  provider: 'gemini' | 'claude'
) {
  const fullText = emoji ? `${emoji} ${text}` : text;
  ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
  const lines = wrapBubbleText(ctx, fullText, 195);
  const longest = lines.reduce(
    (max, line) => Math.max(max, ctx.measureText(line).width),
    0
  );
  const boxW = Math.max(96, Math.min(218, longest + 22));
  const boxH = lines.length * 15 + 13;

  const clampedX = Math.max(boxW / 2 + 12, Math.min(MAP_WIDTH - boxW / 2 - 12, x));
  const topY = Math.max(12, y - boxH - 46);

  ctx.save();
  ctx.shadowColor =
    provider === 'claude'
      ? 'rgba(245, 158, 11, 0.35)'
      : 'rgba(56, 189, 248, 0.35)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(7, 13, 29, 0.94)';
  drawRoundedRect(ctx, clampedX - boxW / 2, topY, boxW, boxH, 9);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = provider === 'claude' ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(clampedX - 6, topY + boxH);
  ctx.lineTo(clampedX + 6, topY + boxH);
  ctx.lineTo(clampedX, topY + boxH + 7);
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 13, 29, 0.94)';
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  lines.forEach((line, idx) => {
    ctx.fillText(line, clampedX, topY + 17 + idx * 15);
  });
}

function drawPlaceholderSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  agent: AgentConfig
) {
  const isClaude = agent.provider === 'claude';
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isClaude ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();

  const initials = agent.characterName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(initials || 'AG', x, y + 5);
}

export function OfficeCanvas({
  agents,
  runtimeMap,
  engineMode,
  backgroundUrl,
  activeMissionTitle,
  isSimulating,
  ambientLifeEnabled,
  onToggleAmbientLife,
  onQuickCommand,
  onSelectDepartment,
  onSelectAgent,
}: OfficeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const actorsRef = useRef<Record<string, AgentVisualActor>>({});
  const hoveredDeptRef = useRef<DepartmentId | null>(null);
  const [selectedDept, setSelectedDept] = useState<DepartmentId | null>(null);
  const selectedDeptRef = useRef<DepartmentId | null>(null);
  selectedDeptRef.current = selectedDept;

  const agentsRef = useRef(agents);
  const runtimeRef = useRef(runtimeMap);
  const bgUrlRef = useRef(backgroundUrl);

  agentsRef.current = agents;
  runtimeRef.current = runtimeMap;
  bgUrlRef.current = backgroundUrl;

  useEffect(() => {
    const urls = new Set<string>();
    if (backgroundUrl) urls.add(backgroundUrl);
    for (const agent of agents) {
      if (agent.sprite.src) urls.add(agent.sprite.src);
    }

    for (const url of urls) {
      if (imagesRef.current.has(url)) continue;
      const img = new Image();
      img.src = url;
      imagesRef.current.set(url, img);
    }
  }, [agents, backgroundUrl]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeSec = now / 1000;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      ctx.imageSmoothingEnabled = false;

      const currentAgents = agentsRef.current;
      const currentRuntime = runtimeRef.current;
      const currentBg = bgUrlRef.current;

      const bgImg = currentBg ? imagesRef.current.get(currentBg) : undefined;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, MAP_WIDTH, MAP_HEIGHT);
      } else {
        ctx.fillStyle = '#070d1d';
        ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
      }

      const occupants: Record<DepartmentId, number> = {
        executive: 0,
        meeting: 0,
        engineering: 0,
        qa_lab: 0,
        lounge: 0,
        design: 0,
      };
      const workingDepts = new Set<DepartmentId>();

      for (const agent of currentAgents) {
        const home = getHomeDepartment(agent.role);
        const runtime = currentRuntime[agent.id];
        const desiredDept = runtime?.targetDepartment ?? home;

        let actor = actorsRef.current[agent.id];
        if (!actor) {
          const spawn = DEPARTMENTS[desiredDept].spots[agent.role];
          actor = {
            x: spawn.x,
            y: spawn.y,
            facingLeft: false,
            targetDepartment: desiredDept,
            path: [],
          };
          actorsRef.current[agent.id] = actor;
        }

        if (actor.targetDepartment !== desiredDept) {
          actor.targetDepartment = desiredDept;
          actor.path = buildDoorToDoorPath(
            { x: actor.x, y: actor.y },
            desiredDept,
            agent.role
          );
        }

        if (actor.path.length > 0) {
          const next = actor.path[0];
          const dx = next.x - actor.x;
          const dy = next.y - actor.y;
          const dist = Math.hypot(dx, dy);
          const speed = 190;

          if (dist <= speed * dt + 1.5) {
            actor.x = next.x;
            actor.y = next.y;
            actor.path.shift();
          } else {
            actor.x += (dx / dist) * speed * dt;
            actor.y += (dy / dist) * speed * dt;
            if (Math.abs(dx) > 1.2) {
              actor.facingLeft = dx < 0;
            }
          }
        }

        const currentRoom = getDepartmentAtPoint(actor.x, actor.y);
        if (currentRoom) {
          occupants[currentRoom] += 1;
          if (runtime?.status === 'working') {
            workingDepts.add(currentRoom);
          }
        }
      }

      drawAmbientProps(ctx, timeSec, occupants.meeting > 0);
      drawDepartmentOverlays(
        ctx,
        hoveredDeptRef.current,
        selectedDeptRef.current,
        occupants,
        workingDepts
      );

      const drawOrder = [...currentAgents].sort((a, b) => {
        const ya = actorsRef.current[a.id]?.y ?? 0;
        const yb = actorsRef.current[b.id]?.y ?? 0;
        return ya - yb;
      });

      for (const agent of drawOrder) {
        const actor = actorsRef.current[agent.id];
        if (!actor) continue;
        const runtime = currentRuntime[agent.id] ?? {
          agentId: agent.id,
          status: 'idle',
          bubbleText: '',
          targetDepartment: getHomeDepartment(agent.role),
          progress: 0,
        };

        const isMoving = actor.path.length > 0;
        const visualStatus = isMoving ? 'walking' : runtime.status;
        const isClaude = agent.provider === 'claude';
        const providerColor = isClaude ? '#f59e0b' : '#38bdf8';

        ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
        ctx.beginPath();
        ctx.ellipse(actor.x, actor.y + 26, 21, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (visualStatus === 'working' || visualStatus === 'waiting_handoff') {
          ctx.strokeStyle =
            visualStatus === 'waiting_handoff' ? '#f59e0b' : providerColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(
            actor.x,
            actor.y + 26,
            25 + Math.sin(timeSec * 6.5) * 3,
            9.5,
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }

        let offsetX = 0;
        let offsetY = 0;
        let scaleX = 1;
        let scaleY = 1;

        if (visualStatus === 'idle') {
          const breathe = Math.sin(timeSec * 2.5 + actor.x * 0.02);
          scaleY = 1 + breathe * 0.025;
          scaleX = 1 - breathe * 0.012;
          offsetY = -breathe * 1.2;
        } else if (visualStatus === 'walking') {
          offsetY = -Math.abs(Math.sin(timeSec * 13)) * 8;
        } else if (visualStatus === 'working') {
          offsetX = Math.sin(timeSec * 22) * 1.2;
          offsetY = Math.cos(timeSec * 18) * 1.2;
        } else if (visualStatus === 'error') {
          offsetX = Math.sin(timeSec * 34) * 3;
        }

        const spriteSize = 66;
        const img = agent.sprite.src
          ? imagesRef.current.get(agent.sprite.src)
          : undefined;
        const imageReady =
          agent.sprite.mode !== 'placeholder' &&
          Boolean(img && img.complete && img.naturalWidth > 0);

        ctx.save();
        ctx.translate(actor.x + offsetX, actor.y + offsetY);
        ctx.scale(actor.facingLeft ? -scaleX : scaleX, scaleY);

        if (imageReady && img) {
          if (agent.sprite.mode === 'sheet') {
            const { frameWidth, frameHeight, framesPerRow, fps, rows } =
              agent.sprite.sheet;
            const rowIndex =
              visualStatus === 'walking'
                ? rows.walking
                : visualStatus === 'working'
                ? rows.working
                : rows.idle;
            const safeFrames = Math.max(1, framesPerRow);
            const frameIndex =
              Math.floor(timeSec * Math.max(1, fps)) % safeFrames;
            ctx.drawImage(
              img,
              frameIndex * frameWidth,
              rowIndex * frameHeight,
              frameWidth,
              frameHeight,
              -spriteSize / 2,
              -spriteSize / 2,
              spriteSize,
              spriteSize
            );
          } else {
            ctx.drawImage(
              img,
              -spriteSize / 2,
              -spriteSize / 2,
              spriteSize,
              spriteSize
            );
          }
        } else {
          drawPlaceholderSprite(ctx, 0, 0, agent);
        }
        ctx.restore();

        if (visualStatus === 'working') {
          for (let p = 0; p < 3; p += 1) {
            const angle = timeSec * 4 + p * 2.1;
            const px = actor.x + Math.cos(angle) * 32;
            const py = actor.y - 10 + Math.sin(angle * 1.6) * 12;
            ctx.fillStyle = p === 0 ? '#ffffff' : providerColor;
            ctx.fillRect(Math.round(px), Math.round(py), 3.5, 3.5);
          }
        }

        if (visualStatus === 'done') {
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(actor.x + 24, actor.y - 24, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#022c22';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('✓', actor.x + 24, actor.y - 20);
        } else if (visualStatus === 'waiting_handoff') {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(actor.x + 24, actor.y - 24, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#451a03';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('!', actor.x + 24, actor.y - 20);
        } else if (visualStatus === 'error') {
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(actor.x + 24, actor.y - 24, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff1f2';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('×', actor.x + 24, actor.y - 20);
        }

        ctx.font = 'bold 10.5px ui-sans-serif, system-ui, sans-serif';
        const tagW = Math.max(76, ctx.measureText(agent.characterName).width + 22);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
        drawRoundedRect(ctx, actor.x - tagW / 2, actor.y + 32, tagW, 19, 6);
        ctx.fill();
        ctx.strokeStyle = providerColor;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.fillStyle = providerColor;
        ctx.beginPath();
        ctx.arc(actor.x - tagW / 2 + 8.5, actor.y + 41.5, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.fillText(agent.characterName, actor.x + 4, actor.y + 45);

        if (runtime.bubbleText) {
          drawSpeechBubble(
            ctx,
            actor.x,
            actor.y,
            runtime.bubbleText,
            runtime.activityEmoji,
            agent.provider
          );
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const toCanvasCoords = (event: React.MouseEvent<HTMLCanvasElement>): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * MAP_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * MAP_HEIGHT,
    };
  };

  const handleCanvasMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(event);
    if (!pt) return;
    hoveredDeptRef.current = getDepartmentAtPoint(pt.x, pt.y);
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(event);
    if (!pt) return;

    for (const agent of agents) {
      const actor = actorsRef.current[agent.id];
      if (actor && Math.hypot(pt.x - actor.x, pt.y - actor.y) <= 36) {
        onSelectAgent(agent);
        return;
      }
    }

    const dept = getDepartmentAtPoint(pt.x, pt.y);
    if (dept) {
      setSelectedDept(dept);
      onSelectDepartment(dept);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-cyan-500/25 bg-slate-950 shadow-[0_0_45px_rgba(6,182,212,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/90 px-4 py-2 text-xs">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isSimulating
                ? 'animate-ping bg-cyan-400'
                : engineMode === 'gemini_claude'
                ? 'bg-amber-400'
                : 'bg-cyan-400'
            }`}
          />
          <span className="font-bold text-slate-100">
            {isSimulating
              ? `Misión en curso: ${activeMissionTitle ?? ''}`
              : 'Oficina 2D por Departamentos'}
          </span>
          {selectedDept && (
            <span className="hidden rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] text-cyan-200 sm:inline">
              <i className={`fa-solid ${DEPARTMENTS[selectedDept].icon} mr-1`} />
              {DEPARTMENTS[selectedDept].name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onQuickCommand('meeting')}
            className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-200 transition hover:border-cyan-400/60 disabled:opacity-40"
            title="Reunir a todos los agentes en War Room"
          >
            <i className="fa-solid fa-people-group mr-1" />
            Reunión
          </button>
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onQuickCommand('lounge')}
            className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] text-emerald-300 transition hover:border-emerald-400/60 disabled:opacity-40"
            title="Enviar al equipo a tomar café"
          >
            <i className="fa-solid fa-mug-hot mr-1" />
            Café
          </button>
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onQuickCommand('home')}
            className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-slate-500 disabled:opacity-40"
            title="Devolver cada agente a su departamento"
          >
            <i className="fa-solid fa-building mr-1" />
            Despachos
          </button>
          <button
            type="button"
            onClick={onToggleAmbientLife}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              ambientLifeEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
            title="Los agentes pasean y toman café solos cuando están en espera"
          >
            <i className="fa-solid fa-person-walking mr-1" />
            Vida {ambientLifeEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="relative w-full">
        <canvas
          ref={canvasRef}
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => {
            hoveredDeptRef.current = null;
          }}
          onClick={handleCanvasClick}
          className="pixel-canvas block h-auto w-full cursor-pointer"
        />

        <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="glass-card flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-cyan-200">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Gemini
            </span>
            <span className="glass-card flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Claude
            </span>
          </div>
          <span className="glass-card hidden rounded-full px-3 py-0.5 text-slate-300 md:inline-flex">
            <i className="fa-solid fa-gamepad mr-1.5 text-cyan-400" />
            Clic en una sala para seleccionar departamento · Clic en un agente para editarlo
          </span>
        </div>
      </div>
    </div>
  );
}
