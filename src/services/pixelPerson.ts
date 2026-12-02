import { AgentProvider, AgentRuntimeStatus, PersonAppearance } from '../types/domain';
import { CELEBRITY_ROSTER } from './celebrityRoster';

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
  _provider: AgentProvider
): PersonAppearance {
  const h = hashString(seed);
  const template = CELEBRITY_ROSTER[h % CELEBRITY_ROSTER.length];
  return { ...template.appearance };
}

function shadeHex(hex: string, factor: number): string {
  if (!hex.startsWith('#') || hex.length !== 7) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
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
  scale = 2.4
) {
  const s = scale * 0.86;
  const ox = centerX - 12 * s;
  const oy = centerY - 14 * s;

  const isWalking = status === 'walking';
  const isWorking = status === 'working';
  const isWaiting = status === 'waiting_handoff';
  const isDone = status === 'done';

  const walkFrame = isWalking ? Math.floor(timeSec * 8) % 4 : 0;
  const leftLeg = walkFrame === 1 ? -1 : walkFrame === 3 ? 1 : 0;
  const rightLeg = walkFrame === 3 ? -1 : walkFrame === 1 ? 1 : 0;
  const typeArm = isWorking ? (Math.floor(timeSec * 10) % 2 === 0 ? -1 : 0) : 0;
  const blink =
    !isWalking && Math.floor(timeSec * 2) % 9 === 0 && (timeSec * 2) % 1 < 0.16;

  const outline = '#0c0f1a';
  const skinDark = shadeHex(appearance.skinTone, 0.84);
  const skinLight = shadeHex(appearance.skinTone, 1.09);
  const hairLight = shadeHex(appearance.hairColor, 1.32);
  const shirtDark = shadeHex(appearance.shirtColor, 0.78);
  const shirtLight = shadeHex(appearance.shirtColor, 1.18);
  const pantsDark = shadeHex(appearance.pantsColor, 0.75);
  const isHelmeted = appearance.headgear === 'helmet';

  // Cape behind body (Darth Vader / wizard)
  if (appearance.coatColor && (appearance.headgear === 'helmet' || appearance.headgear === 'wizard_hat')) {
    px(ctx, ox, oy, s, 4, 14, 16, 11, outline);
    px(ctx, ox, oy, s, 5, 14, 14, 10, shadeHex(appearance.coatColor, 0.72));
  }

  // Head silhouette (large expressive 16-bit chibi head)
  px(ctx, ox, oy, s, 6, 2, 12, 11, outline);
  px(ctx, ox, oy, s, 5, 4, 14, 7, outline);

  const headFill = isHelmeted
    ? appearance.headgearColor ?? '#18181b'
    : appearance.skinTone;
  px(ctx, ox, oy, s, 7, 3, 10, 9, headFill);
  px(ctx, ox, oy, s, 6, 5, 12, 5, headFill);

  if (!isHelmeted) {
    // Cheek / brow shading + forehead highlight
    px(ctx, ox, oy, s, 7, 11, 10, 1, skinDark);
    px(ctx, ox, oy, s, 8, 4, 3, 1, skinLight);
    // Ears
    px(ctx, ox, oy, s, 5, 7, 1, 2, skinDark);
    px(ctx, ox, oy, s, 18, 7, 1, 2, skinDark);
  }

  // Hair styles with 2-tone pixel highlights
  if (!isHelmeted && appearance.hairStyle !== 'bald') {
    if (appearance.hairStyle === 'short') {
      px(ctx, ox, oy, s, 6, 1, 12, 4, outline);
      px(ctx, ox, oy, s, 7, 2, 10, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 6, 4, 2, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 16, 4, 2, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 9, 2, 5, 1, hairLight);
    } else if (appearance.hairStyle === 'spiky') {
      px(ctx, ox, oy, s, 6, 1, 12, 4, outline);
      px(ctx, ox, oy, s, 7, 0, 2, 2, appearance.hairColor);
      px(ctx, ox, oy, s, 11, -1, 2, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 15, 0, 2, 2, appearance.hairColor);
      px(ctx, ox, oy, s, 7, 2, 10, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 9, 2, 4, 1, hairLight);
    } else if (appearance.hairStyle === 'bob') {
      px(ctx, ox, oy, s, 5, 1, 14, 4, outline);
      px(ctx, ox, oy, s, 6, 2, 12, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 5, 4, 2, 8, appearance.hairColor);
      px(ctx, ox, oy, s, 17, 4, 2, 8, appearance.hairColor);
      px(ctx, ox, oy, s, 8, 2, 6, 1, hairLight);
    } else if (appearance.hairStyle === 'long') {
      px(ctx, ox, oy, s, 5, 1, 14, 4, outline);
      px(ctx, ox, oy, s, 6, 2, 12, 3, appearance.hairColor);
      px(ctx, ox, oy, s, 4, 4, 3, 12, appearance.hairColor);
      px(ctx, ox, oy, s, 17, 4, 3, 12, appearance.hairColor);
      px(ctx, ox, oy, s, 8, 2, 6, 1, hairLight);
    } else {
      px(ctx, ox, oy, s, 5, 0, 14, 5, outline);
      px(ctx, ox, oy, s, 6, 1, 12, 4, appearance.hairColor);
      px(ctx, ox, oy, s, 5, 3, 2, 4, appearance.hairColor);
      px(ctx, ox, oy, s, 17, 3, 2, 4, appearance.hairColor);
      px(ctx, ox, oy, s, 8, 1, 3, 1, hairLight);
      px(ctx, ox, oy, s, 13, 2, 2, 1, hairLight);
    }
  } else if (!isHelmeted && appearance.hairStyle === 'bald') {
    px(ctx, ox, oy, s, 9, 4, 3, 1, skinLight);
  }

  // Headgear
  if (appearance.headgear === 'cap') {
    const c = appearance.headgearColor ?? '#1e3a8a';
    px(ctx, ox, oy, s, 5, 1, 14, 4, outline);
    px(ctx, ox, oy, s, 6, 2, 12, 2, c);
    px(ctx, ox, oy, s, 6, 3, 15, 1, shadeHex(c, 0.8));
    px(ctx, ox, oy, s, 8, 2, 4, 1, shadeHex(c, 1.25));
  } else if (appearance.headgear === 'beanie') {
    const c = appearance.headgearColor ?? '#18181b';
    px(ctx, ox, oy, s, 6, 0, 12, 4, outline);
    px(ctx, ox, oy, s, 7, 1, 10, 3, c);
    px(ctx, ox, oy, s, 7, 3, 10, 1, shadeHex(c, 1.3));
  } else if (appearance.headgear === 'bandana') {
    const c = appearance.headgearColor ?? '#b91c1c';
    px(ctx, ox, oy, s, 6, 3, 12, 2, c);
    px(ctx, ox, oy, s, 18, 4, 2, 3, shadeHex(c, 0.85));
  } else if (appearance.headgear === 'wizard_hat') {
    const c = appearance.headgearColor ?? '#475569';
    px(ctx, ox, oy, s, 3, 3, 18, 2, outline);
    px(ctx, ox, oy, s, 4, 3, 16, 1, c);
    px(ctx, ox, oy, s, 7, 0, 10, 3, c);
    px(ctx, ox, oy, s, 9, -3, 6, 3, c);
    px(ctx, ox, oy, s, 11, -5, 3, 2, shadeHex(c, 1.2));
  } else if (isHelmeted) {
    const c = appearance.headgearColor ?? '#dc2626';
    px(ctx, ox, oy, s, 5, 1, 14, 11, outline);
    px(ctx, ox, oy, s, 6, 2, 12, 9, c);
    px(ctx, ox, oy, s, 8, 2, 5, 2, shadeHex(c, 1.35));
    px(ctx, ox, oy, s, 7, 6, 10, 3, '#0f172a');
    px(ctx, ox, oy, s, 8, 7, 8, 1, '#38bdf8');
  }

  // Expressive 16-bit SNES eyes with white catchlight + smile + facial hair
  if (!isHelmeted) {
    if (blink) {
      px(ctx, ox, oy, s, 8, 8, 2, 1, outline);
      px(ctx, ox, oy, s, 14, 8, 2, 1, outline);
    } else {
      px(ctx, ox, oy, s, 8, 7, 2, 3, outline);
      px(ctx, ox, oy, s, 14, 7, 2, 3, outline);
      px(ctx, ox, oy, s, 8, 7, 1, 1, '#ffffff');
      px(ctx, ox, oy, s, 14, 7, 1, 1, '#ffffff');
    }

    if (appearance.facialHair === 'beard') {
      const bc =
        appearance.hairStyle === 'bald' && appearance.skinTone === '#facc15'
          ? '#c29b59'
          : appearance.hairColor;
      px(ctx, ox, oy, s, 7, 10, 10, 3, bc);
      px(ctx, ox, oy, s, 9, 12, 6, 1, shadeHex(bc, 0.8));
    } else if (appearance.facialHair === 'goatee') {
      px(ctx, ox, oy, s, 10, 10, 4, 3, appearance.hairColor);
    } else if (appearance.facialHair === 'mustache') {
      px(ctx, ox, oy, s, 9, 10, 6, 1, appearance.hairColor);
    } else {
      px(ctx, ox, oy, s, 10, 10, 4, 1, skinDark);
    }
  }

  // Eyewear & headset
  if (appearance.accessory === 'glasses') {
    px(ctx, ox, oy, s, 7, 7, 4, 3, 'rgba(56, 189, 248, 0.25)');
    px(ctx, ox, oy, s, 13, 7, 4, 3, 'rgba(56, 189, 248, 0.25)');
    px(ctx, ox, oy, s, 7, 7, 10, 1, '#e2e8f0');
  } else if (appearance.accessory === 'sunglasses') {
    px(ctx, ox, oy, s, 7, 7, 10, 3, '#090d16');
    px(ctx, ox, oy, s, 8, 7, 2, 1, '#38bdf8');
    px(ctx, ox, oy, s, 14, 7, 2, 1, '#38bdf8');
  } else if (appearance.accessory === 'headset') {
    px(ctx, ox, oy, s, 6, 2, 12, 1, '#38bdf8');
    px(ctx, ox, oy, s, 5, 6, 1, 4, '#38bdf8');
    px(ctx, ox, oy, s, 18, 6, 1, 4, '#38bdf8');
  }

  // Torso (shaded outfit)
  px(ctx, ox, oy, s, 6, 13, 12, 9, outline);
  px(ctx, ox, oy, s, 7, 14, 10, 7, appearance.shirtColor);
  px(ctx, ox, oy, s, 7, 14, 10, 1, shirtLight);
  px(ctx, ox, oy, s, 7, 20, 10, 1, shirtDark);

  if (appearance.jerseyStripeColor) {
    px(ctx, ox, oy, s, 9, 14, 2, 7, appearance.jerseyStripeColor);
    px(ctx, ox, oy, s, 13, 14, 2, 7, appearance.jerseyStripeColor);
  }

  if (appearance.coatColor) {
    px(ctx, ox, oy, s, 6, 14, 3, 8, appearance.coatColor);
    px(ctx, ox, oy, s, 15, 14, 3, 8, appearance.coatColor);
  }

  if (appearance.prop === 'arc_reactor') {
    px(ctx, ox, oy, s, 11, 16, 2, 2, '#22d3ee');
    px(ctx, ox, oy, s, 11, 16, 1, 1, '#ffffff');
  }

  if (isHelmeted && appearance.shirtColor === '#18181b') {
    px(ctx, ox, oy, s, 10, 16, 4, 3, '#334155');
    px(ctx, ox, oy, s, 10, 16, 1, 1, '#ef4444');
    px(ctx, ox, oy, s, 13, 16, 1, 1, '#38bdf8');
  }

  // Collar / tie / scarf
  if (appearance.accessory === 'scarf') {
    px(ctx, ox, oy, s, 7, 13, 10, 2, '#0ea5e9');
    px(ctx, ox, oy, s, 14, 15, 2, 4, '#0284c7');
  } else if (appearance.accessory === 'tie') {
    px(ctx, ox, oy, s, 10, 13, 4, 2, '#f8fafc');
    px(ctx, ox, oy, s, 11, 15, 2, 5, '#dc2626');
  } else {
    px(ctx, ox, oy, s, 10, 13, 4, 1, '#f8fafc');
  }

  // Arms
  const sleeve = appearance.coatColor ?? appearance.shirtColor;
  if (isWaiting || isDone) {
    px(ctx, ox, oy, s, 3, 9, 3, 7, outline);
    px(ctx, ox, oy, s, 4, 10, 2, 5, sleeve);
    px(ctx, ox, oy, s, 4, 9, 2, 1, appearance.skinTone);
    px(ctx, ox, oy, s, 18, isDone ? 9 : 14, 3, 7, outline);
    px(ctx, ox, oy, s, 18, isDone ? 10 : 15, 2, 5, sleeve);
    px(ctx, ox, oy, s, 18, isDone ? 9 : 20, 2, 1, appearance.skinTone);
  } else {
    px(ctx, ox, oy, s, 3, 14 + typeArm, 3, 7, outline);
    px(ctx, ox, oy, s, 4, 15 + typeArm, 2, 4, sleeve);
    px(ctx, ox, oy, s, 4, 19 + typeArm, 2, 2, appearance.skinTone);

    px(ctx, ox, oy, s, 18, 14 - typeArm, 3, 7, outline);
    px(ctx, ox, oy, s, 18, 15 - typeArm, 2, 4, sleeve);
    px(ctx, ox, oy, s, 18, 19 - typeArm, 2, 2, appearance.skinTone);
  }

  // Legs + shoes
  px(ctx, ox, oy, s, 7, 21, 4, 6 + leftLeg, outline);
  px(ctx, ox, oy, s, 8, 21, 2, 5 + leftLeg, appearance.pantsColor);
  px(ctx, ox, oy, s, 7, 25 + leftLeg, 4, 2, pantsDark);

  px(ctx, ox, oy, s, 13, 21, 4, 6 + rightLeg, outline);
  px(ctx, ox, oy, s, 14, 21, 2, 5 + rightLeg, appearance.pantsColor);
  px(ctx, ox, oy, s, 13, 25 + rightLeg, 4, 2, pantsDark);

  // Iconic handheld pixel props
  if (appearance.prop === 'ball') {
    px(ctx, ox, oy, s, 19, 22, 4, 4, outline);
    px(ctx, ox, oy, s, 20, 23, 2, 2, '#f8fafc');
    px(ctx, ox, oy, s, 21, 23, 1, 1, '#0f172a');
  } else if (appearance.prop === 'helmet') {
    const hc = appearance.headgearColor ?? '#047857';
    px(ctx, ox, oy, s, 18, 17, 5, 5, outline);
    px(ctx, ox, oy, s, 19, 18, 3, 3, hc);
    px(ctx, ox, oy, s, 19, 19, 3, 1, '#38bdf8');
  } else if (appearance.prop === 'lightsaber') {
    px(ctx, ox, oy, s, 20, 8, 2, 11, '#ef4444');
    px(ctx, ox, oy, s, 20, 8, 1, 11, '#fecaca');
    px(ctx, ox, oy, s, 20, 19, 2, 3, '#94a3b8');
  } else if (appearance.prop === 'portal_gun') {
    px(ctx, ox, oy, s, 19, 16, 4, 3, '#e2e8f0');
    px(ctx, ox, oy, s, 21, 15, 2, 2, '#22c55e');
  } else if (appearance.prop === 'mic') {
    px(ctx, ox, oy, s, 20, 11, 2, 15, '#94a3b8');
    px(ctx, ox, oy, s, 19, 10, 4, 2, '#e2e8f0');
  } else if (appearance.prop === 'staff') {
    px(ctx, ox, oy, s, 20, 6, 2, 21, '#78350f');
    px(ctx, ox, oy, s, 19, 5, 4, 2, '#38bdf8');
  } else if (appearance.prop === 'magnifier') {
    px(ctx, ox, oy, s, 19, 14, 4, 4, '#cbd5e1');
    px(ctx, ox, oy, s, 20, 15, 2, 2, '#38bdf8');
    px(ctx, ox, oy, s, 20, 18, 1, 3, '#78350f');
  } else if (appearance.prop === 'racket') {
    px(ctx, ox, oy, s, 19, 12, 4, 5, '#f59e0b');
    px(ctx, ox, oy, s, 20, 13, 2, 3, '#e2e8f0');
    px(ctx, ox, oy, s, 20, 17, 2, 4, '#1e293b');
  }
}

export function renderPixelPersonPreview(appearance: PersonAppearance): string {
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawPixelPerson(ctx, 36, 38, appearance, 'idle', 0, 2.5);
  return canvas.toDataURL('image/png');
}
