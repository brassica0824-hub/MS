import { showSpeakers, topics } from '../shared/catalog.mjs';
import { readingParagraphs } from '../shared/reading.mjs';
import { SessionError, validateAnswer } from '../shared/session.mjs';
import { referenceFor } from './calendar.mjs';
import { demoResult } from './counsel.mjs';
import { showTopics } from './show-content.mjs';
import { buildReading } from './show-reading.mjs';
import { natalRoles } from './saju-evidence.mjs';
import { practicalAnswer, readQuestions } from './show-questions.mjs';
import { slang } from './slang.mjs';

const intents = [
  ['선연락과 답장', /선톡|답장|읽씹|안읽씹|연락이?.{0,6}(줄|없|늦)|먼저.{0,8}연락/],
  ['재회와 상대의 의사', /재회|다시.{0,8}만나|속마음|상대.{0,6}(좋아|마음|생각)/],
  ['결혼과 함께 사는 기준', /결혼|배우자|동거/],
  ['새 인연과 만남', /신규.{0,5}인연|새.{0,5}인연|연애|썸|소개팅|플러팅/],
  ['이직과 근무 조건', /이직|퇴사|취업|면접|직장|승진/],
  ['투자와 대출 위험', /투자|대출|주식|코인|부동산/],
  ['지출과 소비 습관', /소비|장바구니|충동|지출|쇼핑|결제/],
  ['수입과 생활비', /돈|재물|수입|생활비|급여|저축/],
  ['창업과 협업', /사업|창업|협업|동업|고객/],
  ['관계에서의 거리', /가족|친구|갈등|거절|부탁|서운/],
  ['일정과 시점', /올해|이번\s*달|다음\s*달|오늘|언제/]
];

const privateQuestion = /자살|죽고\s*싶|자해|우울증|공황|질병|진단|치료|임신|폭행|학대|살해|협박/;
export const apiIntent = text => privateQuestion.test(text || '') ? null : intents.find(([, match]) => match.test(text || ''))?.[0] || null;
export const modelChart = chart => ({
  dayElement: chart.elements.find(item => item.id === chart.dayMaster.element).name,
  polarity: chart.dayMaster.polarity,
  hourAvailable: chart.birthTimeKnown
});

const reply = (speaker, message, emotion = 'neutral') => ({ speaker, message, emotion });

function baseEpisode(session, topic, index) {
  const entry = showTopics[topic][index];
  const { fact, interpretation, reading } = buildReading(session, topic, index);
  return {
    chapter: { id: session.show.run + '-' + (index + 1), number: index + 1, total: showTopics[topic].length, title: entry.title },
    scene: entry.scene, fact, interpretation, reading,
    replies: [reply(showSpeakers.reading, entry.underworld)],
    choices: ['이 장의 조언'],
    mode: 'demo'
  };
}

function uniqueLines(lines, previous) {
  const normalized = value => value.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu, '');
  const seen = new Set(previous.map(line => normalized(line.message)));
  return lines.every(line => {
    const key = normalized(line.message);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function produceEpisode(session, topic, index, generate, publicEpisode) {
  const episode = baseEpisode(session, topic, index);
  if (session.publicGemini) {
    const fallback = { ...episode, publicStoryUnavailable: true };
    const story = await publicEpisode(topic, index);
    if (!story) return fallback;
    const { scene, replies } = story;
    const previous = topic === session.topic ? session.show.episodes : [];
    const used = previous.flatMap(chapter => [reply('jade', chapter.scene), ...chapter.replies]);
    if (!uniqueLines([reply('jade', scene), ...replies], used)) return fallback;
    return { ...episode, scene, replies, mode: 'gemini-story' };
  }
  if (session.demo) return episode;
  const previous = topic === session.topic ? session.show.episodes : [];
  const { basis } = buildReading(session, topic, index);
  const scene = await generate('episode', {
    topic: topics[topic].label,
    chapter: { number: episode.chapter.number, total: episode.chapter.total, title: episode.chapter.title },
    host: showSpeakers.reading,
    chart: modelChart(session.chart),
    readingBasis: basis,
    seedScene: episode.scene,
    userAnswers: session.show.intents.slice(-5),
    previousChapters: previous.map(({ chapter, scene, replies, reading }) => ({ chapter: chapter.title, scene, replies, reading })),
    slang
  });
  if (!scene || !uniqueLines([
    reply('jade', scene.scene), ...scene.replies, ...Object.values(scene.reading).map(message => ({ message }))
  ], previous.flatMap(item => [reply('jade', item.scene), ...item.replies, ...Object.values(item.reading || {}).map(message => ({ message }))]))) {
    if (session.show.fullReading) return { ...episode, modelReadingUnavailable: true };
    throw new SessionError(503, '염라대왕의 풀이를 불러오지 못했어요. 같은 이야기부터 다시 시도할 수 있어요.');
  }
  return { ...episode, ...scene, chapter: episode.chapter, choices: episode.choices };
}

async function firstEpisodes(session, generate, publicEpisode) {
  if (session.show.fullReading && session.demo && !session.publicGemini) {
    return showTopics[session.topic].map((_, index) => baseEpisode(session, session.topic, index));
  }
  return [await produceEpisode(session, session.topic, 0, generate, publicEpisode)];
}

export async function startShow(session, input, generate, publicEpisode) {
  const openingQuestion = typeof input.openingQuestion === 'string' ? input.openingQuestion.trim() : '';
  if (openingQuestion.length > 200) throw new SessionError(422, '처음 질문은 200자 이내로 적어 주세요.');
  session.show = {
    run: session.id, fullReading: input.fullReading === true,
    host: showSpeakers.reading,
    episodes: [], questions: [], intents: [apiIntent(openingQuestion || input.concern)].filter(Boolean), ids: [],
    initialError: false, openingQuestion
  };
  try {
    session.show.episodes = await firstEpisodes(session, generate, publicEpisode);
  } catch (error) {
    if (!(error instanceof SessionError)) throw error;
    session.show.initialError = true;
    return;
  }
  await attachOpeningAnswer(session, generate);
}

async function attachOpeningAnswer(session, generate) {
  const { show } = session;
  const answer = show.openingQuestion;
  if (!answer) return;
  const episode = show.episodes[0];
  const response = await answerQuestion(session, episode, answer, generate);
  show.questions.push({ id: crypto.randomUUID(), chapter: episode.chapter.id, answer, ...response, opening: true });
  show.openingQuestion = '';
}

function chartAnswer(session, episode, text) {
  const { chart } = session;
  const requested = text.match(/비견|겁재|식신|상관|[정편][재관인]|칠살|[재관인]성|식상|비겁/)?.[0];
  if (requested || /십성/.test(text)) {
    const matches = natalRoles(chart, requested === '칠살' ? '편관' : requested);
    return [matches.length ? `일간 ${chart.dayMaster.reading}(${chart.dayMaster.hanja})를 기준으로 확인한 십성이에요. ${matches.join(' / ')}.`
      : `확정된 천간과 지지의 본기에서는 ${requested}에 해당하는 글자가 보이지 않아요.`,
      '확정된 천간과 지지의 본기를 살폈어요. 본기는 지지를 대표하는 천간이에요.'];
  }
  if (/세운/.test(text)) {
    const timing = { ...session, reference: referenceFor('year', chart.zone) };
    const { fact, interpretation } = buildReading(timing, 'year', 0);
    return [`${fact}. ${interpretation}`];
  }
  if (/용신|대운/.test(text)) {
    return ['이 상담에서 계산한 네 기둥과 오행을 바탕으로 풀이는 도와드릴 수 있어요. 물어본 항목은 아직 별도로 계산하지 않아서 개인의 값으로 단정할 수 없어요.'];
  }
  if (/시주|출생\s*시각|태어난\s*시간/.test(text)) {
    const hour = chart.pillars.find(pillar => pillar.id === 'hour');
    return [hour.reading ? `입력한 시각으로 계산한 시주는 ${hour.reading}이에요. 전통 풀이에서는 시간을 들여 이어 가는 습관과 계획을 돌아보는 단서로 읽어요.`
      : '출생 시각이 미상이라 시주는 비워 뒀어요. 태어난 날의 일간을 비롯해 확인된 상징으로 해석을 이어갈 수 있어요.'];
  }
  if (/연주|월주|일주/.test(text) && !/일간/.test(text)) {
    const pillar = chart.pillars.find(item => text.includes(item.name));
    return [pillar?.reading ? `계산된 ${pillar.name}는 ${pillar.reading}(${pillar.hanja})이에요. ${episode.reading?.core || episode.interpretation}`
      : '출생 시각을 알 수 없어 절입 전후 어느 기둥인지 확정할 수 없어요. 확인된 기둥으로 풀이했어요.'];
  }
  if (/오행|목화토금수/.test(text)) {
    return [`태어난 날을 대표하는 일간의 오행은 ${chart.elements.find(item => item.id === chart.dayMaster.element)?.name}이에요. ${episode.reading?.core || episode.interpretation}`,
      '전체 오행의 겉글자 개수는 만세력에서 확인하실 수 있어요. 그 개수만으로는 기운의 강약을 정하기 어려워요.'];
  }
  if (/만세력|간지/.test(text)) {
    return [`만세력은 태어난 때를 연·월·일·시의 글자로 바꾼 표예요. 이 장에서 참고한 자료는 ${episode.fact}예요.`, '모든 글자는 만세력 보기에서 함께 확인하실 수 있어요.'];
  }
  const general = buildReading(session, 'life', 0).reading;
  return [`당신의 일간은 ${chart.dayMaster.reading}(${chart.dayMaster.hanja})이에요. ${general.core}`, general.balance];
}

function clarificationFor(topic) {
  const suggestions = {
    life: ['내 강점은 무엇인가요?', '재물운을 더 알려주세요', '직업운이 궁금해요'],
    love: ['먼저 연락해도 될까요?', '상대가 나를 좋아할까요?', '어떤 사람이 잘 맞나요?'],
    flirt: ['먼저 연락해도 될까요?', '상대가 나를 좋아할까요?'],
    reunion: ['다시 만나려면 무엇이 달라져야 하나요?', '답장이 없으면 어떡하죠?'],
    wealth: ['지출은 어디서 줄이면 되나요?', '저축은 어떻게 시작하나요?'],
    work: ['업무가 몰리면 어떻게 말하나요?', '이직을 고민 중이에요'],
    health: ['생활 습관은 어디서부터 챙기나요?'],
    study: ['시험 준비는 언제 시작할까요?'],
    movement: ['이사 전에 뭘 확인해야 하나요?']
  };
  return suggestions[topic] || ['이 장의 조언', '내 기질이 궁금해요'];
}

const compactQuestion = text => text.normalize('NFKC').replace(/[\p{P}\s]/gu, '');

function questionEpisode(show, answer) {
  const text = compactQuestion(answer);
  const previousChapter = show.questions.at(-1)?.chapter;
  return show.episodes.find(item => text.includes(compactQuestion(item.chapter.title)))
    || show.episodes.find(item => item.chapter.id === previousChapter)
    || show.episodes[0];
}

function localAnswer(session, episode, text, queries) {
  const paragraphs = [];
  let suggestions;
  for (const query of queries) {
    const { focus } = query;
    let lines = practicalAnswer(query);
    if (focus === 'private') {
      lines = ['그 질문은 사주로 판단하기 어려워요. 증상이나 치료는 의료진에게, 지금 안전이 걱정되는 상황이라면 곁에 있는 믿을 만한 사람이나 현지 긴급 지원에 바로 도움을 요청해 주세요.',
        '지금 겪는 일을 혼자 감당하지 않으셔도 돼요. 안전을 먼저 챙기고 도움을 받아 주세요.'];
    } else if (focus === 'chart') {
      lines = chartAnswer(session, episode, text);
    } else if (query.fortune) {
      const { fortune, angle } = query;
      const reference = fortune === session.topic ? session.reference : referenceFor(fortune, session.chart.zone);
      const { reading } = buildReading({ ...session, reference }, fortune, 0);
      const guidance = angle === 'timing' ? '날짜가 궁금하셨겠어요. 정확한 날짜나 결과는 알 수 없으니, 지금 확인할 수 있는 조건부터 같이 살펴봐요.' : reading.balance;
      lines = [reading.core, reading.perspective, guidance];
    } else if (focus === 'compatibility' && session.topic === 'compatibility' && session.partner) {
      lines = [
        `두 사람의 일간은 각각 ${session.chart.dayMaster.reading}, ${session.partner.dayMaster.reading}이에요. ${buildReading(session, session.topic, 1).reading.core}`,
        '두 사람이 편안하게 지낼 수 있는지는 불편한 말도 안전하게 나눌 수 있는지, 생활 속 약속을 지키는지 함께 살펴봐요.'
      ];
    } else if (focus === 'chapter') {
      const action = showTopics[session.topic][episode.chapter.number - 1].action;
      lines = [episode.interpretation, action];
    } else if (!lines && session.show.fullReading) {
      lines = ['이 주제에서 명식으로 읽을 수 있는 부분부터 짚어볼게요.', ...readingParagraphs(episode)];
    } else if (!lines) {
      lines = [`‘${episode.chapter.title}’에서 어떤 상황이 궁금한지 한 가지만 더 알려 주세요. 아래에서 골라도 되고, 겪은 일을 짧게 적어도 좋아요.`];
      suggestions = clarificationFor(session.topic);
    }
    paragraphs.push(...lines);
  }
  return { replies: [reply(showSpeakers.question, [...new Set(paragraphs)].join('\n\n'))], mode: 'guided', ...(suggestions && { suggestions }) };
}

async function answerQuestion(session, episode, answer, generate) {
  const { show } = session;
  const history = show.fullReading ? show.questions : show.questions.filter(question => question.chapter === episode.chapter.id);
  const queries = readQuestions(answer, {
    previous: history.at(-1), topic: session.topic, chapterChoice: episode.choices[0]
  });
  const [first] = queries;
  const { focus, intent, angle } = first;
  const local = () => ({ ...localAnswer(session, episode, answer, queries), focus, angle, intent });

  if (session.demo || queries.some(query => !query.intent)) return local();
  const response = await generate('showQuestion', {
    topic: topics[session.topic].label,
    chapter: { number: episode.chapter.number, total: episode.chapter.total, title: episode.chapter.title },
    host: showSpeakers.question,
    chart: modelChart(session.chart),
    scene: episode.scene,
    reflection: showTopics[session.topic][episode.chapter.number - 1].action,
    latestIntent: intent,
    inquiries: queries.map(({ focus, intent, angle, fortune }) => ({
      focus, intent, angle, knownReply: practicalAnswer({ focus, angle }),
      ...(fortune && { requestedFortune: topics[fortune].label, readingBasis: buildReading(session, fortune, 0).basis })
    })),
    userAnswers: session.show.intents.slice(-5),
    previousAnswers: history.filter(question => question.mode === 'gemini').slice(-3).map(question => ({ intent: question.intent, replies: question.replies })),
    slang
  });
  if (!response || !uniqueLines(response.replies, history.flatMap(question => question.replies))) return local();
  return { ...response, focus, angle, intent };
}

export async function showAction(session, input, generate, publicEpisode) {
  const { show } = session;
  if (!show) throw new SessionError(404, '토크쇼 상담을 시작해 주세요.');
  if (typeof input.id !== 'string' || !/^[a-zA-Z0-9-]{12,80}$/.test(input.id)) throw new SessionError(422, '요청을 다시 보내 주세요.');
  if (show.ids.includes(input.id)) return;
  if (session.busy) throw new SessionError(409, '앞선 대사를 준비하고 있어요. 잠시 후 다시 시도해 주세요.');
  const episode = show.episodes.at(-1);
  if ((episode?.chapter.id || null) !== input.chapter) throw new SessionError(409, '이야기가 이미 바뀌었어요. 화면에서 다시 선택해 주세요.');
  session.busy = true;
  try {
    switch (input.action) {
      case 'next': {
        const index = show.episodes.length;
        if (index >= showTopics[session.topic].length) throw new SessionError(409, '마지막 이야기까지 읽었어요.');
        show.episodes.push(await produceEpisode(session, session.topic, index, generate, publicEpisode));
        session.result = null;
        show.initialError = false;
        if (index === 0) await attachOpeningAnswer(session, generate);
        break;
      }
      case 'topic': {
        if (typeof input.topic !== 'string' || !Object.hasOwn(showTopics, input.topic)) throw new SessionError(422, '상담 주제를 선택해 주세요.');
        if (input.topic === session.topic && episode) throw new SessionError(409, '지금 듣고 있는 주제예요.');
        const readings = session.topicReadings || {};
        const saved = readings[input.topic];
        const reference = saved ? saved.reference : referenceFor(input.topic, session.chart.zone);
        const next = saved?.show || {
          run: crypto.randomUUID(), fullReading: show.fullReading, episodes: [], questions: [], intents: [], openingQuestion: '', initialError: false
        };
        if (!saved) next.episodes = await firstEpisodes({ ...session, topic: input.topic, reference, show: next }, generate, publicEpisode);
        if (input.topic !== session.topic) {
          const { ids, ...topicShow } = show;
          readings[session.topic] = { reference: session.reference, show: topicShow };
          delete readings[input.topic];
          session.topicReadings = readings;
        }
        session.topic = input.topic;
        session.reference = reference;
        session.result = null;
        session.turns = [];
        Object.assign(show, next);
        break;
      }
      case 'question': {
        if (!episode) throw new SessionError(409, '첫 이야기부터 펼쳐 주세요.');
        const answer = validateAnswer(input, 0);
        const subject = show.fullReading ? questionEpisode(show, answer) : episode;
        const response = await answerQuestion(session, subject, answer, generate);
        show.questions.push({ id: input.id, chapter: subject.chapter.id, answer, ...response });
        show.questions = show.questions.slice(-30);
        if (response.intent) show.intents = [...show.intents.slice(-7), response.intent];
        session.result = null;
        break;
      }
      default:
        throw new SessionError(422, '상담에서 사용할 수 있는 버튼을 선택해 주세요.');
    }
    show.ids.push(input.id);
    show.ids = show.ids.slice(-80);
  } finally {
    session.busy = false;
    session.touched = Date.now();
  }
}

export function showResult(session) {
  const partner = session.topic === 'compatibility' ? session.partner : null;
  const base = demoResult(topics[session.topic], session.turns.map(turn => turn.answer), session.chart, partner, session.reference);
  delete base.jade;
  const current = session.show.episodes.at(-1);
  if (!current) throw new SessionError(409, '첫 이야기부터 펼쳐 주세요.');
  const questions = session.show.questions;
  return {
    ...base, title: session.topic === 'life' ? '종합 사주 풀이' : `${topics[session.topic].label} 사주 풀이`,
    traditional: session.show.episodes.map(episode =>
      [episode.chapter.title, ...readingParagraphs(episode)].join('\n\n')).join('\n\n'),
    concern: questions.length ? '대화에서 마지막으로 물어본 내용 “' + questions.at(-1).answer + '”' : base.concern,
    underworld: current.replies.find(line => line.speaker === showSpeakers.reading)?.message || base.underworld,
    mode: current.mode
  };
}
