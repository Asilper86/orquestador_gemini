import { GoogleGenAI } from '@google/genai';

interface GenerateSpritePayload {
  name: string;
  category?: string;
  roleLabel?: string;
}

function buildSpritePrompt(payload: GenerateSpritePayload): string {
  const roleHint = payload.roleLabel ? `working as ${payload.roleLabel}` : 'ready in a 2D office';
  const categoryHint = payload.category ? `(${payload.category})` : '';

  return [
    `Create a crisp 16-bit retro SNES pixel art chibi RPG game sprite inspired by ${payload.name} ${categoryHint}, ${roleHint}.`,
    'Full-body character, front-facing top-down RPG perspective, recognizable iconic outfit and hairstyle, crisp dark pixel art outlines.',
    'Centered with generous margin on a completely flat, solid, uniform pure magenta (#FF00FF) background.',
    'Strictly NO floor shadow, NO text, NO UI elements, NO gradients in the background.',
  ].join(' ');
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error:
          'Falta GEMINI_API_KEY en el servidor para generar sprites pixel-art reales.',
      },
      { status: 503 }
    );
  }

  let body: GenerateSpritePayload;
  try {
    body = (await request.json()) as GenerateSpritePayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const cleanName = body.name?.trim();
  if (!cleanName) {
    return Response.json({ error: 'Indica el nombre del personaje.' }, { status: 400 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildSpritePrompt({ ...body, name: cleanName });

  const multimodalModels = [
    process.env.GEMINI_IMAGE_MODEL?.trim(),
    'gemini-3.1-flash-image-preview',
    'gemini-2.5-flash-image',
  ].filter((m, idx, arr): m is string => Boolean(m) && arr.indexOf(m) === idx);

  let lastError = 'No se pudo generar el sprite con la API de Gemini.';

  for (const model of multimodalModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseModalities: ['IMAGE'],
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          return Response.json({
            ok: true,
            modelUsed: model,
            imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
          });
        }
      }
    } catch (err) {
      if (err instanceof Error) lastError = err.message;
    }
  }

  for (const imagenModel of ['imagen-4.0-generate-001', 'imagen-3.0-generate-002']) {
    try {
      const imagenRes = await ai.models.generateImages({
        model: imagenModel,
        prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/png',
          aspectRatio: '1:1',
        },
      });

      const imageBytes = imagenRes.generatedImages?.[0]?.image?.imageBytes;
      if (imageBytes) {
        return Response.json({
          ok: true,
          modelUsed: imagenModel,
          imageDataUrl: `data:image/png;base64,${imageBytes}`,
        });
      }
    } catch (err) {
      if (err instanceof Error) lastError = err.message;
    }
  }

  return Response.json({ error: lastError }, { status: 502 });
}
