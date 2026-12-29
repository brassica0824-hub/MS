import { topics } from '../shared/catalog.mjs';
import { createSession, maximumTurns, sessionAnswers, SessionError, sessionLifetime, validateAnswer, viewSession } from '../shared/session.mjs';
import { demoQuestion, demoResult, demoTurn } from '../server/counsel.mjs';
import { showAction, showResult, startShow } from '../server/show.mjs';
import { showTopics } from '../server/show-content.mjs';
import { buildReading } from '../server/show-reading.mjs';

let session;
const liveKey = 'heaven-underworld.demo-progress.v1';

function recover() {
  try {
    const current = JSON.parse(sessionStorage.getItem(liveKey) || 'null');
    for (const episode of current?.show?.episodes || []) {
      const index = episode.chapter.number - 1;
      const entry = showTopics[current.topic]?.[index];
      // Upgrade earlier browser sessions while retaining their chapter and dialogue.
      if (entry?.title === episode.chapter.title && (!episode.reading?.perspective || episode.reading.core !== episode.interpretation)) {
        const { fact, interpretation, reading } = buildReading(current, current.topic, index);
        Object.assign(episode, { fact, interpretation, reading });
      }
    }
    return current;
  } catch { return null; }
}

function storeProgress(current) {
  try {
    if (!current?.show) {
      sessionStorage.removeItem(liveKey);
      return;
    }
    const chart = ({ solarDate, offset, ...rest }) => rest;
    const withoutConversation = show => ({ ...show, questions: [], intents: [], openingQuestion: '' });
    const topicReadings = Object.fromEntries(Object.entries(current.topicReadings || {}).map(([topic, saved]) =>
      [topic, { reference: saved.reference, show: withoutConversation(saved.show) }]));
    sessionStorage.setItem(liveKey, JSON.stringify({
      ...current, chart: chart(current.chart), partner: current.partner ? chart(current.partner) : null,
      turns: [], result: null, busy: false, show: withoutConversation(current.show), topicReadings
    }));
  } catch {
    // The active consultation remains usable when browser storage is blocked.
  }
}

export async function hostingRequest(path, options) {
  const method = options?.method || (options ? 'POST' : 'GET');
  if (path === '/api/config' && method === 'GET') return { aiAvailable: false, maximumTurns };
  if (path === '/api/sessions' && method === 'POST') {
    const next = createSession(options.data, false);
    if (options.data.format === 'show') await startShow(next, options.data);
    session = next;
    storeProgress(session);
    return viewSession(session);
  }

  const route = /^\/api\/sessions\/([0-9a-f-]{36})(?:\/(answers|finish|show))?$/.exec(path);
  if (!route) throw new SessionError(404, '요청한 기능을 찾을 수 없어요.');
  const [, id, action] = route;
  session ||= recover();
  if (!session || session.id !== id || Date.now() - session.touched > sessionLifetime) {
    throw new SessionError(404, '상담이 만료됐어요. 새 상담을 시작해 주세요.');
  }
  session.touched = Date.now();
  if (!action && method === 'GET') {
    storeProgress(session);
    return viewSession(session);
  }
  if (!action && method === 'DELETE') {
    session = undefined;
    storeProgress(null);
    return { deleted: true };
  }
  if (method !== 'POST' || !action) throw new SessionError(405, '사용할 수 없는 요청이에요.');
  if (action === 'show') {
    await showAction(session, options.data);
    storeProgress(session);
    return viewSession(session);
  }
  if (session.show) {
    if (action !== 'finish' || session.busy) throw new SessionError(409, '현재 챕터 화면에서 다시 시도해 주세요.');
    session.result ||= showResult(session);
    return viewSession(session);
  }
  if (action === 'finish' && session.result) return viewSession(session);
  if (action === 'answers' && session.turns.some(turn => turn.id === options.data.id)) return viewSession(session);
  const asking = action === 'answers' && options.data.kind === 'question';
  if (session.result && !asking) throw new SessionError(409, '이미 마친 상담이에요.');

  const topic = topics[session.topic];
  const answers = sessionAnswers(session);
  if (action === 'finish') {
    session.result = demoResult(topic, answers, session.chart, session.partner, session.reference);
  } else {
    const answer = validateAnswer(options.data, session.turns.length);
    const response = asking ? demoQuestion(session, answer) : demoTurn(topic, [...answers, answer]);
    session.turns.push({ id: options.data.id, answer, response, ...(asking ? { kind: 'question' } : {}) });
  }
  return viewSession(session);
}
