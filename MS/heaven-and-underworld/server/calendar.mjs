import { Temporal } from '@js-temporal/polyfill';
import KoreanLunarCalendar from 'korean-lunar-calendar';
import lunar from 'lunar-javascript';

const { Solar } = lunar;
const stems = '甲乙丙丁戊己庚辛壬癸';
const branches = '子丑寅卯辰巳午未申酉戌亥';
const stemReadings = '갑을병정무기경신임계';
const branchReadings = '자축인묘진사오미신유술해';
const branchElements = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
export const elements = [
  { id: 'wood', name: '목', hanja: '木', symbol: '나무' },
  { id: 'fire', name: '화', hanja: '火', symbol: '불' },
  { id: 'earth', name: '토', hanja: '土', symbol: '흙' },
  { id: 'metal', name: '금', hanja: '金', symbol: '쇠' },
  { id: 'water', name: '수', hanja: '水', symbol: '물' }
];

export class CalendarError extends Error {
  constructor(field, message, code) {
    super(message);
    this.field = field;
    this.code = code;
  }
}

function validZone(zone) {
  if (typeof zone !== 'string' || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/.test(zone)) {
    throw new CalendarError('zone', '출생 지역의 시간대를 선택해 주세요.');
  }
  try {
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    throw new CalendarError('zone', 'Asia/Seoul과 같이 사용 가능한 시간대를 입력해 주세요.');
  }
}

function dateFrom(input) {
  const parts = typeof input.birthDate === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.birthDate);
  if (!parts || Number(parts[1]) < 1900 || Number(parts[1]) > 2099) {
    throw new CalendarError('birthDate', '1900년부터 오늘 사이의 생년월일을 입력해 주세요.');
  }
  const [, year, month, day] = parts.map(Number);
  const conversion = new KoreanLunarCalendar();
  if (input.calendar === 'lunar') {
    if (!conversion.setLunarDate(year, month, day, input.leap === true)) {
      throw new CalendarError('birthDate', '음력 날짜와 윤달 여부를 확인해 주세요.');
    }
    return Temporal.PlainDate.from(conversion.getSolarCalendar());
  }
  if (input.calendar !== 'solar' || input.leap === true) {
    throw new CalendarError('calendar', '양력 또는 음력을 선택해 주세요.');
  }
  try {
    return Temporal.PlainDate.from({ year, month, day }, { overflow: 'reject' });
  } catch {
    throw new CalendarError('birthDate', '실제 달력에 있는 날짜를 입력해 주세요.');
  }
}

function exactBirth(date, time, zone, ambiguity) {
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new CalendarError('birthTime', '시각을 입력하거나 출생 시간 모름을 선택해 주세요.');
  }
  const local = date.toPlainDateTime(Temporal.PlainTime.from(time));
  const before = local.toZonedDateTime(zone, { disambiguation: 'earlier' });
  const after = local.toZonedDateTime(zone, { disambiguation: 'later' });
  if (!before.toPlainDateTime().equals(local) || !after.toPlainDateTime().equals(local)) {
    throw new CalendarError('birthTime', '이 지역은 그날 시계를 앞당겨 이 시각이 없어요. 기록된 시각을 확인해 주세요.', 'NONEXISTENT_TIME');
  }
  if (before.epochNanoseconds !== after.epochNanoseconds) {
    if (ambiguity === 'earlier') return before;
    if (ambiguity === 'later') return after;
    throw new CalendarError('birthTime', '서머타임 종료로 같은 시각이 두 번 있어요. 첫 번째 또는 두 번째를 선택해 주세요.', 'AMBIGUOUS_TIME');
  }
  return before;
}

function yearAndMonth(instant) {
  // lunar-javascript calendar uses UTC+8 civil timestamps for its solar terms.
  const termTime = instant.toZonedDateTimeISO('+08:00');
  const calendar = Solar.fromYmdHms(
    termTime.year, termTime.month, termTime.day, termTime.hour, termTime.minute, termTime.second
  ).getLunar();
  return [calendar.getYearInGanZhiExact(), calendar.getMonthInGanZhiExact()];
}

function pillar(id, name, glyphs, reason) {
  if (!glyphs) return { id, name, reason };
  const stemIndex = stems.indexOf(glyphs[0]);
  const branchIndex = branches.indexOf(glyphs[1]);
  return {
    id, name, hanja: glyphs, reading: stemReadings[stemIndex] + branchReadings[branchIndex],
    stem: { hanja: glyphs[0], reading: stemReadings[stemIndex], element: elements[Math.floor(stemIndex / 2)].id, polarity: stemIndex % 2 === 0 ? '양' : '음' },
    branch: { hanja: glyphs[1], reading: branchReadings[branchIndex], element: elements[branchElements[branchIndex]].id }
  };
}

export function calculateChart(input, { allowFuture = false } = {}) {
  if (!input || typeof input !== 'object') throw new CalendarError('birthDate', '출생 정보를 입력해 주세요.');
  const zone = validZone(input.zone);
  const date = dateFrom(input);
  if (!allowFuture && Temporal.PlainDate.compare(date, Temporal.Now.plainDateISO(zone)) > 0) {
    throw new CalendarError('birthDate', '미래의 날짜는 생년월일로 입력할 수 없어요.');
  }
  const dayStart = date.toZonedDateTime(zone);
  if (!dayStart.toPlainDate().equals(date)) {
    throw new CalendarError('birthDate', '이 지역의 표준시 기록에 존재하지 않는 날짜예요.');
  }
  const birthday = input.birthTime ? exactBirth(date, input.birthTime, zone, input.ambiguity) : null;
  const instant = birthday?.toInstant() || dayStart.toInstant();
  const lastInstant = birthday?.toInstant() || date.add({ days: 1 }).toZonedDateTime(zone).toInstant().subtract({ nanoseconds: 1 });
  const [year, month] = yearAndMonth(instant);
  const [lastYear, lastMonth] = birthday ? [year, month] : yearAndMonth(lastInstant);

  const day = Solar.fromYmd(date.year, date.month, date.day).getLunar().getDayInGanZhi();
  const hourBranch = birthday ? Math.floor((birthday.hour + 1) / 2) % 12 : 0;
  const hourStem = ((stems.indexOf(day[0]) % 5) * 2 + hourBranch) % 10;
  const pillars = [
    pillar('year', '연주', year === lastYear ? year : null, '절입 시각에 따라 바뀜'),
    pillar('month', '월주', month === lastMonth ? month : null, '절입 시각에 따라 바뀜'),
    pillar('day', '일주', day),
    pillar('hour', '시주', birthday ? stems[hourStem] + branches[hourBranch] : null, '출생 시간 모름')
  ];
  const counts = Object.fromEntries(elements.map(e => [e.id, 0]));
  for (const entry of pillars) {
    if (!entry.stem) continue;
    counts[entry.stem.element] += 1;
    counts[entry.branch.element] += 1;
  }
  return {
    solarDate: date.toString(),
    calendar: input.calendar,
    zone,
    offset: birthday?.offset || null,
    birthTimeKnown: Boolean(birthday),
    dayMaster: pillars[2].stem,
    pillars,
    elements: elements.map(e => ({ ...e, count: counts[e.id] })),
    limitations: [
      ...(!birthday ? ['출생 시간 미상으로 시주 해석이 제한돼요.'] : []),
      ...(year !== lastYear || month !== lastMonth ? ['이날은 절입 전후 기둥이 달라져 출생 시간 없이 일부 기둥을 확정할 수 없어요.'] : [])
    ]
  };
}

export function interpretationChart(chart) {
  if (!chart) return null;
  return {
    dayMaster: chart.dayMaster,
    pillars: chart.pillars.map(({ name, reading, hanja, reason }) => ({ name, reading, hanja, reason })),
    visibleElements: chart.elements.map(({ name, count }) => ({ name, count })),
    limitations: chart.limitations
  };
}

export function referenceFor(topic, zone, month) {
  if (!['year', 'month', 'today'].includes(topic)) return null;
  const today = Temporal.Now.plainDateISO(zone);
  const referenceMonth = Number.isInteger(month) && month >= 1 && month <= 12 ? month : today.month;
  const date = topic === 'year' ? today.with({ month: 6, day: 15 })
    : topic === 'month' ? today.with({ month: referenceMonth, day: 15 }) : today;
  const chart = calculateChart({ calendar: 'solar', birthDate: date.toString(), birthTime: '12:00', zone }, { allowFuture: true });
  const id = topic === 'year' ? 'year' : topic === 'month' ? 'month' : 'day';
  const label = topic === 'year' ? `${today.year}년` : topic === 'month' ? `${date.year}년 ${date.month}월` : `${date.month}월 ${date.day}일`;
  const periodPillar = chart.pillars.find(item => item.id === id);
  return { label, pillar: periodPillar.reading, element: periodPillar.stem.element, stem: periodPillar.stem, branch: periodPillar.branch };
}
