import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv, ROOT_DIR } from './config/env.js';
import { loadKnowledgeBase, syncAll } from './collector/index.js';
import { SUPPORTED_LANGUAGES } from './nlp/language.js';
import { generateChatResponse } from './nlp/chatbot.js';

loadEnv();

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('Request body too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function serveStatic(reqPath, res) {
  const safeRelative = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, safeRelative);

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(resolved).pipe(res);
}

/**
 * Creates the HTTP server instance (exported for testing).
 */
export function createAppServer({ env = process.env } = {}) {
  let kbCache = loadKnowledgeBase();
  let syncInProgress = null;

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          lastSyncedAt: kbCache.lastSyncedAt,
          capabilities: {
            geminiAi: Boolean(env.GEMINI_API_KEY),
            openAi: Boolean(env.OPENAI_API_KEY),
            youtubeApiV3: Boolean(env.YOUTUBE_API_KEY),
            xApiV2: Boolean(env.X_BEARER_TOKEN),
            metaGraphApi: Boolean(env.META_ACCESS_TOKEN)
          }
        });
      }

      if (req.method === 'GET' && url.pathname === '/api/languages') {
        return sendJson(res, 200, { languages: SUPPORTED_LANGUAGES });
      }

      if (req.method === 'GET' && url.pathname === '/api/kb') {
        return sendJson(res, 200, kbCache);
      }

      if (req.method === 'POST' && url.pathname === '/api/sync') {
        if (!syncInProgress) {
          syncInProgress = syncAll()
            .then((freshKb) => {
              kbCache = freshKb;
              return freshKb;
            })
            .finally(() => {
              syncInProgress = null;
            });
        }
        const updated = await syncInProgress;
        return sendJson(res, 200, { ok: true, kb: updated });
      }

      if (req.method === 'POST' && url.pathname === '/api/chat') {
        const body = await readJsonBody(req);
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (!message) {
          return sendJson(res, 400, { error: 'Message is required.' });
        }

        const response = await generateChatResponse({
          kb: kbCache,
          message,
          preferredLanguage: typeof body.language === 'string' ? body.language : 'auto',
          history: Array.isArray(body.history) ? body.history : [],
          env
        });

        return sendJson(res, 200, response);
      }

      if (req.method === 'GET') {
        return serveStatic(url.pathname, res);
      }

      sendJson(res, 404, { error: 'Route not found' });
    } catch (err) {
      console.error('Server error:', err);
      sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
  });
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const port = Number(process.env.PORT || 3000);
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`MrBeast OmniChat running at http://localhost:${port}`);
  });
}
