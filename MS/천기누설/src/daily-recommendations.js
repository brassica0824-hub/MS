import { dailyFortune, ELEMENTS, ELEMENT_INFO, parseDate, shiftDate } from './calendar.js';

const applicationGuides = {
  submit: {
    title: '제출하기 좋은 날',
    description: '준비한 경험을 보여 주거나 마무리한 결과를 전하는 흐름이에요. 지원 요건과 첨부 파일을 확인했다면 이력서를 보내 보세요.',
  },
  review: {
    title: '제출 조건을 점검할 날',
    description: '공고의 마감 시간, 자격 요건, 첨부 양식을 먼저 확인해 보세요. 마감이 가까운 공고는 일정에 맞춰 제출하세요.',
  },
  prepare: {
    title: '지원서를 다듬기 좋은 날',
    description: '지원 공고 하나를 골라 요구 역량과 최근 성과를 연결해 보세요. 마감이 가까운 공고는 일정에 맞춰 제출하세요.',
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
      description: '취미 모임이나 지인과의 약속에서 먼저 인사를 건네 보세요. 상대와 공통 관심사를 찾아 짧은 질문으로 대화를 이어가 볼 만합니다.',
    };
  }
  if (relations.stem === '재성' || relations.stem === '관성') {
    return {
      title: '만남의 기회를 만들어 볼 날',
      description: '지인 소개나 공통 관심사가 있는 자리를 하나 골라 보세요. 새로 만난 사람과는 대화가 편안한지 살피며 속도를 맞춰 보세요.',
    };
  }
  return {
    title: '가벼운 대화부터 시작할 날',
    description: '익숙한 모임이나 편하게 연락할 수 있는 사람에게 안부를 건네 보세요. 서로에게 편한 주제를 찾는 데 시간을 써도 좋겠습니다.',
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
      description: `사주 겉글자에서 적게 보이는 ${element}(${ELEMENT_INFO[element].hanja})에 해당하는 색은 ${color}이에요. 그 색의 식재료로 메뉴를 골랐어요.`,
    },
    meeting: meetingGuide(fortune),
  };
}
