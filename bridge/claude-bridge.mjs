import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.CLAUDE_BRIDGE_PORT || 8787);
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  setCors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function runClaudeCli(prompt, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(CLAUDE_BIN, ['-p', '--output-format', 'text'], {
      cwd: cwd || process.cwd(),
      shell: process.platform === 'win32',
      env: process.env,
    });

    let stdout = '';
    let stderr = '';

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Claude Code CLI excedió el tiempo máximo (180s).'));
    }, 180000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && stdout.trim()) {
        resolve(stdout.trim());
      } else {
        reject(
          new Error(
            stderr.trim() ||
              stdout.trim() ||
              `Claude Code CLI finalizó con código ${code}.`
          )
        );
      }
    });

    child.stdin.write(prompt);
    child.stdin.end();
  });
}

function checkClaudeVersion() {
  return new Promise((resolve) => {
    const child = spawn(CLAUDE_BIN, ['--version'], {
      shell: process.platform === 'win32',
    });
    let out = '';
    child.stdout.on('data', (c) => {
      out += c.toString('utf8');
    });
    child.on('error', () => resolve({ available: false, version: '' }));
    child.on('close', (code) => {
      resolve({ available: code === 0, version: out.trim() });
    });
  });
}

function extractTextContent(content) {
  if (typeof content === 'string') return content.trim();
  if (!Array.isArray(content)) return '';
  for (const part of content) {
    if (part && part.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
      return part.text.trim();
    }
  }
  return '';
}

async function listLocalClaudeSessions() {
  const projectsDir = path.join(os.homedir(), '.claude', 'projects');
  const sessions = [];

  try {
    const folders = await fs.readdir(projectsDir, { withFileTypes: true });
    for (const folder of folders) {
      if (!folder.isDirectory()) continue;
      const folderPath = path.join(projectsDir, folder.name);
      const files = await fs.readdir(folderPath, { withFileTypes: true });

      for (const file of files) {
        if (!file.isFile() || !file.name.endsWith('.jsonl')) continue;
        const fullPath = path.join(folderPath, file.name);
        const stat = await fs.stat(fullPath);
        const raw = await fs.readFile(fullPath, 'utf8');
        const lines = raw.split('\n').filter(Boolean);

        let firstPrompt = '';
        let cwd = '';
        for (const line of lines.slice(0, 40)) {
          try {
            const entry = JSON.parse(line);
            if (!cwd && typeof entry.cwd === 'string') {
              cwd = entry.cwd;
            }
            if (!firstPrompt && entry.type === 'user' && entry.message) {
              const text = extractTextContent(entry.message.content);
              if (text && !text.startsWith('<')) {
                firstPrompt = text.slice(0, 180);
              }
            }
          } catch {
            // Skip malformed JSONL line
          }
        }

        if (firstPrompt) {
          sessions.push({
            id: file.name.replace('.jsonl', ''),
            projectFolder: cwd ? path.basename(cwd) : folder.name,
            cwd,
            preview: firstPrompt,
            updatedAt: stat.mtime.toISOString(),
          });
        }
      }
    }
  } catch {
    return [];
  }

  return sessions
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 25);
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const pathname = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && pathname === '/health') {
    const cli = await checkClaudeVersion();
    sendJson(res, 200, {
      ok: true,
      claudeAvailable: cli.available,
      claudeVersion: cli.version,
      port: PORT,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/sessions') {
    const sessions = await listLocalClaudeSessions();
    sendJson(res, 200, { ok: true, sessions });
    return;
  }

  if (req.method === 'POST' && pathname === '/run') {
    try {
      const body = await readJsonBody(req);
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt) {
        sendJson(res, 400, { error: 'Falta el campo prompt.' });
        return;
      }
      const output = await runClaudeCli(prompt, body.cwd);
      sendJson(res, 200, { ok: true, output });
    } catch (err) {
      sendJson(res, 502, {
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo ejecutar Claude Code CLI.',
      });
    }
    return;
  }

  sendJson(res, 404, { error: 'Ruta no encontrada en el Puente Local de Claude.' });
});

server.listen(PORT, '127.0.0.1', async () => {
  const cli = await checkClaudeVersion();
  console.log(
    `[Claude Bridge] Escuchando en http://127.0.0.1:${PORT} | Claude CLI: ${
      cli.available ? cli.version : 'NO DETECTADO'
    }`
  );
});
