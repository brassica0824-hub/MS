import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import lunar from 'lunar-javascript';
import { createApp } from '../server/index.mjs';
import { generate } from '../server/gemini.mjs';
import { topics, demoBirth } from '../shared/catalog.mjs';
import { readingParagraphs } from '../shared/reading.mjs';
import { createSession } from '../shared/session.mjs';
import { showAction, showResult, startShow } from '../server/show.mjs';
import { tenGod } from '../server/saju-evidence.mjs';

const body = (value, overrides = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value), ...overrides });
const input = { format: 'show', birth: demoBirth, consent: true };
const line = (speaker, message) => ({ speaker, message, emotion: 'neutral' });

function episodeFixture(index) {
  return {
    scene: ['친구와 카페에 앉아 제일 궁금한 답장을 기다리는 순간도 있죠.', '분주한 점심에 휴대폰이 조용하면 마음이 끝없이 달릴 때가 있죠.'][index],
    reading: [
      {
        core: '가까운 곳을 비추는 등불은 작은 변화에 오래 주의를 두는 모습이에요. 호감을 보여 줄 때도 처음부터 크게 표현하기보다 둘이 기억하는 약속을 챙기는 방식으로 드러날 수 있어요.',
        perspective: '친구의 새 소식에는 바로 축하를 보내다가도 좋아하는 사람에게 답할 때만 문장을 오래 다듬을 수 있죠. 얼마나 마음을 쓰고 있는지가 달라질 때 생길 법한 모습이에요.'
      },
      {
        core: '가까운 곳을 비추는 등불처럼 취향이나 표정을 먼저 기억하는 사람도 있어요. 새 인연이라면 그 관심이 시간을 내고 약속을 정하는 모습으로 이어질 때 편해질 수 있어요.',
        perspective: '낯선 모임에선 한발 비켜 서서 듣다가 좋아하는 책 이야기가 나오면 자리에서 목소리가 커질 수도 있죠. 조용함 속에서도 마음이 향하는 곳은 조금씩 다른 얼굴을 보여요.'
      }
    ][index],
    replies: [line('underworld', ['난 빨대로 컵 바닥까지 훑기 전에 인사라도 건넬래.', '마음이 앞질렀으면 버스 정류장부터 다시 찾아.'][index])]
  };
}

test('십성은 열 천간의 오행과 음양 관계를 모두 올바르게 구분한다', () => {
  const names = { 比肩: '비견', 劫财: '겁재', 食神: '식신', 伤官: '상관', 偏财: '편재',
    正财: '정재', 七杀: '편관', 正官: '정관', 偏印: '편인', 正印: '정인' };
  const stems = [...'甲乙丙丁戊己庚辛壬癸'].map((hanja, index) => ({
    hanja, element: ['wood', 'fire', 'earth', 'metal', 'water'][Math.floor(index / 2)], polarity: index % 2 ? '음' : '양'
  }));
  for (const own of stems) {
    for (const other of stems) {
      const expected = names[lunar.LunarUtil.SHI_SHEN[own.hanja + other.hanja]];
      assert.equal(tenGod(own, other), expected, own.hanja + other.hanja);
    }
  }
});

test('모든 상담 주제에 질문 없이 시작하는 독자적인 풀이와 여러 장이 있다', async () => {
  const heard = new Set();
  let total = 0;
  for (const topic of Object.keys(topics)) {
    const session = createSession({ ...input, topic, demo: true }, false);
    await startShow(session, input);
    const first = session.show.episodes[0];
    assert.match(first.fact, /일간 정\(丁\)/);
    assert.match(first.fact, /정미\(丁未\)/);
    assert.match(first.interpretation, /십성|천간|일간/);
    assert(first.chapter.total >= 3 && first.chapter.total <= 5);
    assert.equal(session.show.questions.length, 0);
    for (let index = 1; index < first.chapter.total; index++) {
      await showAction(session, { id: crypto.randomUUID(), action: 'next', chapter: session.show.episodes.at(-1).chapter.id });
    }
    for (const episode of session.show.episodes) {
      assert.deepEqual(episode.replies.map(reply => reply.speaker), ['underworld']);
      assert(episode.scene && episode.interpretation);
      assert.equal(episode.followUpQuestion, undefined);
      assert.equal(episode.reading.core, episode.interpretation);
      assert.match(episode.reading.perspective, /수 있어요|날도 있을 거예요/);
      assert.deepEqual(readingParagraphs(episode), [episode.interpretation, episode.reading.perspective]);
      for (const { message } of episode.replies) {
        assert(!heard.has(message), message);
        heard.add(message);
      }
      total++;
    }
    const { traditional } = showResult(session);
    assert(traditional.includes(first.reading.perspective));
    assert(!traditional.includes(first.reading.balance));
  }
  assert.equal(total, 63);
});

test('같은 장에서 묻는 재물운, 선톡 후속 질문, 이직과 수입에 각각 답한다', async () => {
  const session = createSession({ ...input, topic: 'life' }, false);
  await startShow(session, input);
  const chapter = session.show.episodes[0].chapter.id;
  const ask = async answer => {
    await showAction(session, { id: crypto.randomUUID(), action: 'question', chapter, answer });
    const replies = session.show.questions.at(-1).replies;
    assert.deepEqual(replies.map(item => item.speaker), ['jade']);
    return replies[0].message;
  };
  assert.match(await ask('제 사주에서 재물운은 어떤가요?'), /정\(丁\).*신\(辛\).*편재/);
  const wealthRole = await ask('제 명식에 편재가 있나요?');
  assert.match(wealthRole, /월주 천간 신\(辛\) · 편재\(偏財\)/);
  assert.doesNotMatch(wealthRole, /편인\(偏印\)/);
  assert.match(await ask('먼저 선톡해도 될까요?'), /재촉하지 않는/);
  assert.match(await ask('그런데 답이 안 오면요?'), /답장이 없을 때/);
  assert.match(await ask('왜요?'), /확인된 사실/);
  const several = await ask('지금 이직해도 되나요? 돈은 언제 들어올까요?');
  assert.match(several, /근무 조건/);
  assert.match(several, /정산일/);
  assert.equal(session.show.episodes.at(-1).chapter.id, chapter);
});

test('전체 풀이를 먼저 만들고 주제를 바꿨다가 돌아와도 질문의 맥락을 이어 간다', async () => {
  const session = createSession({ ...input, topic: 'love' }, false);
  await startShow(session, { ...input, fullReading: true });
  assert.equal(session.show.episodes.length, 4);
  assert.equal(session.show.questions.length, 0);
  assert(session.show.episodes.every(item => item.reading.perspective));
  const ask = async action => showAction(session, {
    id: crypto.randomUUID(), chapter: session.show.episodes.at(-1).chapter.id, ...action
  });
  const run = session.show.run;
  await ask({ action: 'question', answer: '연애 스타일에서 먼저 선톡해도 될까요?' });
  assert.equal(session.show.questions[0].chapter, session.show.episodes[0].chapter.id);
  await ask({ action: 'question', answer: '답장이 없으면 어떡하죠?' });
  await ask({ action: 'topic', topic: 'wealth' });
  assert.equal(session.show.episodes.length, 3);
  assert.equal(session.show.questions.length, 0);
  await ask({ action: 'topic', topic: 'love' });
  assert.equal(session.show.run, run);
  assert.equal(session.show.episodes.length, 4);
  assert.equal(session.show.questions.length, 2);
  await ask({ action: 'question', answer: '왜요?' });
  assert.match(session.show.questions.at(-1).replies[0].message, /확인된 사실/);
});

test('질문 뒤 같은 장으로 복귀하고, 중복 제출과 지난 회차 요청을 차단한다', async t => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/sessions';
  const requestId = crypto.randomUUID();
  const created = await (await fetch(base, body({ ...input, topic: 'love', requestId }))).json();
  const repeated = await (await fetch(base, body({ ...input, topic: 'love', requestId }))).json();
  assert.equal(created.id, repeated.id);
  const path = base + '/' + created.id;
  const chapter = created.show.episodes[0].chapter.id;
  const ask = { id: crypto.randomUUID(), action: 'question', chapter, answer: '제가 먼저 선톡해도 될까요?' };
  const answered = await (await fetch(path + '/show', body(ask))).json();
  assert.equal(answered.show.episodes.at(-1).chapter.id, chapter);
  assert.match(answered.show.questions[0].replies.map(item => item.message).join(' '), /답을 재촉하지 않는/);
  assert.equal((await (await fetch(path + '/show', body(ask))).json()).show.questions.length, 1);
  assert.equal((await (await fetch(path)).json()).show.questions[0].answer, ask.answer);
  const next = { id: crypto.randomUUID(), chapter, action: 'next' };
  const advanced = await (await fetch(path + '/show', body(next))).json();
  assert.equal(advanced.show.episodes.at(-1).chapter.title, '썸·인연');
  assert.equal((await (await fetch(path + '/show', body(next))).json()).show.episodes.length, 2);
  assert.equal((await fetch(path + '/show', body({ ...next, id: crypto.randomUUID() }))).status, 409);
  const another = await (await fetch(path + '/show', body({
    action: 'topic', id: crypto.randomUUID(), topic: 'wealth', chapter: advanced.show.episodes.at(-1).chapter.id
  }))).json();
  assert.equal(another.show.episodes[0].chapter.title, '소비 성향');
  assert.equal(another.show.questions.length, 0);
  assert.deepEqual(another.chart, created.chart);
  assert.notEqual(another.show.run, created.show.run);
});

test('Gemini 오류는 재시도할 수 있고, 개인 원문 대신 주제와 고정 유형만 제공한다', async t => {
  const realFetch = globalThis.fetch;
  const names = ['GEMINI_API_KEY', 'GEMINI_PAID_DATA_TERMS_CONFIRMED', 'GEMINI_FREE_API_KEY', 'GEMINI_FREE_PROJECT_CONFIRMED'];
  const original = Object.fromEntries(names.map(name => [name, process.env[name]]));
  delete process.env.GEMINI_FREE_API_KEY;
  delete process.env.GEMINI_FREE_PROJECT_CONFIRMED;
  process.env.GEMINI_API_KEY = 'test-key-never-sent-as-content';
  delete process.env.GEMINI_PAID_DATA_TERMS_CONFIRMED;
  const requests = [];
  let unblock;
  let entered;
  const requestEntered = new Promise(resolve => { entered = resolve; });
  const holdRequest = new Promise(resolve => { unblock = resolve; });
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, options);
    const prompt = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    requests.push(prompt);
    for (const privateValue of ['1995-05-16', '14:30', 'Asia/Seoul', '가상개인표시', 'test-key-never-sent-as-content']) {
      assert(!options.body.includes(privateValue), privateValue);
    }
    if (requests.length === 1) return new Response(null, { status: 503 });
    if (prompt.latestIntent) {
      entered();
      await holdRequest;
    }
    const fixture = prompt.latestIntent
      ? { replies: [line('jade', '호감은 조용히 인사를 건네는 데서 시작할 수 있어요. 보낸 뒤에는 상대가 답할 시간을 주세요.')] }
      : episodeFixture(prompt.chapter.number - 1);
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(fixture) }] } }] });
  };

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => {
    unblock();
    server.close();
    globalThis.fetch = realFetch;
    for (const [name, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const data = { ...input, topic: 'love', aiConsent: true, speaker: 'jade', concern: '가상개인표시 답장이 안 와요.' };
  assert.equal((await (await fetch(base + '/config')).json()).aiAvailable, false);
  assert.equal((await (await fetch(base + '/sessions', body(data))).json()).demo, true);
  process.env.GEMINI_PAID_DATA_TERMS_CONFIRMED = 'true';
  assert.equal((await (await fetch(base + '/sessions', body({ ...data, aiConsent: false }))).json()).demo, true);
  assert.equal(requests.length, 0);

  const failed = await (await fetch(base + '/sessions', body(data))).json();
  assert(failed.show.initialError);
  assert.equal(failed.show.episodes.length, 0);
  const path = base + '/sessions/' + failed.id;
  const first = await (await fetch(path + '/show', body({ id: crypto.randomUUID(), action: 'next', chapter: null }))).json();
  assert(first.show.episodes[0].mode === 'gemini' && !first.show.initialError);
  assert.equal(first.show.episodes[0].reading.core, episodeFixture(0).reading.core);
  assert.deepEqual(readingParagraphs(first.show.episodes[0]), [
    first.show.episodes[0].interpretation, episodeFixture(0).reading.core, episodeFixture(0).reading.perspective
  ]);
  assert.equal(requests[1].chart.dayElement, '화');
  assert.deepEqual(requests[1].userAnswers, ['선연락과 답장']);
  const chapter = first.show.episodes[0].chapter.id;

  const question = { id: crypto.randomUUID(), action: 'question', chapter, answer: '가상개인표시 제가 먼저 선톡 할까요?' };
  const active = fetch(path + '/show', body(question));
  await requestEntered;
  assert.equal((await fetch(path + '/show', body({ id: crypto.randomUUID(), chapter, action: 'next' }))).status, 409);
  unblock();
  const answered = await (await active).json();
  assert.equal(answered.show.questions[0].mode, 'gemini');
  assert.deepEqual(answered.show.questions[0].replies.map(line => line.speaker), ['jade']);
  assert.equal(requests[2].latestIntent, '선연락과 답장');
  assert.equal((await fetch(path + '/show', body(question))).status, 200);
  assert.equal(requests.length, 3);
  const local = await (await fetch(path + '/show', body({ id: crypto.randomUUID(), action: 'question', chapter, answer: '제 일간은 뭐예요?' }))).json();
  assert.equal(local.show.questions.at(-1).mode, 'guided');
  assert.match(local.show.questions.at(-1).replies.map(item => item.message).join(' '), /정\(丁\)/);
  const advanced = await (await fetch(path + '/show', body({ action: 'next', id: crypto.randomUUID(), chapter }))).json();
  assert.equal(advanced.show.episodes.length, 2);
  assert.equal(requests[3].previousChapters[0].chapter, '연애 스타일');
  assert.equal(advanced.show.episodes[1].mode, 'gemini');
});

test('Gemini가 반환한 임의 간지와 배정된 역할을 벗어난 대사를 폐기한다', async () => {
  const fetcher = fixture => async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(fixture) }] } }] });
  const fixture = episodeFixture(0);
  const context = { readingBasis: { dayImage: '가까운 곳을 비추는 등불', chapterSymbol: '빛과 온기' } };
  assert(await generate('episode', context, { key: 'test-key', fetcher: fetcher(fixture) }));
  assert.equal(await generate('episode', context, { key: 'test-key', fetcher: fetcher({
    ...fixture, replies: [line('underworld', '일주는 甲子야.')]
  }) }), null);
  assert.equal(await generate('episode', context, { key: 'test-key', fetcher: fetcher({
    ...fixture, replies: [line('jade', '풀이를 제가 대신 들려드려요.')]
  }) }), null);
  assert.equal(await generate('episode', context, { key: 'test-key', fetcher: fetcher({
    ...fixture, reading: { ...fixture.reading, core: fixture.reading.core.replace(context.readingBasis.dayImage, '겉보기와 다른 성격') }
  }) }), null);
});

test('무료 Gemini는 공통 소재만 사용하고 한도에 도달하면 개인 풀이를 계속한다', async t => {
  const realFetch = globalThis.fetch;
  const requests = [];
  const config = {
    GEMINI_FREE_API_KEY: 'free-key', GEMINI_FREE_PROJECT_CONFIRMED: 'false',
    GEMINI_API_KEY: 'paid-key', GEMINI_PAID_DATA_TERMS_CONFIRMED: 'true'
  };
  const original = Object.fromEntries(Object.keys(config).map(name => [name, process.env[name]]));
  Object.assign(process.env, config);
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, options);
    assert.equal(options.headers['x-goog-api-key'], 'free-key');
    const { contents, generationConfig } = JSON.parse(options.body);
    assert.equal(generationConfig.maxOutputTokens, 1200);
    const source = JSON.parse(contents[0].parts[0].text);
    assert.deepEqual(Object.keys(source), ['topic', 'chapter', 'seedScene', 'slang']);
    assert(!/1995-05-16|14:30|1990-06-05|가상개인표시|Asia\/Seoul/.test(options.body));
    requests.push(source);
    if (requests.length > 1) return new Response(null, { status: 429 });
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      scene: '회의에서 먼저 제안했다가 집에 오면서 무슨 말을 했는지 다시 떠올려 본 날도 있죠.',
      replies: [line('underworld', '결과 보고서는 내일까지 미뤄. 오늘 회의는 진작 끝났어.')]
    }) }] } }] });
  };

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
    globalThis.fetch = realFetch;
    for (const [name, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const create = overrides => realFetch(base + '/sessions', body({
    ...input, topic: 'life', aiConsent: true, speaker: 'jade', concern: '가상개인표시 직장운이 궁금해요', ...overrides
  })).then(result => result.json());
  assert.equal((await (await realFetch(base + '/config')).json()).aiAvailable, false);
  assert.equal((await create()).show.episodes[0].mode, 'demo');
  process.env.GEMINI_FREE_PROJECT_CONFIRMED = 'true';
  assert.equal((await (await realFetch(base + '/config')).json()).aiMode, 'free');
  assert.equal((await create({ aiConsent: false })).show.episodes[0].mode, 'demo');
  assert.equal(requests.length, 0);

  const first = await create();
  const second = await create({ birth: { ...demoBirth, birthDate: '1990-06-05' } });
  const [episode] = first.show.episodes;
  assert.equal(episode.mode, 'gemini-story');
  assert.deepEqual(episode.replies.map(line => line.speaker), ['underworld']);
  assert.equal(episode.publicStoryUnavailable, undefined);
  assert.equal(second.show.episodes[0].scene, episode.scene);
  assert.notEqual(second.show.episodes[0].reading.core, episode.reading.core);
  assert.notEqual(second.show.episodes[0].reading.perspective, episode.reading.perspective);
  assert.equal(requests.length, 1);

  const perform = payload => realFetch(base + '/sessions/' + first.id + '/show', body({
    chapter: episode.chapter.id, id: crypto.randomUUID(), ...payload
  })).then(result => result.json());
  const asked = await perform({ action: 'question', answer: '제 사주에서 재물운은 어떤가요?' });
  assert.match(asked.show.questions[0].replies[0].message, /편재/);
  assert.equal(requests.length, 1);
  const next = await perform({ action: 'next' });
  assert.equal(next.show.episodes[1].mode, 'demo');
  assert.equal(next.show.episodes[1].publicStoryUnavailable, true);
  assert.match(next.show.episodes[1].reading.core, /식신|상관/);
  assert.equal(requests.length, 2);
});
