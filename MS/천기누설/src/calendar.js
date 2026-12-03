import { calculateFourPillars, getBranchTenGod, getTenGod, solarToLunar, lunarToSolar } from 'manseryeok';
import { resolveChart } from './vendor/ganji.js';
import { makeGwae } from './vendor/calc.js';
import verses from './vendor/tojeong_144.json' with { type: 'json' };

export const ELEMENTS = ['목', '화', '토', '금', '수'];
export const ELEMENT_INFO = {
  목: { hanja: '木', theme: '새 일을 시작하거나 배우는 방식', className: 'wood' },
  화: { hanja: '火', theme: '생각을 말하고 사람을 만나는 방식', className: 'fire' },
  토: { hanja: '土', theme: '일정을 지키고 일을 마무리하는 방식', className: 'earth' },
  금: { hanja: '金', theme: '중요한 것을 고르고 결정하는 방식', className: 'metal' },
  수: { hanja: '水', theme: '상황을 살피고 계획을 바꾸는 방식', className: 'water' },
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
  갑: ['한 가지 목표를 꾸준히 이어 가는 편이에요', '갑목은 큰 나무에 비유해요. 하고 싶은 일을 하나 정하면 오래 이어 가는 힘이 있다고 봐요. 상황이 바뀌면 목표에 이르는 방법을 조금 바꿔 보세요.'],
  을: ['주어진 상황에서 방법을 찾는 편이에요', '을목은 풀이나 덩굴에 비유해요. 여건이 달라져도 주변의 도움을 받아 새 방법을 찾는 힘이 있다고 봐요. 무엇을 할지는 스스로 정해도 괜찮아요.'],
  병: ['생각을 꺼내고 사람에게 먼저 다가가는 편이에요', '병화는 햇빛에 비유해요. 먼저 말을 건네거나 생각을 나눌 때 장점이 드러난다고 봐요. 함께하는 사람의 속도도 살펴보면 더 편하게 맞출 수 있어요.'],
  정: ['중요한 한 가지에 마음을 모으는 편이에요', '정화는 밤의 작은 불빛에 비유해요. 필요한 곳에 집중하고 세심하게 챙기는 힘이 있다고 봐요. 오래 생각해 온 일이 있다면 편한 사람에게 먼저 이야기해 보세요.'],
  무: ['맡은 일과 약속을 꾸준히 지키는 편이에요', '무토는 산과 넓은 땅에 비유해요. 주변 사람이 믿고 일을 맡길 만한 꾸준함을 뜻해요. 새 방법이 궁금하다면 잘해 오던 일을 지키면서 조금씩 시험해 보세요.'],
  기: ['있는 것을 잘 챙기고 돌보는 편이에요', '기토는 손질해 가는 밭에 비유해요. 시간이나 물건을 알맞게 쓰고 사람을 챙기는 데 익숙하다고 봐요. 혼자 다 맡기 벅차면 나눌 일 하나부터 골라 보세요.'],
  경: ['복잡한 일에서 중요한 것을 먼저 고르는 편이에요', '경금은 단단한 쇠에 비유해요. 무엇이 필요한지 가리고 결정을 내리는 힘이 있다고 봐요. 결론을 내리기 전에 함께하는 사람이 지키고 싶은 것도 한 번 물어보세요.'],
  신: ['작은 차이를 잘 알아차리는 편이에요', '신금은 정성껏 다듬은 보석에 비유해요. 놓치기 쉬운 부분을 알아보고 더 좋게 고치는 데 강점이 있다고 봐요. 어디까지 손보면 충분한지 시작할 때 정해 두면 편해요.'],
  임: ['여러 사람의 이야기에서 새 방법을 찾는 편이에요', '임수는 넓게 흐르는 물에 비유해요. 여러 곳에서 들은 이야기를 연결해 방법을 찾는 힘이 있다고 봐요. 선택지가 많으면 그중 하나를 작은 일부터 시험해 보세요.'],
  계: ['작은 변화를 잘 알아차리는 편이에요', '계수는 이슬이나 빗물에 비유해요. 가까운 사람의 표정이나 일의 작은 변화를 알아차리는 힘이 있다고 봐요. 눈에 띈 일을 기록해 두었다가 필요한 때 이야기해 보세요.'],
};

const THEMES = {
  비겁: {
    title: '내 속도로 가도 좋은 날',
    overview: '다른 사람의 속도에 맞추느라 바쁘셨다면 오늘은 잠깐 쉬어 가도 좋아요. 꼭 끝내고 싶은 일 하나만 골라 보세요.',
    wealth: '친구나 가족과 함께 돈을 쓴다면 각자 얼마를 내는지 먼저 얘기해 보세요. 언제까지 보내기로 했는지 함께 적어 두면 편해요.',
    work: '함께 하는 일이 있다면 누가 무엇을 맡았는지 확인해 보세요. 역할이 겹치면 오늘 먼저 끝낼 일 하나부터 같이 정해요.',
    jobChange: '이직을 생각 중이라면 급여, 출퇴근 시간, 하고 싶은 일 가운데 내게 가장 중요한 조건부터 골라 보세요. 관심 있는 채용 공고 한 곳을 그 조건과 비교해 보면 좋아요.',
    love: '함께 있고 싶은 시간과 혼자 쉬고 싶은 시간을 편하게 이야기해 보세요. 새로 만나는 사람과도 서로 부담 없는 때를 먼저 정하면 좋아요.',
    relationships: '의견이 다를 때는 상대가 어떤 점을 중요하게 생각하는지 한 번 물어보세요. 두 사람 모두 동의하는 부분부터 이야기하면 한결 편해요.',
    wellness: '일정을 채우기 전에 쉴 시간부터 남겨 보세요. 오래 앉아 있었다면 몸을 한 번 펴고 잠깐 걸어 보는 것부터 시작해요.',
  },
  식상: {
    title: '생각을 글이나 말로 꺼내 보기 좋은 날',
    overview: '머릿속에만 있던 생각을 한두 줄로 적어 보세요. 말이나 글로 꺼내 보면 무엇을 더 준비해야 할지 알아보기 쉬워요.',
    wealth: '살까 말까 고민되는 물건은 잠시 장바구니에 두세요. 배송비까지 확인하고, 어디에 쓸지 분명해지면 결제해도 늦지 않아요.',
    work: '생각을 한 장짜리 메모로 정리해 보세요. 다 쓰기 전에 동료에게 가장 고민되는 부분 한 가지를 물어봐도 좋아요.',
    jobChange: '최근에 잘 해낸 일 하나를 이력서에 넣어 보세요. 무슨 일을 맡았고, 어떻게 해결했는지, 그 결과 무엇이 달라졌는지 순서대로 적으면 읽기 쉬워요.',
    love: '고마웠던 일이 떠오르면 짧게 전해 보세요. 마음이 가는 사람이 있다면 산책이나 커피처럼 함께 해 보고 싶은 일을 가볍게 물어봐도 좋아요.',
    relationships: '어려운 얘기는 가장 전하고 싶은 말 한 줄부터 시작해 보세요. 상대가 어떻게 이해했는지 물어보고 답할 시간을 주세요.',
    wellness: '한 곳에 오래 집중했다면 화면을 잠시 끄고 눈을 쉬게 해 주세요. 시간이 나면 짧게 걸으며 머리를 식혀도 좋아요.',
  },
  재성: {
    title: '눈에 보이는 결과를 챙기는 날',
    overview: '미뤄 둔 일 가운데 오늘 끝낼 수 있는 것 하나를 골라 보세요. 어디까지 했는지 간단히 적어 두면 내일 이어 가기 편해요.',
    wealth: '곧 나갈 돈과 받을 돈을 나눠 적어 보세요. 며칠 안에 꼭 써야 할 돈을 먼저 빼 두면 오늘 얼마를 써도 될지 알아보기 쉬워요.',
    work: '미뤄 둔 일 하나를 골라 어디까지 하면 끝인지 정해 보세요. 다 했으면 다음 사람이 이어받을 수 있게 짧게 알려 주세요.',
    jobChange: '마음에 둔 일자리가 있다면 급여, 출퇴근 시간, 실제로 할 일을 나란히 적어 보세요. 공고에서 애매한 점은 지원하기 전에 물어봐도 좋아요.',
    love: '만나기로 했다면 시간과 장소를 미리 정해 보세요. 가까운 사이에는 예전에 하기로 한 작은 약속을 챙겨 주는 것도 좋아요.',
    relationships: '부탁할 일이 있다면 무엇을 언제까지 도와주면 되는지 함께 알려 주세요. 전에 도움받은 일이 잘 끝났다면 짧게 고마움을 전해도 좋아요.',
    wellness: '바빠질 시간이 보이면 식사나 쉴 시간을 달력에 먼저 넣어 보세요. 간단히 먹을 한 끼를 미리 정하면 서두를 일이 줄어요.',
  },
  관성: {
    title: '맡은 일과 마감일을 확인하기 좋은 날',
    overview: '해야 할 일이 여러 가지라면 무엇을 언제까지 할지 적어 보세요. 함께 하는 일은 마감과 역할을 한 번 맞춰 두면 마음이 편해요.',
    wealth: '결제나 계약을 앞뒀다면 총금액과 취소 기한을 확인해 보세요. 자동으로 연장되는지, 나중에 내는 돈은 더 없는지도 살펴봐요.',
    work: '지금 맡은 일의 마감과 내 역할을 확인해 보세요. 요청이 모호하다면 상대에게 무엇을 먼저 받으면 되는지 물어보세요.',
    jobChange: '새 일자리를 제안받았다면 급여, 근무 조건, 입사일을 글로 확인해 보세요. 현재 직장을 그만두는 날과 겹치지 않는지도 함께 살펴봐요.',
    love: '서로 원하는 게 다른 것 같다면 상대가 무엇을 바라는지 차분히 물어보세요. 불편했던 일이 있으면 어떤 일이었는지 구체적으로 얘기해도 괜찮아요.',
    relationships: '부탁을 받았다면 언제, 어디까지 도울 수 있는지 말해 보세요. 어려운 부분을 미리 알려 주면 상대도 일정을 바꿀 수 있어요.',
    wellness: '긴장되는 일정 사이에 숨을 돌릴 틈을 조금 남겨 보세요. 집중할 일이 있을 때는 휴대폰 알림을 잠시 꺼 두어도 좋아요.',
  },
  인성: {
    title: '배운 것을 정리하고 잠깐 쉬기 좋은 날',
    overview: '새 일을 늘리기 전에 최근에 배운 것 하나를 짧게 정리해 보세요. 잠깐 쉬어 가면 그다음에 할 일도 고르기 쉬워요.',
    wealth: '매달 자동으로 빠져나가는 돈 중에 잘 쓰지 않는 서비스가 있는지 살펴보세요. 다음 결제일을 적어 두면 계속 쓸지 여유 있게 정할 수 있어요.',
    work: '자료를 찾는 시간과 정리하는 시간을 나눠 보세요. 핵심을 세 줄로 적어 두면 나중에 다시 시작하기 편해요.',
    jobChange: '관심 있는 채용 공고 몇 개에 공통으로 나온 기술을 찾아보세요. 이미 해 본 것 하나와 더 배우고 싶은 것 하나를 적어 보면 좋아요.',
    love: '마음이 헷갈린다면 서둘러 답을 내리지 않아도 괜찮아요. 어떤 대화가 서로 편안했는지 떠올리고, 상대가 하고 싶은 이야기를 먼저 들어 보세요.',
    relationships: '조언을 듣고 싶을 때는 믿을 만한 사람에게 상황과 궁금한 점을 함께 알려 주세요. 들은 얘기 가운데 지금 내게 맞는 것부터 골라 보세요.',
    wellness: '오늘은 늦은 일정 하나를 덜어 평소 자던 시간에 쉬어 보세요. 내일 할 일은 짧게 적어 두면 마음이 한결 가벼워질 수 있어요.',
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
  const strongest = ELEMENTS.filter((element) => elementCounts[element] === max);
  const month = pillars.find((pillar) => pillar.key === 'month');
  return {
    title,
    description,
    balance: `사주에 보이는 여덟 글자에서 가장 많이 나온 것은 ${strongest.map((element) => `${element} ${max}개`).join('와 ')}예요. 이 오행으로 ‘${strongest.map((element) => ELEMENT_INFO[element].theme).join('’, ‘')}’을 살펴볼 수 있어요.`,
    work: `사주에서는 태어난 달을 나타내는 글자로 어떤 일을 맡거나 배우기 편한지 살펴봐요. 이 사주에서는 달의 앞글자 ${month.names[0]}(${month.hanja[0]})와 태어난 날의 앞글자를 비교했을 때 ‘${month.tenGods.stem}’에 해당해요.`,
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
    basis: `태어난 날의 앞글자 ${dayMaster}(${chart.dayPillar.hanja[0]})와 조회 날짜를 나타내는 두 글자 ${daily.dayString}(${daily.dayHanja})를 비교했어요. 조회 날짜의 앞글자와는 ${tenGods.stem}, 뒷글자 안의 중심 글자와는 ${tenGods.branch} 관계예요.`,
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
