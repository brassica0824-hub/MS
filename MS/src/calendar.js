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
  비겁: ['내 페이스를 정하는 날', '주요 과제를 먼저 정해 두면 협업에서 맡을 몫이 분명해집니다.', '공동 지출이나 정산이 있다면 기준을 먼저 맞춰 보세요.', '서로 의견이 다를 때는 결정 전에 각자의 이유를 들어 보세요.', '다른 사람의 속도보다 내 휴식 간격을 기준으로 일정을 잡아 보세요.'],
  식상: ['생각을 밖으로 꺼내는 날', '완성까지 기다리기보다 초안을 작게 만들어 피드백을 받아 보세요.', '즉흥적으로 사고 싶은 것이 있다면 목록에 적고 한 번 더 검토해 보세요.', '길게 설명하기보다 전하고 싶었던 마음을 한 문장으로 건네 보세요.', '틈을 내어 가볍게 움직이거나 화면에서 눈을 쉬게 해 보세요.'],
  재성: ['눈에 보이는 결과를 챙기는 날', '손에 잡히는 완료 기준을 정하고 미뤄 둔 일 한 가지를 마무리해 보세요.', '예정된 지출과 잔액을 한 번 확인하면 오늘 쓸 범위가 분명해집니다.', '작은 약속을 시간에 맞춰 지키는 일이 마음을 전하는 방법이 될 수 있습니다.', '바쁜 일정에서도 식사와 휴식 시간을 미리 확보해 보세요.'],
  관성: ['기준과 약속을 다시 보는 날', '마감과 책임 범위를 먼저 확인하고 모호한 요청은 되물어 보세요.', '결제나 계약을 앞뒀다면 금액뿐 아니라 취소 조건도 살펴보세요.', '기대하는 바를 짐작하기보다 차분히 물어보는 편이 좋겠습니다.', '긴장이 느껴지면 다음 일정 전에 잠깐 자리에서 일어나 호흡을 고르세요.'],
  인성: ['채우고 정리하는 날', '자료를 모으는 시간을 정해 두고, 얻은 내용을 짧게 요약해 보세요.', '새 지출을 더하기 전에 이미 내고 있는 구독이나 고정비를 확인해 보세요.', '조언이 필요하면 믿는 사람에게 상황과 바라는 도움을 함께 말해 보세요.', '늦은 일정 하나를 덜고 평소 취침 시간을 지켜 보세요.'],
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
  const [title, work, , relationships] = THEMES[stemRelation];
  const [, , money, , wellness] = THEMES[branchRelation];
  return {
    title,
    ganji: daily.dayString,
    hanja: daily.dayHanja,
    summary: `내 일간 ${chart.dayPillar.names[0]}(${chart.dayPillar.hanja[0]})을 기준으로 ${daily.dayString}일(${daily.dayHanja})의 천간은 ${stemRelation}, 지지는 ${branchRelation}에 해당합니다.`,
    work, money, relationships, wellness,
    date,
  };
}
