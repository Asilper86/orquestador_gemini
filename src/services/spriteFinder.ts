const checkedLocalCache = new Map<string, string | null>();
const SPRITE_CACHE_KEY = 'orquestador_generated_sprites_v1';

export const LOCAL_SPRITE_BY_NAME: Record<string, string> = {
  'rayo mcqueen': '/sprites/rayo-mcqueen.png',
  squirtle: '/sprites/squirtle.png',
  'walter white': '/sprites/walter-white.png',
  'willy wonka': '/sprites/willy-wonka.png',
  'edna moda': '/sprites/edna-moda.png',
};

function toSlug(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll('\u0301', '')
    .replaceAll('\u0303', '')
    .toLowerCase()
    .trim()
    .split(' ')
    .filter(Boolean)
    .join('-');
}

function readGeneratedCache(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(SPRITE_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

function writeGeneratedCache(key: string, dataUrl: string): void {
  try {
    const current = readGeneratedCache();
    const keys = Object.keys(current);
    if (keys.length >= 16) {
      delete current[keys[0]];
    }
    current[key] = dataUrl;
    window.localStorage.setItem(SPRITE_CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

function isMagentaPixel(r: number, g: number, b: number): boolean {
  return r > 155 && b > 155 && g < 120 && r - g > 45 && b - g > 45;
}

async function stripMagentaToTransparentSprite(
  rawDataUrl: string,
  targetSize = 128
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) {
        resolve(rawDataUrl);
        return;
      }

      const work = document.createElement('canvas');
      work.width = w;
      work.height = h;
      const ctx = work.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const visited = new Uint8Array(w * h);
      const queue: number[] = [];

      const enqueueIfMagenta = (x: number, y: number) => {
        const idx = y * w + x;
        if (visited[idx]) return;
        const p = idx * 4;
        if (isMagentaPixel(data[p], data[p + 1], data[p + 2])) {
          visited[idx] = 1;
          queue.push(idx);
        }
      };

      for (let x = 0; x < w; x += 1) {
        enqueueIfMagenta(x, 0);
        enqueueIfMagenta(x, h - 1);
      }
      for (let y = 0; y < h; y += 1) {
        enqueueIfMagenta(0, y);
        enqueueIfMagenta(w - 1, y);
      }

      let head = 0;
      while (head < queue.length) {
        const idx = queue[head];
        head += 1;
        data[idx * 4 + 3] = 0;
        const cx = idx % w;
        const cy = (idx - cx) / w;
        if (cx + 1 < w) enqueueIfMagenta(cx + 1, cy);
        if (cx - 1 >= 0) enqueueIfMagenta(cx - 1, cy);
        if (cy + 1 < h) enqueueIfMagenta(cx, cy + 1);
        if (cy - 1 >= 0) enqueueIfMagenta(cx, cy - 1);
      }

      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const p = (y * w + x) * 4;
          if (data[p + 3] > 0) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      if (maxX <= minX || maxY <= minY) {
        resolve(work.toDataURL('image/png'));
        return;
      }

      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      const side = Math.max(cropW, cropH);
      const pad = Math.max(4, Math.round(side * 0.08));
      const box = side + pad * 2;

      const out = document.createElement('canvas');
      out.width = targetSize;
      out.height = targetSize;
      const outCtx = out.getContext('2d');
      if (!outCtx) {
        resolve(work.toDataURL('image/png'));
        return;
      }

      outCtx.imageSmoothingEnabled = false;
      const scale = targetSize / box;
      const dx = Math.round(((box - cropW) / 2) * scale);
      const dy = Math.round(((box - cropH) / 2) * scale);
      const dw = Math.round(cropW * scale);
      const dh = Math.round(cropH * scale);
      outCtx.drawImage(work, minX, minY, cropW, cropH, dx, dy, dw, dh);
      resolve(out.toDataURL('image/png'));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function getLocalSpriteForName(name: string): string | null {
  const key = name.trim().toLowerCase();
  return LOCAL_SPRITE_BY_NAME[key] ?? null;
}

export async function findLocalSpriteFile(name: string): Promise<string | null> {
  const clean = name.trim();
  if (!clean) return null;
  const key = clean.toLowerCase();

  const known = LOCAL_SPRITE_BY_NAME[key];
  if (known) return known;

  const cached = readGeneratedCache()[key];
  if (cached) return cached;

  if (checkedLocalCache.has(key)) {
    return checkedLocalCache.get(key) ?? null;
  }

  const candidate = `/sprites/${toSlug(clean)}.png`;
  try {
    const res = await fetch(candidate, { method: 'HEAD' });
    const contentType = res.headers.get('content-type') ?? '';
    const valid = res.ok && contentType.startsWith('image/');
    const result = valid ? candidate : null;
    checkedLocalCache.set(key, result);
    return result;
  } catch {
    checkedLocalCache.set(key, null);
    return null;
  }
}

export async function generateRealSpriteWithGemini(options: {
  name: string;
  category?: string;
  roleLabel?: string;
}): Promise<{ ok: boolean; spriteUrl?: string; error?: string }> {
  const clean = options.name.trim();
  if (!clean) return { ok: false, error: 'Nombre vacío.' };
  const key = clean.toLowerCase();

  const existing = await findLocalSpriteFile(clean);
  if (existing) {
    return { ok: true, spriteUrl: existing };
  }

  try {
    const res = await fetch('/api/generate-sprite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: clean,
        category: options.category,
        roleLabel: options.roleLabel,
      }),
    });

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error:
          'Comprueba que GEMINI_API_KEY esté en .env y reinicia "npm run dev" para generar sprites reales.',
      };
    }

    const payload = (await res.json()) as {
      ok?: boolean;
      imageDataUrl?: string;
      error?: string;
    };

    if (!res.ok || !payload.imageDataUrl) {
      return {
        ok: false,
        error: payload.error || `Error HTTP ${res.status} al generar sprite.`,
      };
    }

    const transparentPng = await stripMagentaToTransparentSprite(
      payload.imageDataUrl
    );
    writeGeneratedCache(key, transparentPng);
    return { ok: true, spriteUrl: transparentPng };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con /api/generate-sprite.',
    };
  }
}
