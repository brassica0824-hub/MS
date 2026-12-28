export const serviceName = '옥황상제와 염라대왕';

export const characters = {
  jade: { name: '옥황상제', realm: '선계', role: '마음을 살피는 다정한 시선' },
  underworld: { name: '염라대왕', realm: '명계', role: '현실을 짚어주는 선명한 시선' }
};

export const showSpeakers = { reading: 'underworld', question: 'jade' };
export const welcomeQuestions = {
  jade: '생년월일과 태어난 시간을 한 줄에 적어 주세요. 그대의 기질과 어떤 운을 살펴볼지 함께 펼쳐 볼게요.',
  underworld: '생년월일과 태어난 시간을 적어. 시간 모르겠으면 날짜만 적어도 돼.'
};

export const topicGroups = [
  { id: 'overview', label: '전체 사주', icon: '✦', topics: [
    { id: 'life', label: '종합 사주', prompt: '타고난 기질과 일, 돈, 관계의 흐름을 함께 살펴볼까요?' }
  ] },
  { id: 'love', label: '애정과 인연', icon: '♡', topics: [
    { id: 'love', label: '애정운', prompt: '연애에서 요즘 가장 마음이 가는 일은 무엇인가요?' },
    { id: 'flirt', label: '썸', prompt: '요즘 그 사람과 어떤 관계에 있고, 무엇이 가장 헷갈리나요?' },
    { id: 'reunion', label: '재회', prompt: '다시 연락하고 싶은 이유를 한 가지 꼽는다면 무엇인가요?' },
    { id: 'breakup', label: '이별', prompt: '이별을 떠올리면 지금 가장 마음에 남는 건 무엇인가요?' },
    { id: 'marriage', label: '결혼운', prompt: '결혼을 생각할 때 꼭 지키고 싶은 기준이 있나요?' },
    { id: 'compatibility', label: '궁합', prompt: '두 사람 사이에서 잘 통하는 점이나 자주 부딪히는 일이 있나요?' }
  ] },
  { id: 'work', label: '일과 재물', icon: '◇', topics: [
    { id: 'wealth', label: '재물운', prompt: '돈과 관련해 지금 가장 먼저 정리하고 싶은 일이 있나요?' },
    { id: 'work', label: '직업운', prompt: '요즘 일터에서 가장 신경 쓰이는 상황은 무엇인가요?' },
    { id: 'change', label: '이직', prompt: '지금 일과 다른 일자리 사이에서 가장 크게 고민되는 기준은 무엇인가요?' },
    { id: 'business', label: '사업운', prompt: '사업에서 지금 내리려는 결정이나 확인하고 싶은 것이 있나요?' }
  ] },
  { id: 'life', label: '생활과 관계', icon: '✦', topics: [
    { id: 'people', label: '대인관계운', prompt: '요즘 마음에 걸리는 사람이나 관계의 장면이 하나 있나요?' },
    { id: 'family', label: '가족', prompt: '가족에게 자주 삼켜 온 말이 있다면 무엇인가요?' },
    { id: 'health', label: '건강운', prompt: '일상에서 가장 먼저 챙기고 싶은 생활 습관이 있나요?' },
    { id: 'study', label: '학업·시험운', prompt: '요즘 배우거나 준비 중인 일이 있나요?' },
    { id: 'movement', label: '이동·변화운', prompt: '어떤 환경의 변화를 생각하고 있나요?' }
  ] },
  { id: 'time', label: '시기별 운세', icon: '☾', topics: [
    { id: 'year', label: '올해 운세', prompt: '올해 가장 공을 들이고 싶은 일은 무엇인가요?' },
    { id: 'month', label: '월별 운세', prompt: '이 달을 떠올리면 어떤 목표나 일정이 가장 먼저 생각나나요?' },
    { id: 'today', label: '오늘 운세', prompt: '오늘 가장 중요한 약속이나 결정을 하나 꼽는다면 무엇인가요?' },
    { id: 'free', label: '자유 질문', prompt: '마음에 있는 질문을 편하게 들려주시겠어요?' }
  ] }
];

export const topics = Object.fromEntries(topicGroups.flatMap(group =>
  group.topics.map(topic => [topic.id, { ...topic, group: group.id === 'overview' ? 'life' : group.id }])
));

export const zones = [
  ['Asia/Seoul', '한국 · 서울'], ['Asia/Tokyo', '일본 · 도쿄'],
  ['Asia/Shanghai', '중국 · 상하이'], ['Asia/Hong_Kong', '홍콩'],
  ['Asia/Taipei', '대만 · 타이베이'], ['Asia/Singapore', '싱가포르'],
  ['Asia/Bangkok', '태국 · 방콕'], ['Asia/Ho_Chi_Minh', '베트남 · 호찌민'],
  ['America/Los_Angeles', '미국 서부 · 로스앤젤레스'],
  ['America/Chicago', '미국 중부 · 시카고'],
  ['America/New_York', '미국 동부 · 뉴욕'], ['Pacific/Honolulu', '하와이'],
  ['America/Vancouver', '캐나다 서부 · 밴쿠버'], ['America/Toronto', '캐나다 동부 · 토론토'],
  ['Europe/London', '영국 · 런던'], ['Europe/Paris', '프랑스 · 파리'],
  ['Europe/Berlin', '독일 · 베를린'], ['Australia/Sydney', '호주 · 시드니'],
  ['Pacific/Auckland', '뉴질랜드 · 오클랜드']
];

export const demoBirth = { calendar: 'solar', birthDate: '1995-05-16', birthTime: '14:30', leap: false, zone: 'Asia/Seoul' };
