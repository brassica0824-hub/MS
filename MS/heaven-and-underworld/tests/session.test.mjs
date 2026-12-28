import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/index.mjs';
import { generate } from '../server/gemini.mjs';
import { demoBirth } from '../shared/catalog.mjs';

test('상담 시작·동의·궁합·답변 중복 방지·결과 재열람·세션 삭제', async t => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/sessions';
  const post = (url, data) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  assert.equal((await post(base, { topic: 'love', birth: demoBirth })).status, 422);
  assert.equal((await post(base, { topic: 'love', birth: demoBirth, demo: 'yes' })).status, 422);
  const created = await post(base, { topic: 'compatibility', consent: true, birth: demoBirth,
    partner: { ...demoBirth, birthDate: '1997-08-15', birthTime: '' } });
  assert.equal(created.status, 201);
  const initial = await created.json();
  assert(initial.partner);
  assert.equal(initial.partner.birthTimeKnown, false);
  const path = base + '/' + initial.id;
  const answer1 = { id: 'demo-answer-0001', answer: '서로 시간 내기가 어려워요.' };
  const first = await (await post(path + '/answers', answer1)).json();
  assert.equal(first.turns[0].response.mode, 'demo');
  assert(first.turns[0].response.summary.includes(answer1.answer));
  const retry = await (await post(path + '/answers', answer1)).json();
  assert.equal(retry.turns.length, 1);
  const second = await (await post(path + '/answers', { id: 'demo-answer-0002', answer: '일요일 오후에 짧게 만나고 싶어요.' })).json();
  assert.equal(second.turns.length, 2);
  assert(second.turns[1].response.summary.includes('일요일 오후'));
  const done = await (await post(path + '/finish', {})).json();
  assert(done.result.traditional.includes('상대의 일간'));
  assert(done.result.concern.includes('서로 시간 내기가'));
  assert(done.result.jade.length && done.result.underworld.length);
  assert.equal((await (await fetch(path)).json()).result.mode, 'demo');
  assert.equal((await post(path + '/answers', { id: 'demo-answer-0003', answer: '완료 후 입력' })).status, 409);
  assert.equal((await fetch(path, { method: 'DELETE' })).status, 200);
  assert.equal((await fetch(path)).status, 404);
});

test('Gemini 구조화 응답 검증과 실패 처리, 비밀·원본 입력의 분리', async () => {
  const context = { topic: '연애', chart: { pillars: [{ reading: '정미' }] }, userAnswers: ['연락이 줄어서 고민이에요.'] };
  const expected = { title: '정리', concern: '연락 고민', traditional: '정화의 상징', jade: '천천히 살펴봐요.', underworld: '사실을 확인해.' };
  const verified = await generate('result', context, { key: 'test-only', fetcher: async (url, options) => {
    assert(url.startsWith('https://generativelanguage.googleapis.com/v1beta/models/'));
    assert.equal(options.headers['x-goog-api-key'], 'test-only');
    assert(!options.body.includes('test-only'));
    assert(!options.body.includes('birthDate'));
    assert(options.body.includes('정미'));
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(expected) }] } }] });
  } });
  assert.deepEqual(verified, { ...expected, mode: 'gemini' });
  const rejected = await generate('result', context, { key: 'test-only', fetcher: async () =>
    Response.json({ candidates: [{ content: { parts: [{ text: '{"title":"누락된 항목"}' }] } }] }) });
  assert.equal(rejected, null);
});

test('기존 상담 API는 이용 조건과 AI 동의 확인 후 유형만 요청하며, 제공자 오류 시 데모로 전환', async t => {
  const originalFetch = globalThis.fetch;
  const names = ['GEMINI_API_KEY', 'GEMINI_PAID_DATA_TERMS_CONFIRMED', 'GEMINI_FREE_API_KEY', 'GEMINI_FREE_PROJECT_CONFIRMED'];
  const previous = Object.fromEntries(names.map(name => [name, process.env[name]]));
  delete process.env.GEMINI_FREE_API_KEY;
  delete process.env.GEMINI_FREE_PROJECT_CONFIRMED;
  process.env.GEMINI_API_KEY = 'stub-api-key';
  process.env.GEMINI_PAID_DATA_TERMS_CONFIRMED = 'true';
  let calls = 0;
  const seen = [];
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) {
      return originalFetch(url, options);
    }
    calls += 1;
    const payload = JSON.parse(options.body);
    const sentText = payload.contents[0].parts[0].text;
    seen.push(JSON.parse(sentText));
    assert(!sentText.includes('1995-05-16') && !sentText.includes('14:30') && !sentText.includes('Asia/Seoul'));
    if (calls === 2) return new Response(null, { status: 503 });
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      summary: '연락이 줄어 고민이에요.',
      replies: [{ speaker: 'jade', emotion: 'concern', text: '연락이 줄어 마음에 걸리셨군요.' }],
      question: { speaker: 'jade', text: '언제부터 달라졌나요?', options: ['이번 주부터'] }
    }) }] } }] });
  };
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
    globalThis.fetch = originalFetch;
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/sessions';
  const post = (url, data) => originalFetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const initial = await (await post(base, { topic: 'love', consent: true, aiConsent: true, birth: demoBirth })).json();
  assert.equal(initial.demo, false);
  const path = base + '/' + initial.id + '/answers';
  const first = await (await post(path, { id: 'gemini-test-turn-1', answer: '연락이 줄어서 고민이에요.' })).json();
  assert.equal(first.turns[0].response.mode, 'gemini');
  assert.equal(first.turns[0].response.question.text, '언제부터 달라졌나요?');
  const second = await (await post(path, { id: 'gemini-test-turn-2', answer: '이번 주부터요.' })).json();
  assert.equal(second.turns[1].response.mode, 'demo');
  assert.deepEqual(seen[1].userAnswers, ['선연락과 답장']);
  assert(seen[1].previousQuestions.includes('언제부터 달라졌나요?'));
  assert.equal(seen[0].chart.dayElement, '화');
});
