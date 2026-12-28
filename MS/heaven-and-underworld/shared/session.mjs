import { topics, demoBirth, welcomeQuestions } from './catalog.mjs';
import { calculateChart, CalendarError, referenceFor } from '../server/calendar.mjs';
import { topicOpening } from '../server/counsel.mjs';

export const sessionLifetime = 45 * 60 * 1000;
export const maximumTurns = 6;

export class SessionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function withField(input, prefix) {
  try {
    return calculateChart(input);
  } catch (err) {
    if (err instanceof CalendarError) err.field = prefix + err.field;
    throw err;
  }
}

export function createSession(input, aiAvailable) {
  const topic = typeof input.topic === 'string' && Object.hasOwn(topics, input.topic) ? topics[input.topic] : null;
  if (!topic) throw new SessionError(422, '상담 주제를 선택해 주세요.');
  const synthetic = input.demo === true;
  if (!synthetic && input.consent !== true) throw new SessionError(422, '정보 사용 안내에 동의해 주세요.');
  const chart = withField(synthetic ? demoBirth : input.birth, '');
  const partner = !synthetic && input.partner && topic.id === 'compatibility' ? withField(input.partner, 'partner.') : null;
  const demo = synthetic || !aiAvailable || input.aiConsent !== true;
  const mode = demo ? 'demo' : 'guided';
  const speaker = !synthetic && typeof input.speaker === 'string' && Object.hasOwn(welcomeQuestions, input.speaker) ? input.speaker : null;
  const concern = speaker && typeof input.concern === 'string' ? input.concern.trim() : '';
  if (concern.length > 480) throw new SessionError(422, '처음 고민은 480자 이내로 적어 주세요.');
  const introduction = { ...topicOpening(topic, speaker || 'jade', concern), mode };
  const opening = concern ? { ...introduction, replies: [], question: { speaker, text: welcomeQuestions[speaker], options: [] }, summary: '' } : introduction;
  const turns = concern ? [{ id: crypto.randomUUID(), answer: concern, response: introduction }] : [];
  return {
    id: crypto.randomUUID(), demo, synthetic, topic: topic.id, chart, partner,
    reference: referenceFor(topic.id, chart.zone, Number(input.month)), turns, opening,
    result: null, busy: false, touched: Date.now()
  };
}

export function viewSession(session) {
  const { id, demo, synthetic, topic, chart, partner, reference, turns, opening, result } = session;
  const canAsk = turns.length < maximumTurns;
  const show = session.show;
  return { id, demo, synthetic, topic, chart, partner: show && topic !== 'compatibility' ? null : partner,
    reference, opening, turns, result, canAsk, canContinue: !result && canAsk,
    ...(show && { show: { run: show.run, host: show.host, episodes: show.episodes, questions: show.questions, initialError: show.initialError } }) };
}

export function sessionAnswers(session) {
  return session.turns.filter(turn => turn.kind !== 'question').map(turn => turn.answer);
}

export function validateAnswer(input, turnCount) {
  const answer = typeof input.answer === 'string' ? input.answer.trim() : '';
  if (!answer || answer.length > 480) throw new SessionError(422, '답변은 480자 이내로 적어 주세요.');
  if (typeof input.id !== 'string' || !/^[a-zA-Z0-9-]{12,80}$/.test(input.id)) throw new SessionError(422, '답변을 다시 제출해 주세요.');
  if (turnCount >= maximumTurns) throw new SessionError(409, '상담 결과를 확인해 주세요.');
  return answer;
}
