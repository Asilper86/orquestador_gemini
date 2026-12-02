import { AgentProvider, AgentRuntimeStatus, PersonAppearance } from '../types/domain';

const SKIN_TONES = ['#f9d5b8', '#f1c29b', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_COLORS = ['#1e1b18', '#4a3121', '#8b4513', '#d4a359', '#991b1b', '#334155', '#6d28d9'];
const GEMINI_SHIRTS = ['#0284c7', '#0891b2', '#2563eb', '#0ea5e9', '#4f46e5'];
const CLAUDE_SHIRTS = ['#d97706', '#ea580c', '#b45309', '#f59e0b', '#c2410c'];
const PANTS_COLORS = ['#1e293b', '#0f172a', '#334155', '#3f3f46', '#1e3a5f'];
const HAIR_STYLES: PersonAppearance['hairStyle'][] = ['short', 'spiky', 'bob', 'long', 'curly'];
const ACCESSORIES: PersonAppearance['accessory'][] = ['none', 'glasses', 'headset', 'tie'];

const FIRST_NAMES = [
  'Alex', 'Nora', 'Leo', 'Maya', 'Hugo', 'Sara', 'Diego', 'Elena',
  'Bruno', 'Clara', 'Mateo', 'Lucía', 'Iván', 'Sofía', 'Gael', 'Valeria',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function generatePersonAppearance(
  seed: string,
  provider: AgentProvider
): PersonAppearance {
  const h = hashString(seed);
  const shirts = provider === 'claude' ? CLAUDE_SHIRTS : GEMINI_SHIRTS;

  return {
    skinTone: SKIN_TONES[h % SKIN_TONES.length],
    hairColor: HAIR_COLORS[(h >> 3) % HAIR_COLORS.length],
    hairStyle: HAIR_STYLES[(h >> 6) % HAIR_STYLES.length],
    shirtColor: shirts[(h >> 9) % shirts.length],
    pantsColor: PANTS_COLORS[(h >> 12) % PANTS_COLORS.length],
    accessory: ACCESSORIES[(h >> 15) % ACCESSORIES.length],
  };
}

export function generateRandomPersonName(seed: string): string {
  const h = hashString(seed);
  return FIRST_NAMES[h % FIRST_NAMES.length];
}

function px(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  scale: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.round(ox + x * scale),
    Math.round(oy + y * scale),
    Math.ceil(w * scale),
    Math.ceil(h * scale)
  );
}

export function drawPixelPerson(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  appearance: PersonAppearance,
  status: AgentRuntimeStatus,
  timeSec: number,
  scale = 3
) {
  const ox = centerX - 8 * scale;
  const oy = centerY - 11 * scale;

  const isWalking = status === 'walking';
  const isWorking = status === 'working';
  const isWaiting = status === 'waiting_handoff';
  const isDone = status === 'done';

  const walkFrame = isWalking ? Math.floor(timeSec * 8) % 4 : 0;
  const leftLegOffset = walkFrame === 1 ? -1 : walkFrame === 3 ? 1 : 0;
  const rightLegOffset = walkFrame === 3 ? -1 : walkFrame === 1 ? 1 : 0;
  const typeArm = isWorking ? (Math.floor(timeSec * 10) % 2 === 0 ? -1 : 0) : 0;
  const blink = !isWalking && Math.floor(timeSec * 2) % 9 === 0 && (timeSec * 2) % 1 < 0.18;

  const outline = '#090d16';

  // Head outline + face
  px(ctx, ox, oy, scale, 4, 2, 8, 7, outline);
  px(ctx, ox, oy, scale, 5, 3, 6, 5, appearance.skinTone);

  // Hair by style
  if (appearance.hairStyle === 'short') {
    px(ctx, ox, oy, scale, 4, 1, 8, 3, appearance.hairColor);
    px(ctx, ox, oy, scale, 4, 3, 1, 2, appearance.hairColor);
    px(ctx, ox, oy, scale, 11, 3, 1, 2, appearance.hairColor);
  } else if (appearance.hairStyle === 'spiky') {
    px(ctx, ox, oy, scale, 4, 1, 8, 3, appearance.hairColor);
    px(ctx, ox, oy, scale, 5, 0, 2, 2, appearance.hairColor);
    px(ctx, ox, oy, scale, 9, 0, 2, 2, appearance.hairColor);
  } else if (appearance.hairStyle === 'bob') {
    px(ctx, ox, oy, scale, 3, 1, 10, 3, appearance.hairColor);
    px(ctx, ox, oy, scale, 3, 3, 2, 5, appearance.hairColor);
    px(ctx, ox, oy, scale, 11, 3, 2, 5, appearance.hairColor);
  } else if (appearance.hairStyle === 'long') {
    px(ctx, ox, oy, scale, 3, 1, 10, 3, appearance.hairColor);
    px(ctx, ox, oy, scale, 3, 3, 2, 8, appearance.hairColor);
    px(ctx, ox, oy, scale, 11, 3, 2, 8, appearance.hairColor);
  } else {
    px(ctx, ox, oy, scale, 3, 1, 10, 3, appearance.hairColor);
    px(ctx, ox, oy, scale, 4, 0, 8, 2, appearance.hairColor);
    px(ctx, ox, oy, scale, 3, 3, 2, 3, appearance.hairColor);
    px(ctx, ox, oy, scale, 11, 3, 2, 3, appearance.hairColor);
  }

  // Eyes
  if (blink) {
    px(ctx, ox, oy, scale, 6, 5, 1, 1, outline);
    px(ctx, ox, oy, scale, 9, 5, 1, 1, outline);
  } else {
    px(ctx, ox, oy, scale, 6, 5, 1, 2, outline);
    px(ctx, ox, oy, scale, 9, 5, 1, 2, outline);
  }

  // Accessories on head
  if (appearance.accessory === 'glasses') {
    px(ctx, ox, oy, scale, 5, 5, 3, 2, 'rgba(15, 23, 42, 0.45)');
    px(ctx, ox, oy, scale, 8, 5, 3, 2, 'rgba(15, 23, 42, 0.45)');
    px(ctx, ox, oy, scale, 5, 5, 6, 1, '#e2e8f0');
  } else if (appearance.accessory === 'headset') {
    px(ctx, ox, oy, scale, 4, 1, 8, 1, '#38bdf8');
    px(ctx, ox, oy, scale, 3, 4, 1, 3, '#38bdf8');
    px(ctx, ox, oy, scale, 12, 4, 1, 3, '#38bdf8');
  }

  // Torso outline + shirt
  px(ctx, ox, oy, scale, 4, 9, 8, 7, outline);
  px(ctx, ox, oy, scale, 5, 9, 6, 6, appearance.shirtColor);

  // Collar / tie
  px(ctx, ox, oy, scale, 7, 9, 2, 1, '#f8fafc');
  if (appearance.accessory === 'tie') {
    px(ctx, ox, oy, scale, 7, 10, 2, 4, '#0f172a');
  }

  // Arms
  if (isWaiting || isDone) {
    px(ctx, ox, oy, scale, 2, 6, 2, 5, appearance.shirtColor);
    px(ctx, ox, oy, scale, 2, 5, 2, 1, appearance.skinTone);
    px(ctx, ox, oy, scale, 12, isDone ? 6 : 9, 2, 5, appearance.shirtColor);
    px(ctx, ox, oy, scale, 12, isDone ? 5 : 14, 2, 1, appearance.skinTone);
  } else {
    px(ctx, ox, oy, scale, 2, 10 + typeArm, 2, 4, appearance.shirtColor);
    px(ctx, ox, oy, scale, 2, 14 + typeArm, 2, 1, appearance.skinTone);
    px(ctx, ox, oy, scale, 12, 10 - typeArm, 2, 4, appearance.shirtColor);
    px(ctx, ox, oy, scale, 12, 14 - typeArm, 2, 1, appearance.skinTone);
  }

  // Legs + shoes
  px(ctx, ox, oy, scale, 5, 15, 2, 5 + leftLegOffset, appearance.pantsColor);
  px(ctx, ox, oy, scale, 9, 15, 2, 5 + rightLegOffset, appearance.pantsColor);
  px(ctx, ox, oy, scale, 4, 19 + leftLegOffset, 3, 2, outline);
  px(ctx, ox, oy, scale, 9, 19 + rightLegOffset, 3, 2, outline);
}

export function renderPixelPersonPreview(appearance: PersonAppearance): string {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawPixelPerson(ctx, 32, 34, appearance, 'idle', 0, 2.5);
  return canvas.toDataURL('image/png');
}
