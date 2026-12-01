import test from 'node:test';
import assert from 'node:assert/strict';
import { countdownParts, dayKey, formatDate, instant, relativeDate, schoolDay, schoolDaysLeft } from '../src/school-time.js';

test('Swiss summer and winter dates and offset-free CMS values', () => {
  assert.equal(instant('2030-08-12T12:00:00+02:00').toISOString(), '2030-08-12T10:00:00.000Z');
  assert.equal(instant('2030-08-12T12:00').toISOString(), '2030-08-12T10:00:00.000Z');
  assert.equal(instant('2026-12-01').toISOString(), '2026-11-30T23:00:00.000Z');
  assert.equal(instant('2026-03-29T02:30'), null);
  assert.equal(instant('2026-10-25T02:30').toISOString(), '2026-10-25T00:30:00.000Z');
  assert.equal(instant('2026-02-30'), null);
  assert.equal(instant(''), null);
  assert.equal(formatDate('2026-08-10', true), '10.08.2026');
  assert.match(formatDate('2026-09-03T22:05:00Z', true), /04\.09\.2026.*00:05/);
});

test('relative days use Swiss midnight rather than elapsed hours', () => {
  const now = new Date('2026-03-29T22:01Z');
  assert.equal(dayKey(schoolDay(now)), '2026-03-30');
  assert.equal(relativeDate('2026-03-29T21:59Z', now), 'geschter');
  assert.equal(relativeDate('2026-03-31', now), 'morn');
  assert.equal(relativeDate('2026-04-02', now), 'in 3 Täg');
  assert.equal(relativeDate('2026-03-30', now), 'hüt');
});

test('school days exclude today, weekends and holidays and respect both ends of term', () => {
  const start = schoolDay('2026-08-10'); // Monday
  const holidays = new Set([start + 1, start + 5, start - 1]);
  assert.equal(schoolDaysLeft(start - 10, start, start + 7, holidays), 5);
  assert.equal(schoolDaysLeft(start, start, start + 7, holidays), 4);
  assert.equal(schoolDaysLeft(start + 4, start, start + 7, holidays), 1);
  assert.equal(schoolDaysLeft(start + 7, start, start + 7, holidays), 0);
  assert.equal(schoolDaysLeft(start + 8, start, start + 7, holidays), 0);
});

test('countdown reaches zero at the configured instant', () => {
  const end = instant('2030-08-12T12:00:00+02:00');
  assert.deepEqual(countdownParts(end, end - 90061000), { days: '1', hours: '01', minutes: '01', seconds: '01' });
  assert.equal(countdownParts(end, end - 1).seconds, '01');
  assert.deepEqual(countdownParts(end, +end + 1000), { days: '0', hours: '00', minutes: '00', seconds: '00' });
});
