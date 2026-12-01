import { calculateFourPillars, solarToLunar, lunarToSolar } from 'manseryeok';
import { resolveChart } from './vendor/ganji.js';
import { makeGwae } from './vendor/calc.js';
import verses from './vendor/tojeong_144.json' with { type: 'json' };

export const ELEMENTS = ['목', '화', '토', '금', '수'];
export const ELEMENT_INFO = {
  목: { hanja: '木', theme: '성장과 방향', className: 'wood' },
  화: { hanja: '火', theme: '표현과 활력', className: 'fire' },
  토: { hanja: '土', theme: '안정과 실행', className: 'earth' },
  금: { hanja: '金', theme: '판단과 기준', className: 'metal' },
  수: { hanja: '水', theme: '관찰과 유연함', className: 'water' },
};

const STEMS = '갑을병정무기경신임계';
const BRANCHES = '자축인묘진사오미신유술해';
const STEM_HANJA = '甲乙丙丁戊己庚辛壬癸';
const BRANCH_HANJA = '子丑寅卯辰巳午未申酉戌亥';
const branchElements = '수토목목토화화토금금토수';
const seoulDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
});

export const todayInSeoul = (now = new Date()) => seoulDate.format(now);
export const parseDate = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
};
export const pad = (value) => String(value).padStart(2, '0');
export const koreanDate = ({ year, month, day }) => `${year}년 ${month}월 ${day}일`;

export function shiftDate(date, days) {
  const { year, month, day } = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function stemElement(stem) {
  return ELEMENTS[Math.floor(STEMS.indexOf(stem) / 2)];
}

function addCalendarTime(date, years, months, days) {
  const target = new Date(Date.UTC(date.year + years, date.month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.day, lastDay) + days);
  return target.toISOString().slice(0, 10);
}

export function calculateProfile(profile) {
  const { year, month, day, hour, minute, gender, calendar, leap = false } = profile;
  if (![year, month, day, hour, minute].every(Number.isInteger) ||
      year < 1900 || year > 2049 || month < 1 || month > 12 || day < 1 || day > 31 ||
      hour < 0 || hour > 23 || minute < 0 || minute > 59 ||
      !['male', 'female'].includes(gender) || !['solar', 'lunar'].includes(calendar)) {
    throw new RangeError('1900–2049년 사이의 생년월일과 출생 시각을 확인해 주세요.');
  }

  let result;
  let solar;
  let lunar;
  try {
    solar = calendar === 'lunar' ? lunarToSolar(year, month, day, leap) : { year, month, day };
    lunar = solarToLunar(solar.year, solar.month, solar.day);
    result = calculateFourPillars({ ...solar, hour, minute, gender, dayBoundary: 'midnight' });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new RangeError('달력에 있는 날짜인지, 음력인 경우 윤달 여부가 맞는지 확인해 주세요.');
  }

  const hanja = result.toHanjaObject();
  const pillars = ['hour', 'day', 'month', 'year'].map((key) => ({
    key,
    names: hanja[key].korean,
    hanja: hanja[key].hanja,
    ...result[`${key}Element`],
    tenGods: result.tenGods[key],
  }));
  const elementCounts = Object.fromEntries(ELEMENTS.map((element) => [element, 0]));
  for (const pillar of pillars) {
    elementCounts[pillar.stem]++;
    elementCounts[pillar.branch]++;
  }

  const luck = result.luckPillars;
  const cycles = luck.pillars.map(({ age, pillar, korean }, index) => {
    const { heavenlyStem, earthlyBranch } = pillar;
    return {
      age,
      korean,
      hanja: STEM_HANJA[STEMS.indexOf(heavenlyStem)] + BRANCH_HANJA[BRANCHES.indexOf(earthlyBranch)],
      stem: stemElement(heavenlyStem),
      branch: branchElements[BRANCHES.indexOf(earthlyBranch)],
      start: addCalendarTime(solar, luck.startYears + index * 10, luck.startMonths, luck.startDays),
      end: addCalendarTime(solar, luck.startYears + (index + 1) * 10, luck.startMonths, luck.startDays),
    };
  });
  const dayPillar = pillars.find((pillar) => pillar.key === 'day');
  return { profile, solar, lunar, pillars, dayPillar, elementCounts, luck, cycles };
}

export function annualFortune(lunar, year) {
  if (!Number.isInteger(year) || year < lunar.year || year < 1900 || year > 2049) {
    throw new RangeError('출생한 음력 해부터 2049년까지 조회할 수 있습니다.');
  }
  const chart = resolveChart(lunar, year);
  const { code, sang, jung, ha } = makeGwae({
    koreanAge: chart.koreanAge,
    taeseValue: chart.taese.value,
    monthDays: chart.monthDays,
    wolgeonValue: chart.wolgeon.value,
    birthDay: chart.birthDay,
    iljinValue: chart.iljin.value,
  });
  return { ...verses[code], sang, jung, ha, chart };
}

const STEM_READINGS = {
  갑: ['큰 나무처럼 방향을 잡는 힘', '큰 나무를 상징하는 갑목은 목표를 세우고 시간에 걸쳐 키워 나가는 태도로 읽습니다. 시작할 때 방향이 분명하면 강점이 드러나고, 상황이 바뀌었을 때 계획에 여지를 두면 힘을 덜 소모할 수 있습니다.'],
  을: ['유연하게 길을 찾는 힘', '풀과 덩굴을 상징하는 을목은 조건 속에서 성장할 길을 찾아가는 태도로 읽습니다. 주변의 도움을 활용하되 필요한 기준은 스스로 정해 보세요.'],
  병: ['주변을 밝히는 표현력', '태양을 상징하는 병화는 생각을 드러내고 활기를 나누는 태도로 읽습니다. 속도를 점검하며 표현할 때 에너지를 오래 쓸 수 있습니다.'],
  정: ['작은 불빛을 지키는 집중력', '등불을 상징하는 정화는 필요한 곳에 주의를 모으는 태도로 읽습니다. 혼자 품고 있는 생각을 알맞은 때에 전해 보세요.'],
  무: ['한 자리를 지키는 든든함', '산과 터를 상징하는 무토는 기반을 만들고 약속을 지키는 태도로 읽습니다. 변화에 대비해 작은 실험을 해 두면 안정감에도 도움이 됩니다.'],
  기: ['환경을 돌보는 실용성', '밭을 상징하는 기토는 자원을 살피고 가꾸는 태도로 읽습니다. 맡을 일과 나눌 일을 구분하면 세심함을 더 오래 유지할 수 있습니다.'],
  경: ['복잡한 것을 정리하는 결단', '단단한 쇠를 상징하는 경금은 기준을 세워 중요한 것을 고르는 태도로 읽습니다. 결론을 내기 전에 상대가 보는 기준도 들어 보세요.'],
  신: ['작은 차이를 알아보는 감각', '보석을 상징하는 신금은 디테일을 살리고 품질을 다듬는 태도로 읽습니다. 완성 기준을 시작 전에 정하면 집중력을 지키기 좋습니다.'],
  임: ['넓게 보고 흐름을 바꾸는 힘', '큰 물을 상징하는 임수는 서로 다른 정보와 가능성을 연결하는 태도로 읽습니다. 여러 선택지 중 하나를 작게 실행해 보세요.'],
  계: ['잔잔하게 스며드는 관찰력', '이슬과 비를 상징하는 계수는 미묘한 변화에 귀 기울이는 태도로 읽습니다. 관찰한 내용을 기록하고 필요한 만큼 말로 표현해 보세요.'],
};

const THEMES = {
  비겁: {
    title: '내 페이스를 정하는 날',
    wealth: '모임 비용이나 공동 지출이 있다면 부담할 몫을 먼저 정해 보세요. 정산 날짜까지 맞춰 두면 나중에 다시 확인할 일이 줄어듭니다.',
    work: '함께 진행하는 일이라면 내가 맡을 부분부터 정리해 보세요. 서로 겹치는 업무를 확인한 뒤 우선순위를 맞추면 집중하기 쉽습니다.',
    jobChange: '이직을 생각 중이라면 지금 일에서 지키고 싶은 조건을 적어 보세요. 동료의 선택과 별개로 내 기준에서 공고 한 곳을 비교해 볼 만합니다.',
    love: '함께 보내고 싶은 시간과 혼자 쉬고 싶은 시간을 구체적으로 말해 보세요. 새로 만나는 사람에게도 편안한 속도를 먼저 전해 보세요.',
    relationships: '의견이 갈리는 자리에서는 각자 중요하게 보는 기준을 들어 보세요. 서로 동의하는 부분부터 확인하면 이야기를 이어가기 쉽습니다.',
    wellness: '일정을 채우기 전에 쉬는 시간을 한 번 먼저 잡아 보세요. 많이 앉아 있었다면 중간에 잠시 일어나 몸을 움직여 보세요.',
  },
  식상: {
    title: '생각을 밖으로 꺼내는 날',
    wealth: '마음에 든 물건은 장바구니에 담아 두고, 배송비까지 합친 금액을 확인해 보세요. 당장 필요한 이유가 떠오르는지 잠시 시간을 두면 고르기 쉽습니다.',
    work: '머릿속에 있던 아이디어를 한 페이지 초안으로 만들어 보세요. 완성하기 전에 동료에게 구체적인 질문 하나로 의견을 받아 볼 만합니다.',
    jobChange: '최근 성과 한 가지를 이력서에 적어 보세요. 맡은 일, 내가 한 선택, 달라진 결과를 순서대로 쓰면 지원서나 면접에서 쓰기 좋습니다.',
    love: '상대에게 고마웠던 장면을 한 가지 골라 전해 보세요. 관심 있는 사람이 있다면 같이 해 보고 싶은 활동 하나를 가볍게 제안해 보세요.',
    relationships: '어려운 이야기는 핵심을 한 문장으로 먼저 전해 보세요. 상대가 어떻게 이해했는지 확인할 시간을 두면 대화가 또렷해집니다.',
    wellness: '집중할 일이 많다면 화면을 벗어나는 짧은 틈을 만들어 보세요. 여유가 되는 시간에 가볍게 걸으며 머리를 식혀 보세요.',
  },
  재성: {
    title: '눈에 보이는 결과를 챙기는 날',
    wealth: '예정된 결제와 받을 돈을 한곳에 적어 보세요. 앞으로 며칠간 쓸 금액을 먼저 빼 두면 오늘 사용할 범위가 분명해집니다.',
    work: '미뤄 둔 일 하나를 골라 완료 기준부터 정해 보세요. 끝낸 결과를 짧게 공유하면 다음 사람이 이어받기 쉽습니다.',
    jobChange: '관심 공고가 있다면 예상 급여, 통근 시간, 실제 맡을 일을 나란히 적어 보세요. 지원 전에 확인할 항목 하나를 담당자에게 물어볼 수 있습니다.',
    love: '만남을 약속했다면 시간과 장소를 먼저 정해 보세요. 익숙한 관계에서는 함께 미뤄 둔 작은 약속 하나를 챙기는 것도 좋겠습니다.',
    relationships: '도움이 필요할 때는 부탁할 일과 필요한 날짜를 함께 말해 보세요. 전에 도움받은 일이 있다면 결과를 알려 주는 것도 좋겠습니다.',
    wellness: '바쁜 시간대가 예상된다면 식사와 휴식부터 일정에 표시해 보세요. 여유가 적은 날에는 손쉽게 챙길 수 있는 식사도 미리 정해 두면 편합니다.',
  },
  관성: {
    title: '기준과 약속을 다시 보는 날',
    wealth: '결제나 계약을 앞뒀다면 총액과 취소 기한을 함께 확인해 보세요. 자동 연장이나 추가 비용이 있는지도 살펴볼 만합니다.',
    work: '마감일과 책임 범위를 다시 확인해 보세요. 요청이 모호하면 상대에게 필요한 결과물의 형태와 우선순위를 물어보세요.',
    jobChange: '제안을 받았다면 보상, 근무 조건, 입사일을 서면으로 확인해 보세요. 현 직장의 퇴사 통보 일정과 맞는지도 짚어 볼 만합니다.',
    love: '관계에서 원하는 것이 달라 보이면 서로의 기대를 차분하게 확인해 보세요. 새로 만나는 사람과도 불편한 점을 구체적으로 이야기해 보세요.',
    relationships: '부탁을 받으면 내가 도울 수 있는 범위와 시간을 먼저 말해 보세요. 어려운 부분은 미리 알려야 상대도 일정을 조정할 수 있습니다.',
    wellness: '긴장되는 일정이 이어진다면 다음 일로 넘어가기 전에 잠깐 호흡을 고르세요. 가능하면 알림을 잠시 끄고 집중하는 시간을 구분해 보세요.',
  },
  인성: {
    title: '채우고 정리하는 날',
    wealth: '고정비나 구독 내역에서 실제로 쓰는 서비스를 확인해 보세요. 다음 청구일에 알림을 넣어 두면 갱신 여부를 차분히 정할 수 있습니다.',
    work: '자료를 찾는 시간과 정리하는 시간을 나눠 보세요. 핵심 세 줄만 남겨도 내일 다시 일을 시작할 때 도움이 됩니다.',
    jobChange: '관심 있는 직무의 공고 몇 개에서 반복되는 요구 역량을 찾아보세요. 그중 이미 갖춘 역량과 보완할 역량을 한 가지씩 적어 두면 준비가 구체화됩니다.',
    love: '마음을 서둘러 정리하기보다 편안했던 대화가 어떤 내용이었는지 떠올려 보세요. 상대에게는 먼저 듣고 싶은 이야기를 가볍게 물어보세요.',
    relationships: '조언이 필요하다면 믿는 사람에게 상황과 듣고 싶은 의견을 함께 전해 보세요. 의견을 들은 뒤에는 내 상황에 맞는 부분을 골라 보세요.',
    wellness: '늦은 일정 하나를 덜어 익숙한 취침 시간을 확보해 보세요. 내일 할 일은 짧게 적어 두면 잠들기 전에 여러 번 되짚을 필요가 줄어듭니다.',
  },
};

function relation(from, to) {
  const offset = (ELEMENTS.indexOf(to) - ELEMENTS.indexOf(from) + 5) % 5;
  return ['비겁', '식상', '재성', '관성', '인성'][offset];
}

export function readingFor(chart) {
  const { dayPillar, elementCounts, pillars } = chart;
  const [title, description] = STEM_READINGS[dayPillar.names[0]];
  const max = Math.max(...Object.values(elementCounts));
  const strongest = ELEMENTS.filter((element) => elementCounts[element] === max).join('·');
  const month = pillars.find((pillar) => pillar.key === 'month');
  return {
    title,
    description,
    balance: `표면 오행은 ${strongest}(${max}개)가 가장 많이 보입니다. ${ELEMENT_INFO[strongest.split('·')[0]].theme}이라는 관점에서 요즘 에너지를 쓰는 방식에 비춰 볼 수 있습니다.`,
    work: `월주의 천간 ${month.names[0]}(${month.hanja[0]})은 일간에 대해 ${month.tenGods.stem}입니다. 월주의 십신은 사회적 역할과 일을 풀어가는 방식을 살피는 단서로 씁니다.`,
  };
}

export function dailyFortune(chart, date) {
  const { year, month, day } = parseDate(date);
  const daily = calculateFourPillars({ year, month, day, hour: 12, minute: 0 });
  const stemRelation = relation(chart.dayPillar.stem, daily.dayElement.stem);
  const branchRelation = relation(chart.dayPillar.stem, daily.dayElement.branch);
  const stemTheme = THEMES[stemRelation];
  const branchTheme = THEMES[branchRelation];
  return {
    title: stemTheme.title,
    ganji: daily.dayString,
    hanja: daily.dayHanja,
    relations: { stem: stemRelation, branch: branchRelation },
    summary: `내 일간 ${chart.dayPillar.names[0]}(${chart.dayPillar.hanja[0]})을 기준으로 ${daily.dayString}일(${daily.dayHanja})의 천간은 ${stemRelation}, 지지는 ${branchRelation}에 해당합니다.`,
    categories: [
      { key: 'wealth', label: '재물운', description: branchTheme.wealth },
      { key: 'work', label: '직업운', description: stemTheme.work },
      { key: 'job-change', label: '이직운', description: branchTheme.jobChange },
      { key: 'love', label: '애정운', description: stemTheme.love },
      { key: 'relationships', label: '대인관계운', description: stemTheme.relationships },
      { key: 'wellness', label: '건강·생활운', description: branchTheme.wellness },
    ],
    date,
  };
}
