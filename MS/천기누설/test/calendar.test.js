import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annualFortune, calculateProfile, dailyFortune, todayInSeoul } from '../src/calendar.js';
import { answerFortuneQuestion } from '../src/fortune-chat.js';
import { compatibilityFor } from '../src/compatibility.js';
import { dailyRecommendations } from '../src/daily-recommendations.js';
import { fortuneCalendar } from '../src/reminders.js';

const sample = { year: 1988, month: 6, day: 24, hour: 8, minute: 50, calendar: 'solar', gender: 'male' };

test('solar and lunar entry give matching pillars and ten contiguous luck cycles', () => {
  const chart = calculateProfile(sample);
  const lunar = calculateProfile({ ...sample, ...chart.lunar, calendar: 'lunar', leap: chart.lunar.isLeapMonth });
  assert.deepEqual(chart.pillars, lunar.pillars);
  assert.ok(chart.pillars.every((pillar) => /^\p{Script=Han}{2}$/u.test(pillar.hanja)));
  assert.equal(Object.values(chart.elementCounts).reduce((total, count) => total + count), 8);
  assert.equal(chart.cycles.length, 10);
  assert.ok(chart.cycles.slice(1).every((cycle, index) => cycle.start === chart.cycles[index].end));
  assert.throws(() => calculateProfile({ ...sample, month: 2, day: 30 }), RangeError);
});

test('traditional Tojeong calculation reproduces source fixtures', () => {
  const small = annualFortune({ year: 1976, month: 8, day: 26 }, 2005);
  const large = annualFortune({ year: 1975, month: 7, day: 25 }, 2024);
  assert.equal(small.code, '212');
  assert.equal(small.chart.monthDays, 29);
  assert.equal(Object.keys(small.months).length, 12);
  assert.equal(large.code, '811');
  assert.equal(large.chart.monthDays, 30);
});

test('Seoul date rolls over at KST midnight and changes the daily ganji', () => {
  const chart = calculateProfile(sample);
  assert.equal(todayInSeoul(new Date('2026-01-01T14:59:59Z')), '2026-01-01');
  assert.equal(todayInSeoul(new Date('2026-01-01T15:00:00Z')), '2026-01-02');
  const one = dailyFortune(chart, '2026-01-01');
  const next = dailyFortune(chart, '2026-01-02');
  assert.deepEqual(one, dailyFortune(chart, '2026-01-01'));
  assert.notEqual(one.ganji, next.ganji);
  assert.deepEqual(one.categories.map(({ label }) => label), [
    '재물운', '직업운', '이직운', '애정운', '대인관계운', '건강·생활운',
  ]);
  assert.equal(new Set(one.categories.map(({ description }) => description)).size, 6);
  assert.notDeepEqual(one.categories, next.categories);
});

test('calendar export includes daily forecasts and alarms at 09:00 KST', () => {
  const file = fortuneCalendar(calculateProfile(sample), { now: new Date('2026-01-01T15:00:00Z'), days: 2 });
  const unfold = file.replaceAll('\r\n ', '');
  assert.match(unfold, /DTSTART:20260103T000000Z/);
  assert.match(unfold, /DTSTART:20260104T000000Z/);
  assert.match(unfold, /총운:.*재물운:.*직업운:.*이직운:.*애정운:.*대인관계운:.*건강·생활운:/);
  assert.equal([...file.matchAll(/BEGIN:VALARM/g)].length, 2);
  assert.ok(file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
});

test('calendar events for different profiles use distinct IDs', () => {
  const chart = calculateProfile(sample);
  const options = { now: new Date('2026-01-01T15:00:00Z'), days: 1 };
  const own = fortuneCalendar(chart, options);
  const other = fortuneCalendar(chart, { ...options, profileId: 'test-profile', name: '친구, 가족' });
  assert.match(own, /UID:20260103@daily\.sajuon/);
  assert.match(other, /UID:test-profile-20260103@daily\.sajuon/);
  assert.ok(other.replaceAll('\r\n ', '').includes('X-WR-CALNAME:옥황상제와 염라대왕의 천기누설 · 친구\\, 가족 일일 운세'));
});

test('fortune chat uses the requested day and keeps it for a follow-up', () => {
  const chart = calculateProfile(sample);
  const today = '2026-12-01';
  const context = { chart, date: '2026-12-05', year: 2026 };
  const tomorrow = answerFortuneQuestion('내일 이직운과 재물운 알려줘', context, undefined, today);
  const fortune = dailyFortune(chart, '2026-12-02');
  assert.equal(tomorrow.date, '2026-12-02');
  assert.ok(tomorrow.text.includes(fortune.categories.find(({ key }) => key === 'job-change').description));
  assert.ok(tomorrow.text.includes(fortune.categories.find(({ key }) => key === 'wealth').description));
  const followUp = answerFortuneQuestion('더 자세히 알려줘', context, tomorrow, today);
  assert.equal(followUp.date, tomorrow.date);
  assert.notEqual(followUp.text, tomorrow.text);
  assert.match(answerFortuneQuestion('모레는?', context, tomorrow, today).text, /이직운 · 2026년 12월 3일/);
  assert.match(answerFortuneQuestion('토정비결 음력 3월', context).text, /2026년 토정비결 · 음력 3월/);
  assert.equal(answerFortuneQuestion('세계에서 가장 높은 산이 뭐야?', context), null);
});

test('compatibility compares stem direction, branch pairs, and both element counts', () => {
  const first = calculateProfile({ ...sample, year: 2000, month: 1, day: 7 });
  const union = calculateProfile({ ...sample, year: 2000, month: 2, day: 1 });
  const supporting = calculateProfile({ ...sample, year: 2000, month: 1, day: 9 });
  const clash = calculateProfile({ ...sample, year: 2000, month: 1, day: 13 });
  const firstPair = compatibilityFor(first, union);
  assert.equal(firstPair.stem.combination, '갑기합');
  assert.equal(firstPair.stem.label, '상극');
  assert.equal(firstPair.stem.direction, '목 → 토');
  assert.equal(firstPair.branch.label, '육합');
  assert.equal(compatibilityFor(union, first).stem.direction, firstPair.stem.direction);
  assert.equal(compatibilityFor(union, first).branch.label, '육합');
  assert.equal(compatibilityFor(first, supporting).stem.label, '상생');
  assert.equal(compatibilityFor(first, clash).branch.label, '육충');
  assert.equal(compatibilityFor(first, first).branch.label, '같은 일지');
  assert.equal(firstPair.elements.reduce((sum, { first }) => sum + first, 0), 8);
  assert.equal(firstPair.elements.reduce((sum, { second }) => sum + second, 0), 8);
});

test('daily recommendations follow the selected day, profile, and supported date range', () => {
  const first = calculateProfile({ ...sample, year: 2000, month: 1, day: 7, hour: 12, minute: 0 });
  const second = calculateProfile({ ...sample, year: 2000, month: 2, day: 1, hour: 12, minute: 0 });
  const date = '2026-12-01';
  const fortune = dailyFortune(first, date);
  const next = dailyRecommendations(first, dailyFortune(first, '2026-12-02'), '2026-12-15');
  const guides = dailyRecommendations(first, fortune, '2026-12-14');
  const otherProfile = dailyRecommendations(second, dailyFortune(second, date), '2026-12-14');

  assert.equal(guides.application.title, '제출하기 좋은 날');
  assert.equal(guides.application.dates[0], date);
  assert.equal(guides.application.dates.length, 3);
  for (const day of guides.application.dates) {
    assert.ok(day >= date && day <= '2026-12-14');
    assert.ok(['식상', '재성'].includes(dailyFortune(first, day).relations.stem));
  }
  assert.deepEqual(dailyRecommendations(first, fortune, date).application.dates, [date]);
  assert.notEqual(next.application.title, guides.application.title);
  assert.match(guides.food.description, /금\(金\)/);
  assert.match(otherProfile.food.description, /수\(水\)/);
  assert.notEqual(guides.food.title, next.food.title);
  const later = dailyRecommendations(first, dailyFortune(first, '2026-12-06'), '2026-12-19');
  assert.equal(guides.meeting.title, '소개나 관심 있는 모임을 찾아보기 좋은 날');
  assert.equal(later.meeting.title, '새 모임에서 먼저 인사해 보기 좋은 날');
});
