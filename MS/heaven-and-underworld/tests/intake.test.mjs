import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBirthEntry, readBirthEntry, readConsultationEntry } from '../src/intake.mjs';

test('생년월일과 태어난 시각을 한 칸에서 읽고 시각 생략을 허용한다', () => {
  const afternoon = { date: '1995-05-16', calendar: null, time: '14:30' };
  for (const value of ['19950516 오후 2시 30분', '1995년 5월 16일 오후 두 시 반', '1995-05-16T14:30', '1995.05.16  14시30분', '199505161430']) {
    assert.deepEqual(readBirthEntry(value), afternoon);
  }
  assert.deepEqual(readBirthEntry('19950516'), { ...afternoon, time: '' });
  assert.equal(formatBirthEntry(afternoon), '1995.05.16  14시30분');
  assert.equal(formatBirthEntry({ ...afternoon, time: '00:00' }), '1995.05.16  00시00분');
  assert.deepEqual(readBirthEntry('음력 윤달 2017년 5월 1일 14:30'), {
    date: '2017-05-01', calendar: { calendar: 'lunar', leap: true }, time: '14:30'
  });
  assert.equal(readBirthEntry('19950516 25:00'), null);
  assert.equal(readBirthEntry('1995.05.16 .24.00 양력'), null);
  assert.equal(readBirthEntry('1995.05.16 .14.30 양력 음력'), null);
  assert.deepEqual(readBirthEntry('1995.05.16 .14.30 양력'), {
    ...afternoon, calendar: { calendar: 'solar', leap: false }
  });
  assert.deepEqual(readBirthEntry('1995.05.16.14.30'), afternoon);
  assert.deepEqual(readBirthEntry('2017.05.01 .14.30 음력 윤달'), {
    date: '2017-05-01', calendar: { calendar: 'lunar', leap: true }, time: '14:30'
  });
  assert.equal(formatBirthEntry(afternoon, { dotted: true }), '1995.05.16 .14.30');
});

test('한 칸에 적은 고민에서 출생 정보를 분리하고 잘못된 시각은 거절한다', () => {
  const birth = { date: '1995-05-16', calendar: null, time: '14:30' };
  assert.deepEqual(readConsultationEntry('선톡할까요? 19950516 오후 2시 30분'), { birth, concern: '선톡할까요?' });
  assert.deepEqual(readConsultationEntry('1995-05-16 14:30, 선톡할까요?'), { birth, concern: '선톡할까요?' });
  assert.deepEqual(readConsultationEntry('먼저 연락하고 싶어요.\n19950516 오후 두 시 반'), { birth, concern: '먼저 연락하고 싶어요.' });
  assert.equal(readConsultationEntry('19950516 오후 99시 선톡할까요?'), null);
});
