import { dailyFortune, ELEMENTS, ELEMENT_INFO, parseDate, shiftDate } from './calendar.js';

const applicationGuides = {
  submit: {
    title: '제출하기 좋은 날',
    description: '준비한 이력서가 있다면 오늘 보내 봐도 좋아요. 지원할 수 있는 조건인지, 요청한 파일이 모두 붙어 있는지만 한 번 더 확인해 주세요.',
  },
  review: {
    title: '제출 조건을 점검할 날',
    description: '마감일과 지원 자격, 함께 보내야 할 파일부터 확인해 보세요. 마감이 가까우면 추천 날짜를 기다리지 말고 정해진 시간 안에 보내 주세요.',
  },
  prepare: {
    title: '지원서를 다듬기 좋은 날',
    description: '관심 있는 공고 하나를 골라 보세요. 그곳에서 찾는 기술과 내가 최근에 해낸 일을 연결해서 한 줄만 더 써 봐요. 다듬을 시간이 부족하면 마감일을 먼저 챙겨 주세요.',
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
      title: '새 모임에서 먼저 인사해 보기 좋은 날',
      description: '취미 모임이나 친구와의 약속에서 가볍게 인사해 보세요. 둘 다 좋아하는 음식이나 취미를 찾으면 대화가 한결 쉬워요.',
    };
  }
  if (relations.stem === '재성' || relations.stem === '관성') {
    return {
      title: '소개나 관심 있는 모임을 찾아보기 좋은 날',
      description: '소개를 부탁하거나 관심 있는 모임 하나를 골라 봐도 좋아요. 처음 만난 사람과는 둘 다 편하게 얘기할 수 있는지부터 살펴봐요.',
    };
  }
  return {
    title: '가벼운 대화부터 시작할 날',
    description: '편하게 이야기할 수 있는 사람에게 안부를 건네 보세요. 새 사람과도 좋은 대화 한 번이면 충분해요.',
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
      description: `사주의 여덟 글자에서 적게 나오는 ${element}(${ELEMENT_INFO[element].hanja})은 전통에서 ${color}에 빗대요. 그 색이 들어간 재료로 한 끼를 골라 봤어요.`,
    },
    meeting: meetingGuide(fortune),
  };
}
