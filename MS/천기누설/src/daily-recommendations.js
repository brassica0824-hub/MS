import { dailyFortune, ELEMENTS, ELEMENT_INFO, parseDate, shiftDate } from './calendar.js';

const applicationGuides = {
  submit: {
    title: '제출하기 좋은 날',
    description: '가다듬어 둔 경험과 성과를 내보일 만하구나. 지원 요건과 첨부 파일을 살핀 뒤 이력서를 보내어라.',
  },
  review: {
    title: '제출 조건을 점검할 날',
    description: '공고의 마감과 자격, 첨부 양식을 먼저 살펴라. 마감이 가까운 공고는 정해진 때에 맞춰 보내어라.',
  },
  prepare: {
    title: '지원서를 다듬기 좋은 날',
    description: '공고 하나를 골라 그곳이 바라는 재주와 최근 네가 해낸 일을 이어 보아라. 마감이 가까우면 정해진 때에 맞춰 보내어라.',
  },
};

const meals = {
  목: { color: '푸른색', dishes: ['시금치·두부 비빔밥', '오이와 아보카도 샐러드', '브로콜리와 닭고기 볶음'] },
  화: { color: '붉은색', dishes: ['토마토 달걀볶음', '파프리카 닭고기 볶음', '토마토 채소수프'] },
  토: { color: '노란색', dishes: ['단호박과 현미밥', '고구마와 플레인 요구르트', '옥수수·달걀 샐러드'] },
  금: { color: '흰색', dishes: ['두부와 무를 넣은 맑은국', '배와 플레인 요구르트', '흰콩·감자 수프'] },
  수: { color: '검은색', dishes: ['김과 검은콩밥', '검은깨 두부무침과 밥', '흑미밥과 미역국'] },
};

function applicationLevel({ relations }) {
  if (relations.stem === '식상' || relations.stem === '재성') return 'submit';
  if (relations.stem === '관성' || relations.branch === '관성') return 'review';
  return 'prepare';
}

function meetingGuide({ relations }) {
  if (relations.stem === '식상' || relations.branch === '비겁') {
    return {
      title: '새 인연에 열린 날',
      description: '취미 모임이나 지인과의 약속에서 가볍게 인사를 건네어라. 함께 즐기는 것을 하나 찾으면 말문을 열기 좋겠구나.',
    };
  }
  if (relations.stem === '재성' || relations.stem === '관성') {
    return {
      title: '만남의 기회를 만들어 볼 날',
      description: '소개 자리나 함께 즐길 모임을 하나 골라 보아라. 낯선 인연과는 대화가 편안한지 살피며 걸음을 맞추어라.',
    };
  }
  return {
    title: '가벼운 대화부터 시작할 날',
    description: '편히 말할 수 있는 이에게 안부를 건네어라. 새로운 인연을 재촉하기보다 이야기 나누기 좋은 자리를 살펴라.',
  };
}

export function dailyRecommendations(chart, fortune, lastDate) {
  const dates = [];
  for (let offset = 0; offset < 14 && dates.length < 3; offset++) {
    const date = shiftDate(fortune.date, offset);
    if (date > lastDate) break;
    const candidate = offset === 0 ? fortune : dailyFortune(chart, date);
    if (applicationLevel(candidate) === 'submit') dates.push(date);
  }

  const minCount = Math.min(...Object.values(chart.elementCounts));
  const leastVisible = ELEMENTS.filter(element => chart.elementCounts[element] === minCount);
  const { day } = parseDate(fortune.date);
  const index = day - 1;
  const element = leastVisible[index % leastVisible.length];
  const { color, dishes } = meals[element];

  return {
    application: { ...applicationGuides[applicationLevel(fortune)], dates },
    food: {
      title: dishes[index % dishes.length],
      description: `사주 겉글자에서 적게 보이는 ${element}(${ELEMENT_INFO[element].hanja})의 빛깔은 ${color}이니라. 그 빛깔을 담은 한 끼를 골라 보았느니라.`,
    },
    meeting: meetingGuide(fortune),
  };
}
