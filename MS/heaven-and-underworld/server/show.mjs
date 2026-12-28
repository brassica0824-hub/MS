import { topics } from '../shared/catalog.mjs';
import { SessionError, validateAnswer } from '../shared/session.mjs';
import { referenceFor } from './calendar.mjs';
import { demoResult } from './counsel.mjs';
import { showTopics } from './show-content.mjs';
import { buildReading } from './show-reading.mjs';
import { practicalAnswer, readQuestions } from './show-questions.mjs';
import { slang } from './slang.mjs';

const modes = {
  wood: ['목', '자라나는 나무', '한 걸음씩 길을 넓히는 움직임', '더 키우고 싶은 것', '지금 감당할 크기'],
  fire: ['화', '빛과 온기', '마음이 향하는 곳을 드러내는 움직임', '드러내고 싶은 마음', '열기가 오래 갈 조건'],
  earth: ['토', '발을 딛는 땅', '받쳐 주고 유지하는 움직임', '편하게 이어갈 방법', '흔들리지 않을 조건'],
  metal: ['금', '다듬어진 쇠', '구분하고 기준을 세우는 움직임', '지키고 싶은 기준', '정리할 것과 남길 것'],
  water: ['수', '흐르는 물', '상황을 살피고 방향을 바꾸는 움직임', '새롭게 살펴볼 여지', '지금 확인할 사실']
};

const dayImages = {
  甲: '곧게 자라는 나무', 乙: '틈을 찾아 자라는 풀과 덩굴',
  丙: '넓게 퍼지는 햇빛', 丁: '가까운 곳을 비추는 등불',
  戊: '넓고 단단한 언덕', 己: '씨앗을 받는 흙',
  庚: '모양을 잡아 가는 쇠', 辛: '섬세하게 다듬은 쇠붙이',
  壬: '길을 만들어 흐르는 큰물', 癸: '조용히 스미는 물'
};

const practices = {
  love: ['호감 표현', '인연에 시간을 쓰는 방식', '상대와 맞춰 갈 기준', '다음에 꺼낼 말'],
  flirt: ['확인한 신호', '먼저 건넬 제안', '다시 볼 경계'],
  reunion: ['그리움이 향하는 곳', '연락을 고려할 조건', '반복을 바꿀 선택'],
  breakup: ['비어 버린 시간', '남겨 두고 싶은 기준', '회복을 위한 일상'],
  marriage: ['함께 살 때의 기준', '서로 돌보는 방식', '갈등을 풀 약속'],
  compatibility: ['두 사람의 대화 속도', '갈등 뒤의 태도', '함께 지킬 약속'],
  wealth: ['소비 뒤에 남는 만족', '돈이 드나드는 방식', '지속할 금전 습관'],
  work: ['에너지를 쓰는 업무 방식', '일터를 고르는 기준', '키울 전문성'],
  change: ['이동하고 싶은 이유', '제안을 비교할 기준', '움직이기 전 준비'],
  business: ['고객에게 주려는 가치', '협업의 경계', '검증할 가정'],
  people: ['친밀함의 속도', '부탁을 받아들이는 범위', '편안한 관계'],
  family: ['편안한 거리', '꺼내고 싶은 말', '나눌 책임'],
  life: ['타고난 기질', '타고난 재능이 쓰이는 자리', '돈을 쓰고 지키는 기준', '편안한 인연', '변화를 맞이할 리듬'],
  health: ['기운이 나는 생활 리듬', '긴장을 푸는 방법', '이어서 지킬 돌봄 습관'],
  study: ['나에게 맞는 학습법', '시간 안에 실력을 꺼내 쓰는 방법', '오답 점검과 준비'],
  movement: ['변화를 원하는 이유', '이동 전에 확인할 조건', '새 환경에 적응할 기준'],
  year: ['올해 먼저 챙길 일', '에너지를 쓸 시기', '다시 점검할 목표'],
  month: ['이달 먼저 잡을 일정', '중간에 조정할 일', '다음 달에 이어갈 습관'],
  today: ['오늘 고를 우선순위', '숨을 돌릴 여유', '하루를 마칠 기준'],
  free: ['마음에 걸린 장면', '확인할 수 있는 사실', '해볼 만한 행동']
};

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
  dayElement: modes[chart.dayMaster.element][0],
  polarity: chart.dayMaster.polarity,
  hourAvailable: chart.birthTimeKnown
});

function facts({ chart, partner, reference }, index, action, practice) {
  const { dayMaster, elements, pillars } = chart;
  const [element, symbol, motion, seek] = modes[dayMaster.element];
  const dayFact = `일간 ${dayMaster.reading}(${dayMaster.hanja}) · ${dayMaster.polarity}의 ${element}`;
  if (index === 0) return {
    fact: dayFact,
    interpretation: `전통 명리에서 ${dayMaster.reading}은 ${dayImages[dayMaster.hanja]}의 이미지로 읽어요. ${symbol}이 상징하는 ${motion}을 ‘${practice}’에 대입해 보면, ${seek}을 생각해 볼 수 있어요. ${action}`
  };
  if (index === 1 && partner) return {
    fact: `두 사람의 일간 ${dayMaster.reading}(${dayMaster.hanja}) · ${partner.dayMaster.reading}(${partner.dayMaster.hanja})`,
    interpretation: `전통적으로 두 일간의 오행은 ${dayMaster.element === partner.dayMaster.element ? '같은 상징을 공유하는 관점' : '서로 다른 상징을 비교하는 관점'}으로 읽어요. ${action}`
  };
  if (index === 1 && reference) return {
    fact: `${reference.label} 기준 간지 · ${reference.pillar}`,
    interpretation: `전통 명리에서는 이 시점의 간지를 해석의 배경으로 삼아요. ${action}`
  };
  if (index === 1) {
    const own = elements.find(item => item.id === dayMaster.element);
    return {
      fact: `${own.name} · 표에 보이는 ${own.count}글자`,
      interpretation: `겉글자에서 확인된 ${own.name}은 전통적으로 ${symbol}에 빗대요. 여기서는 그 상징을 ‘${practice}’을 돌아보는 데 써요. ${action} 표시된 개수는 글자의 분포예요.`
    };
  }
  if (index === 2) {
    const day = pillars.find(pillar => pillar.id === 'day');
    const branch = modes[day.branch.element];
    return {
      fact: `일주 ${day.reading}(${day.hanja}) · 지지 ${day.branch.reading}, ${branch[0]}`,
      interpretation: `일주의 아래 글자인 ${day.branch.reading}은 ${branch[1]}의 상징과 연결해 볼 수 있어요. 여기서는 ${branch[3]}을 돌아보는 단서로 써요. ${action}`
    };
  }
  const hour = pillars.find(pillar => pillar.id === 'hour');
  return {
    fact: hour.reading ? `시주 ${hour.reading}(${hour.hanja})` : '시주 미상 · 확인된 기둥으로 풀이',
    interpretation: `${hour.reading ? '전통 명리에서는 시주를 긴 시간에 걸쳐 쌓이는 생활과 계획을 돌아보는 단서로도 봐요.' : '출생 시각을 알 수 없어 확인된 기둥의 상징만 참고해요.'} ${action}`
  };
}

const reply = (speaker, message, emotion = 'neutral') => ({ speaker, message, emotion });
const otherHost = speaker => speaker === 'jade' ? 'underworld' : 'jade';

function baseEpisode(session, topic, index) {
  const entry = showTopics[topic][index];
  const practice = practices[topic][index];
  const [, , , seek, check] = modes[session.chart.dayMaster.element];
  const speaker = index === 0 || index === 3 ? session.show.host : otherHost(session.show.host);
  const known = facts({ ...session, partner: topic === 'compatibility' ? session.partner : null }, index, entry.action, practice);
  const { reading } = buildReading(session, topic, index, entry.action);
  const banter = [reply('jade', entry.jade, 'smile'), reply('underworld', entry.underworld)];
  if (speaker === 'underworld' && !/상제|대감|좋아\./.test(entry.underworld)) banter.reverse();
  const prompts = {
    jade: [
      '이 이야기에서 마음에 걸린 대목이 있나요?',
      '그대의 상황에 대입해 보고 싶은 부분이 있나요?',
      '차 한 잔 더 마시면서 더 짚어 볼까요?',
      '이 흐름에서 더 듣고 싶은 게 있나요?',
      '책갈피를 꽂기 전에 궁금한 게 있나요?'
    ],
    underworld: [
      '여기서 더 궁금한 거 있어?',
      '잠깐, 이 중에 네 상황에 맞춰 다시 볼 게 있어?',
      '이 장은 여기까지. 더 물어볼 거 있나?',
      '정리하기 전에 못 물어본 거 있어?',
      '전체 사주에서 더 짚고 갈 데 있어?'
    ]
  };
  return {
    chapter: { id: session.show.run + '-' + (index + 1), number: index + 1, total: showTopics[topic].length, title: entry.title },
    scene: entry.scene, ...known, reading,
    replies: banter,
    opinions: [
      reply('jade', `‘${practice}’에서 그대에게 ${seek}이 있는지 차 한 잔 들고 생각해 보아요.`),
      reply('underworld', `‘${practice}’ 얘기라면 ${check}부터 봐. ${entry.action}`)
    ],
    followUpQuestion: { speaker, message: prompts[speaker][index] },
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
    const { everyday, scene, replies } = story;
    const previous = topic === session.topic ? session.show.episodes : [];
    const used = previous.flatMap(chapter => [reply('jade', chapter.scene), ...chapter.replies, reply('jade', chapter.reading.everyday)]);
    if (!uniqueLines([reply('jade', scene), ...replies, reply('jade', everyday)], used)) return fallback;
    return { ...episode, scene, replies, reading: { ...episode.reading, everyday }, mode: 'gemini-story' };
  }
  if (session.demo) return episode;
  const previous = topic === session.topic ? session.show.episodes : [];
  const entry = showTopics[topic][index];
  const { basis } = buildReading(session, topic, index, entry.action);
  const scene = await generate('episode', {
    topic: topics[topic].label,
    chapter: { number: episode.chapter.number, total: episode.chapter.total, title: episode.chapter.title },
    host: episode.followUpQuestion.speaker,
    chart: modelChart(session.chart),
    readingBasis: basis,
    seedScene: episode.scene,
    reflection: entry.action,
    practice: practices[topic][index],
    userAnswers: session.show.intents.slice(-5),
    previousChapters: previous.map(({ chapter, scene, replies, reading }) => ({ chapter: chapter.title, scene, replies, reading })),
    slang
  });
  if (!scene || !uniqueLines([
    reply('jade', scene.scene), ...scene.replies, ...Object.values(scene.reading).map(message => ({ message }))
  ], previous.flatMap(item => [reply('jade', item.scene), ...item.replies, ...Object.values(item.reading || {}).map(message => ({ message }))]))) {
    throw new SessionError(503, '두 사람이 대사를 완성하지 못했어요. 같은 이야기부터 다시 시도할 수 있어요.');
  }
  return { ...episode, ...scene, chapter: episode.chapter, choices: episode.choices };
}

export async function startShow(session, input, generate, publicEpisode) {
  session.show = {
    run: session.id,
    host: input.speaker === 'underworld' ? 'underworld' : 'jade',
    episodes: [], questions: [], intents: [apiIntent(input.concern)].filter(Boolean), ids: [],
    initialError: false
  };
  if (session.demo && !session.publicGemini) {
    session.show.episodes = [baseEpisode(session, session.topic, 0)];
    return;
  }
  try {
    session.show.episodes = [await produceEpisode(session, session.topic, 0, generate, publicEpisode)];
  } catch (error) {
    if (!(error instanceof SessionError)) throw error;
    session.show.initialError = true;
  }
}

function chartAnswer(session, episode, text) {
  const { chart } = session;
  if (/십성|용신|대운|세운/.test(text)) {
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
      '전체 오행의 겉글자 개수는 만세력에서 볼 수 있어. 개수만으로 어느 기운이 약하거나 강하다고 정하진 않아.'];
  }
  if (/만세력|간지/.test(text)) {
    return [`만세력은 태어난 때를 연·월·일·시의 글자로 바꾼 표예요. 이 장에서 참고한 자료는 ${episode.fact}예요.`, '글자 전체가 궁금하면 아래 만세력 보기에서 확인할 수 있어.'];
  }
  const general = buildReading(session, 'life', 0, showTopics.life[0].action).reading;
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

function localAnswer(session, episode, text, queries) {
  const replies = [];
  let suggestions;
  for (const query of queries) {
    const { focus } = query;
    let lines = practicalAnswer(query);
    if (focus === 'private') {
      lines = ['그 질문은 사주로 판단하기 어려워요. 증상이나 치료는 의료진에게, 지금 안전이 걱정되는 상황이라면 곁에 있는 믿을 만한 사람이나 현지 긴급 지원에 바로 도움을 요청해 주세요.',
        '지금 겪는 일을 혼자 감당하지 마. 안전과 현실의 도움부터 챙겨.'];
    } else if (focus === 'chart') {
      lines = chartAnswer(session, episode, text);
    } else if (query.fortune) {
      const { fortune, angle } = query;
      const { reading } = buildReading(session, fortune, 0, showTopics[fortune][0].action);
      const guidance = angle === 'timing' ? '정확한 날짜나 결과를 여기서 정할 수는 없어. 그때까지 네가 확인할 수 있는 기준부터 정해 봐.' : reading.balance;
      lines = [`${reading.core} ${reading.everyday}`, guidance];
    } else if (focus === 'compatibility' && session.topic === 'compatibility' && session.partner) {
      lines = [
        `두 사람의 일간은 각각 ${session.chart.dayMaster.reading}, ${session.partner.dayMaster.reading}이에요. ${buildReading(session, session.topic, 1, showTopics.compatibility[1].action).reading.core}`,
        '둘이 잘 지낼 수 있는지는 불편한 말도 안전하게 꺼낼 수 있는지, 생활 속 약속을 실제로 지키는지 함께 봐.'
      ];
    } else if (focus === 'chapter') {
      const action = showTopics[session.topic][episode.chapter.number - 1].action;
      lines = [episode.reading?.core || episode.interpretation, action];
    } else if (!lines) {
      lines = [`‘${episode.chapter.title}’에서 어떤 상황이 궁금한지 한 가지만 더 알려 주세요. 아래에서 골라도 되고, 겪은 일을 짧게 적어도 좋아요.`];
      suggestions = clarificationFor(session.topic);
    }
    replies.push(...lines.map((message, index) => reply(index % 2 === 0 ? 'jade' : 'underworld', message)));
  }
  return { replies, mode: 'guided', ...(suggestions && { suggestions }) };
}

async function answerQuestion(session, episode, answer, generate) {
  const history = session.show.questions.filter(question => question.chapter === episode.chapter.id);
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
    host: session.show.host,
    chart: modelChart(session.chart),
    scene: episode.scene,
    reflection: episode.reading?.core || showTopics[session.topic][episode.chapter.number - 1].action,
    latestIntent: intent,
    inquiries: queries.map(({ focus, intent, angle, fortune }) => ({
      focus, intent, angle, knownReply: practicalAnswer({ focus, angle }),
      ...(fortune && { requestedFortune: topics[fortune].label, readingBasis: buildReading(session, fortune, 0, showTopics[fortune][0].action).basis })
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
        show.initialError = false;
        break;
      }
      case 'topic': {
        if (typeof input.topic !== 'string' || !Object.hasOwn(showTopics, input.topic)) throw new SessionError(422, '상담 주제를 선택해 주세요.');
        if (input.topic === session.topic && episode) throw new SessionError(409, '지금 듣고 있는 주제예요.');
        const reference = referenceFor(input.topic, session.chart.zone);
        const run = crypto.randomUUID();
        const next = await produceEpisode({ ...session, reference, show: { ...show, run, intents: [] } }, input.topic, 0, generate, publicEpisode);
        session.topic = input.topic;
        session.reference = reference;
        session.result = null;
        session.turns = [];
        show.run = run;
        show.episodes = [next];
        show.questions = [];
        show.intents = [];
        show.initialError = false;
        break;
      }
      case 'question': {
        if (!episode) throw new SessionError(409, '첫 이야기부터 펼쳐 주세요.');
        const answer = validateAnswer(input, 0);
        const response = await answerQuestion(session, episode, answer, generate);
        show.questions.push({ id: input.id, chapter: episode.chapter.id, answer, ...response });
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
  const current = session.show.episodes.at(-1);
  if (!current) throw new SessionError(409, '첫 이야기부터 펼쳐 주세요.');
  const questions = session.show.questions;
  return {
    ...base, title: session.topic === 'life' ? '종합 사주 풀이' : `${topics[session.topic].label} 사주 풀이`,
    traditional: session.show.episodes.map(episode => {
      const paragraphs = episode.reading ? Object.values(episode.reading) : [episode.interpretation];
      return [episode.chapter.title, ...paragraphs].join('\n\n');
    }).join('\n\n'),
    concern: questions.length ? '대화에서 마지막으로 물어본 내용 “' + questions.at(-1).answer + '”' : base.concern,
    jade: current.opinions.find(line => line.speaker === 'jade').message,
    underworld: current.opinions.find(line => line.speaker === 'underworld').message,
    mode: current.mode
  };
}
