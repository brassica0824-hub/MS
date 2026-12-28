import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CalendarError } from './calendar.mjs';
import { demoQuestion, demoResult, demoTurn, userFacts } from './counsel.mjs';
import { generate as generateGemini, geminiMode } from './gemini.mjs';
import { createPublicEpisodeGenerator } from './free-show.mjs';
import { topics } from '../shared/catalog.mjs';
import { apiIntent, modelChart, showAction, showResult, startShow } from './show.mjs';
import { SessionError as ApiError, createSession, maximumTurns, sessionAnswers, sessionLifetime, validateAnswer, viewSession } from '../shared/session.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png',
  '.woff2': 'font/woff2', '.woff': 'font/woff'
};
const maximumSessions = 120;

function json(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function body(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new ApiError(403, '앱 화면에서 다시 시도해 주세요.');
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw new ApiError(415, '입력 형식을 확인해 주세요.');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 4096) {
      req.resume();
      throw new ApiError(413, '입력 내용이 너무 길어요.');
    }
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new ApiError(400, '입력 형식을 확인해 주세요.');
  }
}

function context(session, answers) {
  return {
    topic: topics[session.topic].label,
    chart: modelChart(session.chart),
    userAnswers: answers.map(answer => apiIntent(answer)).filter(Boolean),
    previousQuestions: session.turns.filter(turn => turn.response.mode === 'gemini').flatMap(turn => turn.response.question?.text || [])
  };
}

export function createApp() {
  const sessions = new Map();
  const starts = new Map();
  const publicEpisode = createPublicEpisodeGenerator();
  const generate = (kind, input) => geminiMode() === 'paid' ? generateGemini(kind, input) : null;
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [id, session] of sessions) {
      if (!session.busy && now - session.touched > sessionLifetime) {
        sessions.delete(id);
        starts.delete(session.requestId);
      }
    }
  }, 60000);
  cleanup.unref();

  const server = createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('content-security-policy', "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'");

    try {
      const path = req.url?.split('?')[0] || '/';
      if (req.method === 'GET' && path === '/api/config') {
        const aiMode = geminiMode();
        return json(res, 200, { aiAvailable: Boolean(aiMode), aiMode, maximumTurns });
      }

      if (req.method === 'POST' && path === '/api/sessions') {
        const input = await body(req);
        const { requestId } = input;
        const keyed = input.format === 'show' && typeof requestId === 'string' && /^[a-zA-Z0-9-]{12,80}$/.test(requestId);
        if (keyed && starts.has(requestId)) {
          const { session, ready } = starts.get(requestId);
          await ready;
          return json(res, 200, viewSession(session));
        }
        if (sessions.size >= maximumSessions) throw new ApiError(503, '잠시 후 다시 상담을 시작해 주세요.');
        const aiMode = geminiMode();
        const session = createSession(input, aiMode === 'paid');
        session.publicGemini = aiMode === 'free' && !session.synthetic && input.aiConsent === true;
        sessions.set(session.id, session);
        if (input.format === 'show') {
          const ready = startShow(session, input, generate, publicEpisode);
          if (keyed) {
            session.requestId = requestId;
            starts.set(requestId, { session, ready });
          }
          await ready;
        }
        return json(res, 201, viewSession(session));
      }

      const route = /^\/api\/sessions\/([0-9a-f-]{36})(?:\/(answers|finish|show))?$/.exec(path);
      if (route) {
        const [, id, action] = route;
        const session = sessions.get(id);
        if (!session || Date.now() - session.touched > sessionLifetime) throw new ApiError(404, '상담이 만료됐어요. 새 상담을 시작해 주세요.');
        if (req.method === 'GET' && !action) {
          session.touched = Date.now();
          return json(res, 200, viewSession(session));
        }
        if (req.method === 'DELETE' && !action && req.headers['sec-fetch-site'] !== 'cross-site') {
          starts.delete(session.requestId);
          sessions.delete(id);
          return json(res, 200, { deleted: true });
        }
        if (req.method !== 'POST' || !action) throw new ApiError(405, '사용할 수 없는 요청이에요.');
        const input = await body(req);
        if (action === 'show') {
          await showAction(session, input, generate, publicEpisode);
          return json(res, 200, viewSession(session));
        }
        if (session.show) {
          if (action !== 'finish' || session.busy) throw new ApiError(409, '현재 챕터 화면에서 다시 시도해 주세요.');
          session.touched = Date.now();
          session.result ||= showResult(session);
          return json(res, 200, viewSession(session));
        }
        if (action === 'finish' && session.result) return json(res, 200, viewSession(session));
        if (action === 'answers' && session.turns.some(turn => turn.id === input.id)) return json(res, 200, viewSession(session));
        if (session.busy) throw new ApiError(409, '앞선 답변을 준비 중이에요. 잠시 후 다시 시도해 주세요.');
        const asking = action === 'answers' && input.kind === 'question';
        if (session.result && !asking) throw new ApiError(409, '이미 마친 상담이에요.');

        session.touched = Date.now();
        const topic = topics[session.topic];
        const answers = sessionAnswers(session);
        session.busy = true;
        try {
          if (asking) {
            const answer = validateAnswer(input, session.turns.length);
            const previousExchange = session.turns.filter(turn => turn.kind === 'question').at(-1);
            const intent = apiIntent(answer);
            const ai = session.demo || !intent ? null : await generate('reply', {
              ...context(session, answers), userQuestion: intent, lead: session.opening.question.speaker,
              ...(previousExchange?.response.mode === 'gemini' && {
                previousExchange: { question: apiIntent(previousExchange.answer), replies: previousExchange.response.replies }
              })
            });
            const response = ai || demoQuestion(session, answer);
            session.turns.push({ id: input.id, answer, response, kind: 'question' });
          } else if (action === 'answers') {
            const answer = validateAnswer(input, session.turns.length);
            const next = [...answers, answer];
            const ai = !session.demo && session.turns.length + 1 < maximumTurns
              ? await generate('turn', context(session, next)) : null;
            const reply = ai ? { ...ai, summary: userFacts(next) } : demoTurn(topic, next);
            session.turns.push({ id: input.id, answer, response: reply });
          } else {
            const ai = !session.demo ? await generate('result', context(session, answers)) : null;
            session.result = ai ? { ...ai, concern: userFacts(answers) } : demoResult(topic, answers, session.chart, session.partner, session.reference);
          }
        } finally {
          session.busy = false;
        }
        return json(res, 200, viewSession(session));
      }

      if (path.startsWith('/api/')) throw new ApiError(404, '요청한 기능을 찾을 수 없어요.');
      if (!['GET', 'HEAD'].includes(req.method)) throw new ApiError(405, '사용할 수 없는 요청이에요.');
      const file = resolve(root, '.' + (path === '/' ? '/index.html' : decodeURIComponent(path)));
      const location = relative(root, file);
      if (location.startsWith('..') || !mime[extname(file)]) throw new ApiError(404, '파일을 찾을 수 없어요.');
      const data = await readFile(file);
      res.writeHead(200, {
        'content-type': mime[extname(file)],
        'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        'content-length': data.length
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (err) {
      if (err instanceof CalendarError) return json(res, 422, { field: err.field, code: err.code, message: err.message });
      if (err instanceof ApiError) return json(res, err.status, { message: err.message });
      if (err.code === 'ENOENT' || err instanceof URIError) return json(res, 404, { message: '요청한 화면을 찾을 수 없어요.' });
      if (!res.destroyed) return json(res, 500, { message: '잠시 후 다시 시도해 주세요.' });
    }
  });
  server.on('close', () => clearInterval(cleanup));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3010);
  createApp().listen(port, host, () => console.log(`Local MVP available on http://${host}:${port}`));
}
