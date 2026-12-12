import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData } from '../../src/lib/defaults';
import { buildBackup, toCsv, validateBackup, weightsCsv } from '../../src/lib/backup';
import { migrateData } from '../../src/lib/db';
import { buildIcs, dueReminders } from '../../src/lib/reminders';

test('Gültiges Backup wird erkannt und zusammengefasst', () => {
  const d = createInitialData('2026-12-14');
  d.profile.name = 'Test';
  d.weights.push({ date: '2026-12-14', kg: 60 });
  const r = validateBackup(JSON.stringify(buildBackup(d)));
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.summary.name, 'Test');
    assert.equal(r.summary.weights, 1);
  }
});

test('Fehlerhafte Backups werden abgelehnt', () => {
  assert.ok(!validateBackup('kein json').ok);
  assert.ok(!validateBackup(JSON.stringify({ app: 'andere-app', format: 1, data: {} })).ok);
  const d = createInitialData();
  const bad = buildBackup(d) as unknown as { data: { weights: unknown[] } };
  bad.data.weights = [{ date: '2026-02-30', kg: 60 }];
  const r = validateBackup(JSON.stringify(bad));
  assert.ok(!r.ok);
  const future = { ...buildBackup(d), format: 99 };
  assert.ok(!validateBackup(JSON.stringify(future)).ok);
});

test('Migration ergänzt fehlende Felder älterer Daten', () => {
  const m = migrateData({ profile: { name: 'Alt' } as never, settings: { kcalTarget: 2500 } as never });
  assert.equal(m.profile.name, 'Alt');
  assert.equal(m.settings.kcalTarget, 2500);
  assert.equal(m.settings.mealTimes.lunch, '13:30');
  assert.ok(m.equipment.length > 10);
  assert.deepEqual(m.sessions, []);
});

test('CSV mit Semikolon, Dezimalkomma und Escaping', () => {
  const csv = toCsv(
    ['a', 'b'],
    [
      [1.5, 'x;y'],
      ['he"llo', undefined],
    ],
  );
  assert.ok(csv.startsWith('﻿'));
  assert.match(csv, /1,5;"x;y"/);
  assert.match(csv, /"he""llo";/);
  const d = createInitialData();
  d.weights.push({ date: '2026-12-15', kg: 60.4 }, { date: '2026-12-14', kg: 60.1 });
  assert.match(weightsCsv(d), /2026-12-14;60,1\r\n2026-12-15;60,4/);
});

test('Kalenderexport enthält Wiederholung, Zeitzone und Alarm', () => {
  const ics = buildIcs(
    [
      { id: 'r1', label: 'Training', time: '06:45', enabled: true, weekdays: [1, 3, 5] },
      { id: 'r2', label: 'Aus', time: '08:00', enabled: false, weekdays: [1] },
    ],
    '2026-12-14',
    new Date('2026-12-12T10:00:00Z'),
  );
  assert.match(ics, /DTSTART;TZID=Europe\/Berlin:20261214T064500/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR/);
  assert.match(ics, /BEGIN:VALARM/);
  assert.ok(!ics.includes('SUMMARY:Aus'));
});

test('In-App-Erinnerungen: fällig im Zeitfenster, nur einmal pro Tag', () => {
  const r = [{ id: 'r1', label: 'Wasser', time: '10:00', enabled: true, weekdays: [0, 1, 2, 3, 4, 5, 6] }];
  const now = new Date('2026-12-14T09:05:00Z'); // 10:05 Berlin
  assert.equal(dueReminders(r, now, {}).length, 1);
  assert.equal(dueReminders(r, now, { r1: '2026-12-14' }).length, 0);
  assert.equal(dueReminders(r, new Date('2026-12-14T08:55:00Z'), {}).length, 0);
});
