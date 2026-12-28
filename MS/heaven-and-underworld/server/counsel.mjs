import { topics } from '../shared/catalog.mjs';
import { elements } from './calendar.mjs';

const themeByElement = {
  wood: ['성장과 시작', '계획을 조금씩 키워가는 방향'],
  fire: ['표현과 온기', '느낀 것을 말이나 행동에 옮기는 방향'],
  earth: ['안정과 돌봄', '지속할 수 있는 틀을 가다듬는 방향'],
  metal: ['기준과 정리', '중요한 것을 정하고 경계를 세우는 방향'],
  water: ['사색과 유연함', '경험을 돌아보고 방향을 조율하는 방식']
};

const followups = {
  love: [
    ['그 상황에서 상대에게 가장 바라는 한 가지는 무엇인가요?', ['솔직한 대화', '서로의 시간', '확실한 경계']],
    ['상대의 의도를 짐작하기 전에 직접 확인할 수 있는 사실은 무엇이지?', ['상대가 한 말', '반복된 행동', '아직 확인하지 못했어요']],
    ['마음을 지키면서 시도해 볼 작은 행동을 하나 고른다면 무엇인가요?', ['잠시 거리 두기', '내 마음을 말하기', '더 생각하기']]
  ],
  work: [
    ['그 결정을 내릴 때 가장 중요하게 두는 기준은 무엇인가요?', ['안정', '성장 가능성', '생활의 균형']],
    ['지금 당장 확인할 수 있는 수치나 조건 하나는 무엇이지?', ['현재의 수입과 지출', '기한과 책임', '비교할 선택지']],
    ['이번 주에 부담 없이 시험할 수 있는 작은 변화가 있을까요?', ['자료 정리하기', '먼저 물어보기', '잠시 미뤄보기']]
  ],
  life: [
    ['그 일에서 스스로 지키고 싶은 한 가지는 무엇인가요?', ['내 시간', '감정의 여유', '상대와의 관계']],
    ['혼자 감당하는 것과 도움을 청할 수 있는 것 중 무엇부터 정리할까?', ['내가 바꿀 수 있는 것', '도움을 받을 수 있는 것', '시간이 필요한 것']],
    ['그 선택에서 이번 주에 실천할 수 있는 한 걸음은 무엇인가요?', ['일정을 비워 보기', '한 사람과 이야기하기', '생각을 적어 보기']]
  ],
  time: [
    ['그 시간을 어떤 마음으로 보내면 좋겠어요?', ['차분하게', '조금 더 용기 있게', '무리하지 않게']],
    ['미리 준비해 두면 마음 편해질 조건이 하나 있다면 뭐지?', ['시간 확보', '확실한 정보', '변화에 대비할 여유']],
    ['그중 오늘 할 수 있는 작은 행동은 무엇인가요?', ['할 일을 줄이기', '먼저 일정 확인하기', '도움을 구하기']]
  ]
};

const actions = {
  love: '일단 상대가 실제로 한 말을 한 줄 적어 봐. 그 아래에 네가 듣고 싶었던 말을 적어. 두 줄이 다르면, 거기부터 대화할 거리야.',
  work: '명계도 조건표부터 본다. 수입, 내 시간, 그만둘 수 있는 여지를 종이에 세 칸으로 그려. 지금 가장 빈 칸 하나부터 확인해.',
  life: '남의 숙제까지 네 책상에 올리지 마. 상대에게 부탁해 볼 일 하나, 네가 이번 주에 할 일 하나만 골라 봐.',
  time: '오늘 달력을 펴 봐. 이미 정해진 일 하나와 네가 바꿀 수 있는 일 하나를 골라. 두 번째부터 손대면 된다.'
};

// Each pair contains the selected character's opening line and the other character's reply.
const exchanges = {
  love: {
    jade: ['연애 얘기요? 천계에서 제 담당이자 취미예요. 이럴 땐 별보다 손님 표정을 먼저 봐요.', '천계 공식 과몰입 담당이지. 상제가 다음 화를 상상하기 전에, 오늘 손님이 바라는 장면 한 컷부터 보자.'],
    underworld: ['상제, 연애라고 하니까 눈부터 빛나네. 자막에 다음 화 예고 붙이지 말고 본편부터 보자.', '들켰네요. 그럼 손님이 마음에 담아 둔 한 장면부터 펼쳐요. 저는 옆에서 차만 따를게요.']
  },
  messages: {
    jade: ['선톡 한 줄에 답장 초안을 세 번이나 상상했어요. 찻잔도 두 개 꺼냈고요.', '찻잔 하나는 네 거다, 상제. 손님은 보내고 싶은 말이 뭔지 한 줄만 골라 봐. 내가 문장 길이부터 줄여 줄게.'],
    underworld: ['읽씹이든 선톡이든, 폰 한 번 집을 때마다 머릿속 드라마가 한 편씩 늘지. 오늘은 그 대본 내려놓고 네가 하고 싶은 말을 한 줄만 골라 봐.', '상제표 초안은 세 줄로 시작했다가 열 줄로 끝나요. 오늘은 당신 말 한 줄에 제가 여백을 남겨 둘게요.']
  },
  flirt: {
    jade: ['썸이요? 말만 듣고도 제 머릿속에 주말 로코가 편성됐어요.', '편성 취소. 플러팅인지 보려면 둘이 실제로 주고받은 말부터 봐.'],
    underworld: ['플러팅 판독 왔냐. 상제, 이 사람 눈빛으로 시즌 2까지 쓰지 마.', '들켰네요. 그럼 오늘은 두 분이 실제로 나눈 대사부터 볼게요.']
  },
  reunion: {
    jade: ['재회 얘기라면 차를 두 잔 따르고 싶어요. 저도 모르게 손이 가요.', '한 잔은 네가 마셔. 다음 장을 열려면 지난번과 달라진 얘기가 있어야지.'],
    underworld: ['전편 복습부터 하자. 다시 만난다면 이번엔 뭐가 달라져야 해.', '옛날 좋았던 장면은 저도 좋아해요. 이번엔 그때 힘들었던 장면도 같이 기억해요.']
  },
  breakup: {
    jade: ['오늘은 웃긴 말도 아껴 둘게요. 그 사람 몫까지 챙기느라 놓친 내 마음부터 볼까요.', '그래. 연락처 정리든 사진 정리든, 오늘 할 일로 잡아 놓진 마.'],
    underworld: ['이별이냐. 오늘 결론까지 낼 필요는 없어. 우선 앉아.', '여기선 애써 괜찮은 척할 일도 없어요. 차는 제가 따라 드릴게요.']
  },
  marriage: {
    jade: ['결혼 얘기요? 저는 벌써 어떤 꽃을 놓을지 생각했어요.', '꽃은 보류. 두 사람이 같이 살 화요일은 어떤 모습인지부터 봐.'],
    underworld: ['결혼식은 하루고 분리수거는 매주야. 둘이 보낼 평일을 생각해 봐.', '맞아요. 사진에 안 나오는 평일이 두 분 이야기의 본편이죠.']
  },
  compatibility: {
    jade: ['궁합이면 두 사람의 추구미가 어디에서 겹치는지 보고 싶어요.', '좋아. 별점 매기기 전에 둘이 잘 맞았던 실제 장면부터 꺼내.'],
    underworld: ['궁합 보러 왔냐. 두 사람이 제일 잘 통했던 순간부터 펼쳐 보자.', '저는 둘이 다를 때 어떤 말로 다시 가까워졌는지도 궁금해요.']
  },
  work: {
    jade: ['갓생은 잠깐 로그아웃해요. 오늘 야근 신청서는 제가 접어 둘게요.', '그 종이 이리 줘. 네 몫인지 남의 몫인지부터 이름 써 보자.'],
    underworld: ['퇴근하고도 일이 머릿속에 상주하냐. 명계에선 초과근무다.', '오늘은 딱 하나만 퇴근시키죠. 머릿속에서 제일 시끄러운 일이요.']
  },
  change: {
    jade: ['이직 고민은 채용 공고 한 장에도 마음이 출근했다 퇴근하죠.', '좋아. 지금 회사를 떠나는 이유랑 새 회사에 가는 이유, 두 줄로 적어 봐.'],
    underworld: ['이직이냐. 퇴사 버튼 눌러 보는 상상은 공짜지. 눌렀을 때의 월요일은 따로 계산해.', '그 월요일에 지금보다 어떤 점이 편했으면 하는지도 적어 봐요.']
  },
  wealth: {
    jade: ['재물운이요? 장바구니 알림이 재물신보다 먼저 와요.', '그 알림부터 꺼. 돈이 어디로 들어오고 나가는지 한 줄씩만 적어 봐.'],
    underworld: ['장바구니 도파민은 이따 챙겨. 이번 달에 들어온 돈, 나간 돈부터 펼쳐 봐.', '좋아요. 써서 행복했던 돈과 쓰고 나서 허전했던 돈을 한 번 나눠 봐요.']
  },
  business: {
    jade: ['사업 아이디어요? 저는 이런 얘기 들으면 벌써 간판부터 상상해요.', '간판은 맨 마지막. 돈 내고 다시 올 손님이 있는지부터 확인해.'],
    underworld: ['사업이면 처음 오는 손님보다 두 번째 오는 손님부터 생각해 봐.', '그 사람이 굳이 다시 찾아오는 이유를 한 문장으로 잡아 볼까요.']
  },
  family: {
    jade: ['가족한테는 한 문장 꺼내는 데 리허설이 몇 번씩 들 때가 있죠.', '오늘은 연설문 다 쓰지 마. 꼭 전하고 싶은 문장 하나면 된다.'],
    underworld: ['가족 얘기군. 오래 참은 말은 한꺼번에 쏟기 쉽지. 한 줄부터 골라.', '당신이 듣고 싶었던 말도 같이 적어 두면 좋겠어요.']
  },
  people: {
    jade: ['내적 친밀감이 엇갈리면 인사 한 번도 오래 곱씹게 되죠.', '되감기는 그만. 지금 그 사람에게 어디까지 가까이 갈지 네가 정해.'],
    underworld: ['사람 관계 때문에 왔냐. 모두한테 맞추다 보면 네가 제일 늦게 집에 간다.', '오늘은 어느 자리에 앉아야 내가 편한지부터 봐요.']
  },
  life: {
    jade: ['인생 추구미는 있는데 오늘은 이불이 이겼나요. 저도 그런 날엔 구름을 덮어요.', '천계 구름 얘기는 그쯤 하고. 네가 바꾸고 싶은 한 장면부터 줘.'],
    underworld: ['인생 전체를 가져오면 명계 엘리베이터도 못 버텨. 오늘 제일 무거운 것 하나만 내려놔.', '그 하나면 충분해요. 여기서 같이 한쪽씩 들어 봐요.']
  },
  time: {
    jade: ['운세 보러 왔군요. 달력 새 장 펴면 괜히 뭔가 잘될 것 같죠.', '그 기세로 네가 바꿀 수 있는 일정 하나에 동그라미 쳐 봐.'],
    underworld: ['운세 보러 왔냐. 운 좋은 날 기다리다가 달력 두 권 넘기겠다.', '그럼 원하는 날에 해 볼 작은 일 하나를 오늘 미리 골라 둬요.']
  },
  free: {
    jade: ['주제는 자유예요. 천계 상담실에 사연함 두고 이런 날만 기다렸어요.', '사연 읽고 혼자 시즌 2 만들지 말고. 오늘 물어본 것만 같이 보자.'],
    underworld: ['자유 질문이냐. 명계 양식은 비워 둘 테니 네 말로 해.', '말이 정리되기 전의 이야기부터 들을게요.']
  }
};

const situationFollowups = {
  messages: ['연락에서 제일 신경 쓰이는 건 뭐예요?', ['선톡할지 말지', '답장이 늦어요', '서로 연락하는 속도']],
  flirt: ['썸이라고 느낀 건 어떤 순간이었어요?', ['먼저 말을 걸었어요', '둘이 자주 만나요', '확실하진 않아요']],
  reunion: ['다시 만난다면 이번엔 뭐 하나가 달라져야 할까?', ['대화하는 방식', '서로 쓰는 시간', '예전에 부딪힌 문제']],
  wealth: ['돈 얘기에서 제일 먼저 펼칠 장부는 뭐지?', ['요즘 지출', '수입', '앞으로의 계획']]
};

const situationAdvice = {
  messages: '읽씹 한 번으로 상대 속마음에 자막 붙이지 마. 연락하고 싶은 이유가 분명하다면 짧게 한 번 전해. 그다음엔 답장창 대신 하던 일로 돌아가.',
  flirt: '플러팅 레이더는 잠깐 내려놔. 만나고 싶으면 부담 없는 약속 하나만 제안해 봐. 상대가 잡은 시간과 실제 행동도 같이 봐.',
  reunion: '다시 만나고 싶다면 지난번에 반복됐던 문제 하나를 적어. 이번엔 둘이 무엇을 다르게 할 수 있을지 구체적으로 떠오를 때 대화를 열어.',
  wealth: '장바구니 도파민은 결제 전에 하루 묵혀 봐. 그 사이 이번 달 꼭 나가는 돈을 세 항목만 적어. 남은 여유를 보고 필요한 지출을 골라.'
};

function conversationSubject(topic, concern) {
  if (['love', 'flirt', 'free'].includes(topic.id) && /연락|답장|선톡|읽씹/.test(concern)) return 'messages';
  return Object.hasOwn(exchanges, topic.id) ? topic.id : topic.group;
}

function firstFollowup(topic, concern) {
  return situationFollowups[conversationSubject(topic, concern)] || followups[topic.group][0];
}

const comforts = {
  love: '마음이 먼저 도착했다고 해서 발걸음까지 재촉할 필요는 없어요. 오늘은 내 마음에 귀 기울인 것만으로도 충분해요.',
  work: '일에서 자신감이 흔들리는 날에도, 지금까지 해 온 일은 그대로 남아 있어요. 다음 한 걸음은 손에 잡힐 만큼 작아도 좋아요.',
  life: '오늘만큼은 누구를 설득할 문장보다 나를 편하게 해 줄 문장 하나를 골라 보세요.',
  time: '멀리 내다보다 마음이 무거워지면 이번 주만 펼쳐 보세요. 빈칸 하나도 당신이 쓸 수 있는 시간이에요.'
};

const closingQuestions = [
  ['지금까지의 답 중에서 막상 말하고 보니 생각이 달라진 부분이 있어?', ['바라는 것이 분명해졌어요', '조금 더 시간을 두고 싶어요', '아직은 같은 마음이에요']],
  ['이 상담이 끝난 뒤, 어떤 문장이나 기준 하나를 기억해 두고 싶어요?', ['나를 지키는 기준', '확인해 볼 사실', '한 걸음씩 가기']]
];

export function topicOpening(topic, speaker = 'jade', concern = '') {
  const other = speaker === 'jade' ? 'underworld' : 'jade';
  const [opening, comeback] = exchanges[conversationSubject(topic, concern)][speaker];
  const [text, options] = concern ? firstFollowup(topic, concern) : [topic.prompt, []];
  return {
    replies: [
      { speaker, emotion: speaker === 'jade' ? 'smile' : 'neutral', text: opening },
      { speaker: other, emotion: other === 'jade' ? 'smile' : 'neutral', text: comeback }
    ],
    question: { speaker, text, options },
    summary: concern ? userFacts([concern]) : '',
    mode: 'guided'
  };
}

export function traditionalInterpretation(chart, partner, reference) {
  const element = elements.find(item => item.id === chart.dayMaster.element);
  const [theme, direction] = themeByElement[element.id];
  const reading = [
    `일간은 ${chart.dayMaster.reading}(${chart.dayMaster.hanja})이에요. 전통 명리에서 ${chart.dayMaster.polarity}의 ${element.name}(${element.hanja})은 ${element.symbol}의 상징을 빌려 ${theme}을 떠올리게 해요. 이번 상담에서는 ${direction}을 점검하는 질문으로 읽을 수 있어요.`
  ];
  if (partner) {
    const other = elements.find(item => item.id === partner.dayMaster.element);
    reading.push(`상대의 일간은 ${partner.dayMaster.reading}(${partner.dayMaster.hanja}), 오행은 ${other.name}이에요. ${other.id === element.id ? '두 일간에서 같은 오행의 상징을 찾을 수 있으니, 서로 비슷하다고 느낀 장면을 살펴보세요.' : '두 일간의 오행이 다르니, 서로 다른 접근이 편안했던 때와 부딪혔던 때를 하나씩 떠올려 보세요.'}`);
  }
  if (reference) reading.push(`${reference.label}의 기준 간지는 ${reference.pillar}이에요. 고민을 돌아볼 시점으로 활용해 보세요.`);
  reading.push(...chart.limitations);
  return reading.join(' ');
}

function quote(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const chars = Array.from(clean);
  return '“' + chars.slice(0, 88).join('') + (chars.length > 88 ? '…' : '') + '”';
}

export function userFacts(answers) {
  if (!answers.length) return '대화에서 아직 확인한 상황이 없어요.';
  const initial = '처음 알려준 고민 ' + quote(answers[0]);
  if (answers.length === 1) return initial;
  return initial + ' · 마지막으로 알려준 답변 ' + quote(answers.at(-1));
}

export function demoTurn(topic, answers) {
  const turn = answers.length;
  const last = quote(answers.at(-1));
  const speaker = turn % 2 ? 'jade' : 'underworld';
  const openings = [
    `${last}군요. 좋아요, 오늘의 책갈피를 거기에 꽂아 둘게요.`,
    `좋아, ${last}. 명계 기록장은 한 줄이면 돼. 거기서 확인할 수 있는 일 하나만 보자.`,
    `${last}까지 들었어요. 제가 앞서 나가면 염라님이 잡아 주시니까, 오늘은 여기서 한 걸음만 떼요.`,
    `처음 꺼낸 얘기 옆에 ${last}도 적어 놨어. 확대해서 볼 부분이 생겼네.`,
    `아, ${last}. 찻잔 비울 동안 생각이 여기까지 왔네요.`,
    '여기까지 접수. 상제가 연장전 하자기 전에 정리해 줄게.'
  ];
  const prompts = [firstFollowup(topic, answers[0]), ...followups[topic.group].slice(1), ...closingQuestions];
  const next = prompts[turn - 1];
  const replies = [{ speaker, emotion: turn === 2 ? 'concern' : turn === 5 ? 'surprise' : 'neutral', text: openings[turn - 1] }];
  if (turn === 3) replies.push({ speaker: 'underworld', emotion: 'smile', text: '그래. 한 걸음만. 옆에서 상제가 뛰어도 따라 뛸 필요 없다.' });
  return {
    mode: 'demo',
    replies,
    question: next ? { speaker, text: next[0], options: next[1] } : null,
    summary: userFacts(answers)
  };
}

export function demoResult(topic, answers, chart, partner, reference) {
  const last = answers.at(-1);
  const anchor = last ? quote(last) + '라고 알려주셨지요. ' : '지금 마음이 어떤지 천천히 살펴봐도 괜찮아요. ';
  return {
    mode: 'demo',
    title: topic.label + ' 상담 정리',
    concern: userFacts(answers),
    traditional: traditionalInterpretation(chart, partner, reference),
    jade: anchor + comforts[topic.group],
    underworld: situationAdvice[conversationSubject(topic, answers.join(' '))] || actions[topic.group]
  };
}

export function demoQuestion(session, question) {
  const { chart, partner, reference } = session;
  const examples = [
    [/일간|일주/, () => `당신의 일간은 ${chart.dayMaster.reading}(${chart.dayMaster.hanja})이에요. 일간은 태어난 날의 천간이고, 일주는 그날의 천간과 지지를 함께 읽은 글자예요.`, '여덟 글자에서 어디부터 볼지 모르겠거든 일간부터 펼쳐 봐. 만세력에 표시해 뒀다.'],
    [/오행|기운|목화토금수/, () => `지금 표에 보이는 겉글자는 ${chart.elements.map(element => `${element.name} ${element.count}개`).join(', ')}예요.`, '숫자는 보이는 글자만 센 거야. 많고 적다는 이유 하나로 사람이나 운의 강약을 정할 수는 없어.'],
    [/시주|출생 ?시각|태어난 ?시간/, () => chart.birthTimeKnown ? `입력한 출생 시각으로 계산한 시주는 ${chart.pillars.find(pillar => pillar.id === 'hour').reading}이에요.` : '출생 시각이 미상이라 만세력의 시주를 비워 뒀어요. 확인되는 세 기둥으로 돌아볼 수 있어요.', '출생 시각을 나중에 알게 되면 그때 다시 펼쳐 봐. 기록에 있는 시각이면 돼.'],
    [/궁합|잘 맞/, () => partner ? `두 사람의 일간은 각각 ${chart.dayMaster.reading}, ${partner.dayMaster.reading}이에요. 사주에서 떠올린 상징을 두 사람이 겪었던 일에 비춰 볼 수 있어요.` : '지금은 내 만세력만 열려 있어요. 두 사람의 만세력을 함께 보려면 궁합에서 동의한 상대의 출생 정보도 넣어 주세요.', '궁합이 궁금하면 다투고 나서 둘이 어떻게 다시 말하는지도 봐. 글자만큼 실제 대화가 중요해.'],
    [/선톡|답장|읽씹|먼저.*연락|연락.*해도/, '먼저 연락하고 싶은 이유가 안부라면 “요즘 잘 지내요?”처럼 답을 재촉하지 않는 문장으로 시작해도 좋아요.', '연락을 원하지 않는다는 뜻을 이미 들었으면 그 경계는 지켜. 답장 속도 하나에 상대 마음 전부를 읽어 넣을 필요는 없어.'],
    [/재회|다시.*만나|상대.*생각|좋아하|속마음/, '상대의 마음을 사주로 확인할 수는 없어요. 다시 다가가고 싶은 마음과, 그 관계에서 달라졌으면 하는 일을 하나씩 적어 보세요.', '예전 문제를 둘이 얘기할 수 있는지부터 보자. 네가 혼자 고쳐야만 이어지는 관계인지도 따져 봐.'],
    [/이직|취업|퇴사|직장|승진/, '이직이나 퇴사 시기를 고민한다면, 새 직장에서 얻고 싶은 것 하나를 먼저 적어 보세요. 안정, 성장, 생활의 균형 중 무엇이 필요한지도요.', '조건은 공고, 면접, 계약서에서 확인해. 지금 자리에서 버티는 비용과 움직였을 때 감당할 여유를 나란히 적어 봐.'],
    [/재물|돈|투자|대출|수입/, '재물운이 궁금하다면 지금 내가 바꿀 수 있는 흐름부터 봐요. 한 달 수입과 꼭 나가는 비용을 적어 보면 여유가 어디에 있는지 보여요.', '투자나 대출은 실제 조건과 위험을 비교해서 결정해. 날짜 하나나 사주 오행 개수로 돈을 걸 필요는 없어.'],
    [/연애|애정|결혼|썸/, () => `${chart.dayMaster.reading} 일간의 전통적인 상징을, 내가 인연에서 중요하게 여기는 점을 돌아보는 데 써 보세요. 잘 맞는 사람을 찾고 싶다면 함께 있을 때 편안했던 순간부터 떠올려 봐요.`, '새 인연이 궁금하면 부담 없이 사람을 만날 자리 하나를 골라. 이미 만나는 사람이 있다면 둘이 같이 하고 싶은 작은 약속 하나부터 잡아 봐.'],
    [/언제|올해|이번\s*달|다음\s*달|오늘\s*운/, () => reference ? `지금 만세력에서 참고하는 시점은 ${reference.label}이고, 기준 간지는 ${reference.pillar}이에요. 그 시기에 무엇을 준비할지 돌아보는 데 쓸 수 있어요.` : '일이 풀리는 날짜를 콕 집기는 어려워요. 한 주나 한 달 중 내가 바꿀 수 있는 일정은 골라 볼 수 있어요.', '때가 오기만 기다리면 달력만 넘어가. 이번 주 안에 확인할 수 있는 일부터 하나 잡자.']
  ];
  const guide = examples.find(([match]) => match.test(question));
  const [jade, underworld] = guide ? guide.slice(1) : [
    '그 질문의 답을 지금 가진 만세력만으로 정하기는 어려워요. 마음에 걸리는 장면이 있다면 그때 실제로 있었던 일과 내가 바라는 일을 나눠 적어 볼 수 있어요.',
    actions[topics[session.topic].group]
  ];
  const replies = [
    { speaker: 'jade', emotion: 'concern', text: typeof jade === 'function' ? jade() : jade },
    { speaker: 'underworld', emotion: 'neutral', text: underworld }
  ];
  return { mode: 'demo', replies: session.opening.question?.speaker === 'underworld' ? replies.reverse() : replies, question: null, summary: '' };
}
