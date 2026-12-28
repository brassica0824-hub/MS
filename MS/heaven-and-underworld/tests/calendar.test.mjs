import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, interpretationChart } from '../server/calendar.mjs';
import { demoBirth } from '../shared/catalog.mjs';

const solar = (birthDate, birthTime, zone = 'Asia/Seoul', extra = {}) =>
  calculateChart({ calendar: 'solar', birthDate, birthTime, zone, ...extra });
const reading = chart => chart.pillars.map(pillar => pillar.reading);

test('양력 기준 사례, 일간, 겉글자 오행의 합', () => {
  const chart = calculateChart(demoBirth);
  assert.deepEqual(reading(chart), ['을해', '신사', '정미', '정미']);
  assert.equal(chart.dayMaster.reading, '정');
  assert.equal(chart.elements.reduce((sum, element) => sum + element.count, 0), 8);
});

test('한국 음력 윤5월 1일과 양력 2017년 6월 24일이 같은 기둥을 만듦', () => {
  const chart = calculateChart({ ...demoBirth, calendar: 'lunar', birthDate: '2017-05-01', leap: true });
  assert.equal(chart.solarDate, '2017-06-24');
  assert.deepEqual(reading(chart), reading(solar('2017-06-24', '14:30')));
  assert.throws(() => calculateChart({ ...demoBirth, calendar: 'lunar', birthDate: '2017-03-01', leap: true }), /윤달/);
});

test('2024년 입춘 한국 시간 전후로 연주·월주가 바뀜', () => {
  const before = solar('2024-02-04', '17:20');
  const after = solar('2024-02-04', '17:35');
  assert.deepEqual(reading(before).slice(0, 2), ['계묘', '을축']);
  assert.deepEqual(reading(after).slice(0, 2), ['갑진', '병인']);
  const unknown = solar('2024-02-04', '');
  assert.equal(unknown.pillars[0].reason, '절입 시각에 따라 바뀜');
  assert.equal(unknown.pillars[1].reason, '절입 시각에 따라 바뀜');
  assert.equal(unknown.pillars[3].reason, '출생 시간 모름');
  assert.equal(unknown.elements.reduce((sum, element) => sum + element.count, 0), 2);
});

test('같은 실제 순간에 연주·월주는 같고 현지 날짜에 따라 일주가 다를 수 있음', () => {
  const seoul = solar('2024-02-05', '03:00');
  const la = solar('2024-02-04', '10:00', 'America/Los_Angeles');
  assert.deepEqual(reading(seoul).slice(0, 2), reading(la).slice(0, 2));
  assert.notEqual(seoul.pillars[2].reading, la.pillars[2].reading);
});

test('현지 자정에 일주가 교체되고 23시는 자시로 계산됨', () => {
  const afternoon = solar('1995-05-16', '14:30');
  const before = solar('1995-05-16', '23:59');
  const midnight = solar('1995-05-17', '00:00');
  assert.equal(before.pillars[2].reading, afternoon.pillars[2].reading);
  assert.equal(before.pillars[3].branch.reading, '자');
  assert.notEqual(before.pillars[2].reading, midnight.pillars[2].reading);
});

test('로스앤젤레스 DST의 건너뛴 시각 및 두 번 기록된 시각', () => {
  assert.throws(() => solar('2024-03-10', '02:15', 'America/Los_Angeles'), { code: 'NONEXISTENT_TIME' });
  assert.throws(() => solar('2024-11-03', '01:30', 'America/Los_Angeles'), { code: 'AMBIGUOUS_TIME' });
  assert.equal(solar('2024-11-03', '01:30', 'America/Los_Angeles', { ambiguity: 'earlier' }).offset, '-07:00');
  assert.equal(solar('2024-11-03', '01:30', 'America/Los_Angeles', { ambiguity: 'later' }).offset, '-08:00');
});

test('존재하지 않는 양력 날짜, 미래 생일, 잘못된 시간대를 거절하고 AI 데이터에서 원본 입력을 제외', () => {
  assert.throws(() => solar('1999-02-29', '14:30'), /실제 달력/);
  assert.throws(() => solar('2099-01-01', '14:30'), /미래/);
  assert.throws(() => solar('1995-05-16', '14:30', 'Asia/Invalid'), /시간대/);
  const subset = JSON.stringify(interpretationChart(calculateChart(demoBirth)));
  assert(!subset.includes('1995-05-16') && !subset.includes('14:30') && !subset.includes('Asia/Seoul'));
});
