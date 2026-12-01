import test from 'node:test';
import assert from 'node:assert/strict';
import { countdownParts, dayKey, formatDate, holidayPeriod, holidayPeriods, instant, relativeDate, schoolDay, schoolDaysLeft } from '../src/school-time.js';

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

test('holiday settings accept one-day and cross-year periods and ignore incomplete or reversed dates', () => {
  const winter = { name: ' Weihnachtsferien ', start: '2026-12-19', end: '2027-01-03' };
  const oneDay = { name: 'Ein Tag', start: '2026-12-01', end: '2026-12-01' };
  assert.deepEqual(holidayPeriods([winter, null, { ...oneDay, name: ' ' }, oneDay,
    { ...winter, start: '2027-02-30' }, { ...oneDay, end: '' }, { ...winter, end: '2026-12-18' }]), [
    { name: 'Ein Tag', start: schoolDay(oneDay.start), end: schoolDay(oneDay.end) },
    { name: 'Weihnachtsferien', start: schoolDay(winter.start), end: schoolDay(winter.end) },
  ]);
  assert.deepEqual(holidayPeriods(undefined), []);
  assert.equal(holidayPeriod({}), null);
});

test('the holiday countdown targets Swiss midnight across daylight-saving changes', () => {
  const spring = countdownParts(instant('2027-03-29'), instant('2027-03-28'));
  const autumn = countdownParts(instant('2027-11-01'), instant('2027-10-31'));
  assert.deepEqual(spring, { days: '0', hours: '23', minutes: '00', seconds: '00' });
  assert.deepEqual(autumn, { days: '1', hours: '01', minutes: '00', seconds: '00' });
});

test('school days subtract overlapping holiday periods and single free days once within the term', () => {
  const start = schoolDay('2026-12-07'); // Monday
  const holidays = [{ start: start + 9, end: start + 21 }, { start: start - 3, end: start + 1 },
    { start: start + 4, end: start + 7 }, { start: start + 5, end: start + 7 }];
  const free = new Set([start + 1, start + 5, start + 8]); // Tue in first holiday, weekend, second Tue
  assert.equal(schoolDaysLeft(start - 4, start, start + 11, free, holidays), 2); // First Wed and Thu only
  assert.equal(schoolDaysLeft(start + 2, start, start + 11, free, holidays), 1);
  assert.equal(schoolDaysLeft(start + 3, start, start + 11, free, holidays), 0);
});

test('recent posts expire after seven Swiss calendar days', async () => {
  const { recentPosts } = await import('../src/school-time.js');
  const posts = ['2026-11-23','2026-11-24','2026-12-01','2026-12-02',''].map(date => ({date}));
  assert.deepEqual(recentPosts(posts, new Date('2026-12-01T12:00Z')), posts.slice(1,3));
});

test('Friday flashbacks use the completed week and a distinct archive entry', async () => {
  const { weeklyFlashbacks } = await import('../src/school-time.js');
  const posts = [
    {id:'future',date:'2026-12-04'},
    {id:'recent',date:'2026-11-28'},
    {id:'week',date:'2026-11-27'},
    {id:'old',date:'2026-10-01',flashback:true},
  ];
  const friday = weeklyFlashbacks(posts, new Date('2026-11-27T09:00Z'));
  assert.equal(friday.week.id,'week');
  assert.equal(friday.archive.id,'old');
  assert.deepEqual(weeklyFlashbacks(posts,new Date('2026-12-01T12:00Z')),friday);
  const next = weeklyFlashbacks(posts,new Date('2026-12-03T23:00Z'));
  assert.notEqual(next.week.id,next.archive.id);
  assert.equal(next.friday,friday.friday+7);
  assert.equal(weeklyFlashbacks([posts[3]],new Date('2026-12-01T12:00Z')).week,null);
});
