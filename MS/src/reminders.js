import { dailyFortune, shiftDate, todayInSeoul } from './calendar.js';

const appName = '옥황상제와 염라대왕의 천기누설';
const encoder = new TextEncoder();
const escapeText = (text) => text
  .replaceAll('\\', '\\\\')
  .replace(/\r\n|[\r\n]/g, '\\n')
  .replaceAll(';', '\\;')
  .replaceAll(',', '\\,');

function fold(line) {
  const parts = [];
  let part = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      parts.push(part);
      part = ' ';
      bytes = 1;
    }
    part += character;
    bytes += size;
  }
  return [...parts, part].join('\r\n');
}

export function fortuneCalendar(chart, { now = new Date(), days = 365, profileId, name } = {}) {
  const today = todayInSeoul(now);
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const label = name ? `${appName} · ${name}` : appName;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN',
    'PRODID:-//Sajuon//Daily Fortune//KO', `X-WR-CALNAME:${escapeText(`${label} 일일 운세`)}`,
  ];

  for (let offset = 1; offset <= days; offset++) {
    const date = shiftDate(today, offset);
    const day = date.replaceAll('-', '');
    const fortune = dailyFortune(chart, date);
    const title = `${label} · ${fortune.title}`;
    const eventId = profileId ? `${profileId}-${day}` : day;
    const body = [
      `총운: ${fortune.summary}`,
      `일·학업운: ${fortune.work}`,
      `금전운: ${fortune.money}`,
      `관계·애정운: ${fortune.relationships}`,
      `건강·생활운: ${fortune.wellness}`,
    ].join('\n');
    lines.push(
      'BEGIN:VEVENT', `UID:${eventId}@daily.sajuon`, `DTSTAMP:${stamp}`,
      `DTSTART:${day}T000000Z`, `DTEND:${day}T000500Z`, 'TRANSP:TRANSPARENT', 'CLASS:PRIVATE',
      `SUMMARY:${escapeText(title)}`, `DESCRIPTION:${escapeText(body)}`,
      'BEGIN:VALARM', 'TRIGGER;RELATED=START:PT0S', 'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(title)}`, 'END:VALARM', 'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
