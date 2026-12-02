interface ClaudeStepPayload {
  systemPrompt?: string;
  prompt: string;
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

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error:
          'Falta ANTHROPIC_API_KEY en el servidor. Para usar tu cuenta local de Claude Code cambia el proyecto a "Puente Local (Claude Code CLI)".',
      },
      { status: 503 }
    );
  }

  let body: ClaudeStepPayload;
  try {
    body = (await request.json()) as ClaudeStepPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  if (!body.prompt?.trim()) {
    return Response.json({ error: 'Falta el prompt para Claude.' }, { status: 400 });
  }

  const model = process.env.CLAUDE_MODEL?.trim() || 'claude-sonnet-4-20250514';

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system:
          body.systemPrompt ||
          'Actúa como Ingeniero Senior experto. Responde en español, técnico y conciso.',
        messages: [{ role: 'user', content: body.prompt }],
      }),
    });

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return Response.json(
        { error: data.error?.message || `Error Anthropic HTTP ${res.status}` },
        { status: res.status }
      );
    }

    const text = (data.content ?? [])
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('\n')
      .trim();

    return Response.json({ ok: true, model, output: text });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo conectar con la API de Anthropic.',
      },
      { status: 502 }
    );
  }
}
