import { calculateFourPillars, getBranchTenGod, getTenGod, solarToLunar, lunarToSolar } from 'manseryeok';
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
export const lunarMonthStart = (year, month) => lunarToSolar(year, month, 1, false);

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
      tenGods: {
        stem: getTenGod(result.day.heavenlyStem, heavenlyStem),
        branch: getBranchTenGod(result.day.heavenlyStem, earthlyBranch),
      },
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
  갑: ['큰 나무처럼 방향을 잡는 힘', '갑목은 뿌리내린 큰 나무와 같으니 목표를 정해 오래 기르는 힘으로 읽느니라. 처음에는 나아갈 방향을 밝히고, 바람이 바뀌거든 가지를 조금 틀어 힘을 아껴라.'],
  을: ['유연하게 길을 찾는 힘', '을목은 풀과 덩굴 같으니 주어진 조건에서도 자랄 곳을 찾는구나. 기대어 자랄 곳을 살피되 어디로 뻗을지는 스스로 정하여라.'],
  병: ['주변을 밝히는 표현력', '병화는 햇빛과 같으니 생각을 꺼내고 활기를 나누는 힘으로 읽느니라. 말과 행동을 앞세우기 전에 곁의 속도도 살펴라.'],
  정: ['작은 불빛을 지키는 집중력', '정화는 어둠 속의 등불이니 중요한 한곳에 마음을 모으는 힘이로다. 홀로 품어 온 생각도 알맞은 때에 건네어라.'],
  무: ['한 자리를 지키는 든든함', '무토는 산과 넓은 터 같으니 기반을 세우고 약속을 지키는 힘으로 보는구나. 터를 지키면서도 작은 변화를 시험할 자리는 남겨 두어라.'],
  기: ['환경을 돌보는 실용성', '기토는 가꾸는 밭과 같으니 가진 것을 살피고 돌보는 재주로다. 홀로 맡을 일과 나눌 일을 가려 오래 지킬 힘을 남겨라.'],
  경: ['복잡한 것을 정리하는 결단', '경금은 단단한 쇠와 같으니 기준을 세워 중요한 것을 고르는 힘으로 보이는구나. 결론을 내리기 전에 다른 이가 지키려는 것도 들어 보아라.'],
  신: ['작은 차이를 알아보는 감각', '신금은 다듬은 보석과 같으니 작은 차이를 알아보고 완성도를 높이는 힘이로다. 어디까지 손질할지 처음에 정해 두어라.'],
  임: ['넓게 보고 흐름을 바꾸는 힘', '임수는 큰 물과 같으니 여러 갈래의 소식과 가능성을 잇는구나. 넓게 보았다면 물길 하나를 골라 작게 흘려 보내어라.'],
  계: ['잔잔하게 스며드는 관찰력', '계수는 이슬과 비 같으니 미묘한 변화에 귀 기울이는 힘으로 읽느니라. 관찰한 일을 적어 두고 때가 오거든 필요한 말만 전하여라.'],
};

const THEMES = {
  비겁: {
    title: '내 페이스를 정하는 날',
    overview: '남이 내딛는 걸음에 네 속도를 빼앗기지 마라. 스스로 지킬 약속 하나를 정하면 하루의 중심을 잡기 좋겠구나.',
    wealth: '여럿이 함께 쓸 돈이 있거든 각자의 몫부터 밝혀라. 정산 날짜까지 맞춰 두면 뒤에 다시 물을 일이 줄어드느니라.',
    work: '함께하는 일에서는 네가 맡을 몫부터 가려라. 겹치는 일을 확인하고 무엇을 먼저 끝낼지 뜻을 맞추어라.',
    jobChange: '옮길 자리를 헤아리고 있다면 지금 일에서 지킬 조건부터 적어라. 남이 고른 곳에 마음을 빼앗기지 말고 공고 한 곳을 네 기준에 비추어라.',
    love: '함께할 시간과 혼자 쉬고 싶은 때를 분명히 말하여라. 새로 만나는 이와도 서로 편한 속도부터 살피는 게 좋겠구나.',
    relationships: '뜻이 갈리면 서로 무엇을 중요하게 보는지 들어라. 같은 생각인 대목에서부터 말문을 열어라.',
    wellness: '일정을 채우기 전에 쉬는 때를 먼저 남겨 두어라. 오래 앉았거든 잠시 일어나 몸을 움직여라.',
  },
  식상: {
    title: '생각을 밖으로 꺼내는 날',
    overview: '품고만 있던 생각에 모양을 주어라. 작은 초안이라도 세상에 내놓으면 어디를 더 다듬을지 보이는 법이니라.',
    wealth: '마음에 든 물건은 잠시 담아만 두고, 배송비까지 헤아려라. 한숨 돌린 뒤에도 쓸 곳이 선명하거든 골라도 늦지 않느니라.',
    work: '머릿속에 둔 생각을 한 장의 초안에 옮겨라. 마무리하기 전에 동료에게 궁금한 한 대목을 골라 물어라.',
    jobChange: '최근 거둔 성과 하나를 이력서에 적어라. 맡은 일, 네가 내린 결정, 달라진 결과를 차례대로 정리하여라.',
    love: '마음에 남은 고마움 하나를 말로 건네어라. 관심 있는 이에게는 함께해 보고 싶은 일 하나를 가볍게 꺼내도 좋겠구나.',
    relationships: '어려운 이야기는 요점 한 문장부터 건네어라. 상대가 어떤 뜻으로 받아들였는지 되묻고 기다려 주어라.',
    wellness: '집중할 일이 겹치면 잠깐이라도 화면을 멀리하여라. 틈이 나거든 가볍게 걸으며 생각을 내려놓아라.',
  },
  재성: {
    title: '눈에 보이는 결과를 챙기는 날',
    overview: '열어 둔 일을 돌아보고 한 가지에 마침표를 찍어라. 무엇을 끝내고 무엇을 남겼는지 적어 두면 다음 걸음이 보일 것이니라.',
    wealth: '나갈 돈과 받을 돈을 한곳에 적어라. 며칠 안에 쓸 몫을 먼저 떼어 두어야 오늘 쓸 범위가 드러나느니라.',
    work: '미룬 일 하나를 골라 어디까지 해야 끝인지 정하여라. 마친 일은 다음 사람이 이어받을 수 있게 짧게 알려 주어라.',
    jobChange: '마음에 둔 일자리가 있거든 급여, 통근 시간, 맡을 일을 나란히 적어라. 지원하기 전에 모호한 조건 하나를 물어 보아라.',
    love: '만나기로 했다면 때와 자리를 정하여라. 오래 함께한 사이에는 미뤄 둔 작은 약속을 챙기는 것도 좋겠구나.',
    relationships: '부탁을 하거든 무엇이 언제까지 필요한지 함께 전하여라. 전에 도움받은 일이 있다면 어찌 되었는지도 알려라.',
    wellness: '바빠질 시간이 보이면 식사와 쉼부터 달력에 써 두어라. 손쉽게 챙길 한 끼를 정해 두면 허둥댈 일이 줄어드느니라.',
  },
  관성: {
    title: '기준과 약속을 다시 보는 날',
    overview: '약속과 기준을 고쳐 읽어라. 무엇을 언제까지 해낼지 또렷하게 말하는 데서 하루가 풀리는구나.',
    wealth: '결제나 계약이 앞에 있거든 총액과 취소 기한을 함께 살펴라. 자동으로 연장되는지 더 낼 돈이 있는지도 헤아려라.',
    work: '마감과 책임의 범위를 다시 짚어라. 부탁받은 일이 모호하거든 어떤 결과가 먼저 필요한지 물어라.',
    jobChange: '새 제안을 받았다면 보상, 근무 조건, 입사일을 글로 확인하여라. 지금 자리에서 물러날 일정과 겹치지 않는지도 보아라.',
    love: '바라는 바가 달라 보이거든 서로의 뜻을 차분히 물어라. 새로 만나는 이에게도 불편했던 대목을 알기 쉽게 말하여라.',
    relationships: '부탁을 받으면 도울 수 있는 몫과 시간을 먼저 밝혀라. 어려운 부분을 일찍 전하면 상대도 때를 옮길 수 있느니라.',
    wellness: '긴장되는 일정 사이에 잠시 숨을 고르거라. 집중해야 할 때에는 알림을 잠시 거두어라.',
  },
  인성: {
    title: '채우고 정리하는 날',
    overview: '앞서 나가기 전에 안으로 쌓인 것을 살펴라. 배운 것 한 가지를 정리하고 쉴 때를 지키면 다음 일에 힘이 붙느니라.',
    wealth: '달마다 나가는 돈 가운데 실제로 쓰는 것을 가려라. 갱신일을 적어 두면 계속 쓸지 차분히 정할 수 있느니라.',
    work: '자료를 모으는 때와 정리하는 때를 나누어라. 요점 세 줄을 남겨 두면 다시 시작할 때 헤맬 일이 줄어드느니라.',
    jobChange: '마음에 둔 직무 공고들에서 거듭 요구하는 재주를 찾아라. 이미 해 본 것과 더 익힐 것을 하나씩 적어 보아라.',
    love: '마음을 서둘러 단정하지 말거라. 어떤 대화가 서로를 편안하게 했는지 떠올리고, 상대가 하고 싶은 이야기부터 물어라.',
    relationships: '조언이 필요하거든 믿는 이에게 처지와 궁금한 점을 함께 일러라. 들은 말 가운데 네 사정에 맞는 것을 가려 받아라.',
    wellness: '늦은 일정 하나를 덜어 평소 잠드는 때를 지켜라. 내일 할 일을 짧게 적어 두고 밤에는 마음을 쉬게 하여라.',
  },
};

export function elementRelation(from, to) {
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
    balance: `겉글자에서 가장 많이 보이는 오행은 ${strongest}(${max}개)로구나. ${strongest.split('·').map((element) => ELEMENT_INFO[element].theme).join(', ')}이라는 관점에 네가 힘을 쓰는 방식을 비추어 보아라.`,
    work: `월주의 천간 ${month.names[0]}(${month.hanja[0]})은 일간에 견주어 ${month.tenGods.stem}이니라. 월주의 십신은 사람들과 일하며 어떤 역할을 맡는지 살피는 단서로 삼아라.`,
  };
}

export function dailyFortune(chart, date) {
  const { year, month, day } = parseDate(date);
  const daily = calculateFourPillars({ year, month, day, hour: 12, minute: 0 });
  const stemRelation = elementRelation(chart.dayPillar.stem, daily.dayElement.stem);
  const branchRelation = elementRelation(chart.dayPillar.stem, daily.dayElement.branch);
  const stemTheme = THEMES[stemRelation];
  const branchTheme = THEMES[branchRelation];
  const dayMaster = chart.dayPillar.names[0];
  const tenGods = {
    stem: getTenGod(dayMaster, daily.day.heavenlyStem),
    branch: getBranchTenGod(dayMaster, daily.day.earthlyBranch),
  };
  return {
    title: stemTheme.title,
    ganji: daily.dayString,
    hanja: daily.dayHanja,
    relations: { stem: stemRelation, branch: branchRelation },
    tenGods,
    summary: stemTheme.overview,
    basis: `네 일간 ${dayMaster}(${chart.dayPillar.hanja[0]})에 견주니, ${daily.dayString}일(${daily.dayHanja})의 천간은 ${tenGods.stem}, 지지의 본기는 ${tenGods.branch}이니라.`,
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
