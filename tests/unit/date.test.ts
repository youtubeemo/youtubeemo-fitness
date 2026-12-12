import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dateKey,
  diffDays,
  isDateKey,
  range,
  weekStart,
  weekday,
  formatLong,
  greeting,
} from '../../src/lib/date';

test('Berliner Kalendertag statt UTC (kurz vor/nach Mitternacht)', () => {
  // 22:30 UTC im Winter = 23:30 Berlin -> gleicher Tag
  assert.equal(dateKey(new Date('2026-01-15T22:30:00Z')), '2026-01-15');
  // 23:30 UTC im Winter = 00:30 Berlin -> nächster Tag
  assert.equal(dateKey(new Date('2026-01-15T23:30:00Z')), '2026-01-16');
  // Sommerzeit: 22:30 UTC = 00:30 Berlin -> nächster Tag
  assert.equal(dateKey(new Date('2026-07-15T22:30:00Z')), '2026-07-16');
});

test('Sommer-/Winterzeitwechsel verschiebt keine Tage', () => {
  assert.equal(addDays('2026-03-28', 1), '2026-03-29');
  assert.equal(addDays('2026-03-29', 1), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(diffDays('2026-03-30', '2026-03-28'), 2);
  assert.equal(range('2026-10-24', '2026-10-27').length, 4);
});

test('Wochentage und Wochenbeginn (Montag)', () => {
  assert.equal(weekday('2026-12-14'), 1); // Montag
  assert.equal(weekStart('2026-12-20'), '2026-12-14'); // Sonntag gehört zur Woche ab Montag
  assert.equal(weekStart('2026-12-14'), '2026-12-14');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
});

test('Datumsvalidierung und Formatierung', () => {
  assert.ok(isDateKey('2026-02-28'));
  assert.ok(!isDateKey('2026-02-30'));
  assert.ok(!isDateKey('28.02.2026'));
  assert.equal(formatLong('2026-12-12'), 'Samstag, 12. Dezember 2026');
});

test('Begrüßung richtet sich nach Berliner Uhrzeit', () => {
  assert.equal(greeting(new Date('2026-01-15T06:00:00Z')), 'Guten Morgen'); // 07:00 Berlin
  assert.equal(greeting(new Date('2026-01-15T18:00:00Z')), 'Guten Abend'); // 19:00 Berlin
});
