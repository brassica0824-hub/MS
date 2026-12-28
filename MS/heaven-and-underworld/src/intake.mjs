import { topics, zones } from '../shared/catalog.mjs';

const topicKeywords = [
  ['compatibility', /궁합|잘 맞는/], ['reunion', /재회|다시 만나|다시 연락/], ['breakup', /이별|헤어/],
  ['flirt', /썸|짝사랑|플러팅/], ['marriage', /결혼|배우자/], ['change', /이직|전직|퇴사/], ['business', /사업|창업/],
  ['year', /올해|년 운세/], ['month', /이번 달|다음 달|월별|\d+월/], ['today', /오늘|오늘의 운세/],
  ['wealth', /재물|돈|재정|금전|투자/], ['work', /직업|직장|취업|회사|상사|승진/], ['family', /가족|부모|형제|자매/],
  ['health', /건강운|생활\s*리듬|수면/], ['study', /학업|시험|공부|합격|자격증/], ['movement', /이사|이동운|새\s*환경/],
  ['people', /대인관계|인간관계|친구|동료/], ['love', /연애|애정|연인|첫사랑|남자친구|여자친구|선톡|읽씹|답장/], ['life', /종합|전체\s*사주|인생|삶/]
];

function padded(value) { return String(value).padStart(2, '0'); }

const digits = '영일이삼사오육칠팔구';
const nativeHours = ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];

function spokenNumber(number) {
  const text = number.replaceAll(/\s/g, '');
  if (/^\d+$/.test(text)) return Number(text);
  const native = nativeHours.indexOf(text);
  if (native >= 0) return native + 1;
  if (![...text].some(char => '십백천'.includes(char))) return Number([...text].map(char => digits.indexOf(char)).join(''));
  let sum = 0;
  let digit;
  for (const char of text) {
    const unit = { 십: 10, 백: 100, 천: 1000 }[char];
    if (unit) { sum += (digit ?? 1) * unit; digit = undefined; }
    else digit = digits.indexOf(char);
  }
  return sum + (digit ?? 0);
}

function normalizeSpokenUnits(text) {
  return text.replace(/([영일이삼사오육칠팔구십백천한두세네다섯여곱덟아홉열]+(?:\s+[영일이삼사오육칠팔구십백천한두세네다섯여곱덟아홉열]+)*?)\s*([년월일시분])(?=\s|\d|$|[영일이삼사오육칠팔구십백천])/g,
    (match, number, unit) => {
      const value = spokenNumber(number);
      return Number.isInteger(value) && value >= 0 ? `${value}${unit}` : match;
    });
}

function readDate(text) {
  const source = normalizeSpokenUnits(text.replace(/양력|음력|윤달|평달/g, '').replace(/(?:에\s*)?태어났어요[.!]?$/, '').trim());
  let match = /^(\d{4})\s*(?:년\s*|[-./]\s*|\s+)(\d{1,2})\s*(?:월\s*|[-./]\s*|\s+)(\d{1,2})\s*(?:일)?$/.exec(source)
    || /^(\d{4})(\d{2})(\d{2})$/.exec(source);
  const short = !match && /^(\d{2})(\d{2})(\d{2})$/.exec(source);
  if (short) {
    const now = new Date().getFullYear();
    const candidate = now - now % 100 + Number(short[1]);
    match = [short[0], candidate > now ? candidate - 100 : candidate, short[2], short[3]];
  }
  if (!match) return null;
  const [, year, month, day] = match;
  if (Number(year) < 1900 || Number(year) > 2099 || Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > 31) return null;
  const lunar = /음력|윤달|평달/.test(text);
  if (lunar && text.includes('양력')) return null;
  const calendar = lunar ? { calendar: 'lunar', leap: text.includes('윤달') } : text.includes('양력') ? { calendar: 'solar', leap: false } : null;
  return { date: `${year}-${padded(month)}-${padded(day)}`, calendar };
}

function readTime(text) {
  if (/^(?:(?:출생\s*)?시간(?:은|을)?\s*)?(?:모름|몰라요|모릅니다|잘\s*모르겠어요|모르겠어요)$/.test(text)) return '';
  if (text === '정오' || text === '자정') return text === '정오' ? '12:00' : '00:00';
  const source = normalizeSpokenUnits(text.replace(/(?:에\s*)?태어났어요[.!]?$/, '').trim())
    .replace(/^\.?(\d{1,2})\.(\d{2})$/, '$1:$2')
    .replace(/^(\d{2})(\d{2})$/, '$1:$2');
  const match = /^(?:(오전|오후|AM|PM)\s*)?(\d{1,2})(?::(\d{2})|\s*시(?:\s*(\d{1,2})\s*분|\s*(반))?)$/i.exec(source);
  if (!match) return null;
  const [, period, hour, clockMinutes, koreanMinutes, half] = match;
  const h = Number(hour);
  const m = Number(clockMinutes || koreanMinutes || (half ? 30 : 0));
  if (m > 59 || (period ? h < 1 || h > 12 : h > 23)) return null;
  const pm = /^(?:오후|PM)$/i.test(period || '');
  return `${padded(period ? h % 12 + (pm ? 12 : 0) : h)}:${padded(m)}`;
}

function readZone(text) {
  if (/^(?:대한민국|한국|서울|부산|대구|대전|광주|인천|울산|세종|제주|경기도|수원|용인|청주|전주)(?:[시도])?(?:에서(?: 태어났어요)?)?$/.test(text)) return 'Asia/Seoul';
  const match = zones.find(([id, label]) => id.toLowerCase() === text.toLowerCase() || label === text
    || label.split(' · ').at(-1) === text);
  if (match) return match[0];
  if (!/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/.test(text)) return null;
  try { return new Intl.DateTimeFormat('en', { timeZone: text }).resolvedOptions().timeZone; }
  catch { return null; }
}

export function readConcern(text) {
  const original = text.trim();
  const value = original.replace(/[.。?!]+$/, '').trim();
  const named = Object.values(topics).find(item => item.label === value);
  return { id: named?.id || topicKeywords.find(([, keyword]) => keyword.test(value))?.[0] || (value ? 'free' : 'life'), concern: named || !value ? '' : original };
}

export function readBirthEntry(text) {
  const raw = text.trim().replace(/[.。?!]+$/, '').trim();
  const suffix = /(?:\s+(?:양력|음력|윤달|평달))+$/.exec(raw);
  const value = (suffix ? `${suffix[0].trim()} ${raw.slice(0, suffix.index)}` : raw)
    .replace(/(\d{4}\.\d{1,2}\.\d{1,2})\.(\d{1,2}\.\d{2})$/, '$1 .$2');
  const dateOnly = readDate(value);
  if (dateOnly) return { ...dateOnly, time: '' };

  if (/^\d{12}$/.test(value)) {
    const date = readDate(value.slice(0, 8));
    const time = readTime(value.slice(8));
    return date && time !== null ? { ...date, time } : null;
  }

  for (const separator of value.matchAll(/[\s,，]+|(?<=\d)T(?=\d)|(?<=일)(?=오전|오후|\d)/g)) {
    const date = readDate(value.slice(0, separator.index).trim());
    if (!date) continue;
    const time = readTime(value.slice(separator.index + separator[0].length).trim());
    if (time !== null) return { ...date, time };
  }
  return null;
}

export function formatBirthEntry({ date, time }, { dotted = false } = {}) {
  const day = date.replaceAll('-', '.');
  if (!time) return day;
  const [hours, minutes] = time.split(':');
  return dotted ? `${day} .${hours}.${minutes}` : `${day}  ${hours}시${minutes}분`;
}

export function readConsultationEntry(text) {
  const value = text.trim();
  const read = part => part.length <= 100 ? readBirthEntry(part) : null;
  const whole = read(value);
  if (whole) return { birth: whole, concern: '' };

  const boundaries = Array.from(value.matchAll(/[\s]+|[!?。！？,，;]+\s*|\.(?=\s)\s+/g));
  for (const boundary of boundaries) {
    const birth = read(value.slice(boundary.index + boundary[0].length).trim());
    if (birth) {
      const concern = value.slice(0, boundary.index).trim();
      if (!concern || read(concern)) return null;
      return { birth, concern: /[.!?。！？]/.test(boundary[0]) ? concern + boundary[0].trim() : concern };
    }
  }

  for (const boundary of boundaries.reverse()) {
    const birth = read(value.slice(0, boundary.index).trim());
    if (!birth) continue;
    const concern = value.slice(boundary.index + boundary[0].length).trim();
    if (!concern || /^(?:오전|오후|AM\b|PM\b|\d|출생\s*시각|출생\s*시간)/i.test(concern) || read(concern)) return null;
    return { birth, concern };
  }
  return null;
}

export function intakeBirth(draft, entry = readBirthEntry(draft.text)) {
  if (!entry) return { error: { field: 'birthDate', message: '0000.00.00  00시00분 형식으로 적어 주세요. 태어난 시각을 모르면 생년월일만 적어도 돼요.' } };
  const zone = readZone(draft.zone);
  if (!zone) return { error: { field: 'zone', message: '출생 지역의 시간대를 확인해 주세요.' } };
  return { birth: {
    birthDate: entry.date, birthTime: draft.ambiguity === 'unknown' ? '' : entry.time,
    calendar: draft.calendar, leap: draft.calendar === 'lunar' && draft.leap, zone, ambiguity: draft.ambiguity || undefined
  } };
}
