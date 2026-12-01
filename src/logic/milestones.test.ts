import { describe, expect, test } from 'vitest';
import { journey, plan } from '../data';
import { achievedMilestones, backupDue, journeyPosition, messageFor, parseMessages, toCelebrate, type MilestoneInputs } from './milestones';

const base: MilestoneInputs = {
  todayISO: '2027-03-10',
  sessionCount: 0,
  trainingWeek: 1,
  maxTwoDumbbellKg: 0,
  rowMeters: 0,
  alcoholFreeDays: 0,
  weekCompleted: false,
  weekStart: '2027-03-08',
  startDate: '2026-11-30',
};
const ids = (x: Partial<MilestoneInputs>) => achievedMilestones(plan, journey, { ...base, ...x }).map((m) => m.id);

describe('milestones', () => {
  test('nothing at the very start', () => {
    expect(ids({})).toEqual([]);
  });

  test('session counts, phases, first 10 kg per dumbbell', () => {
    expect(ids({ sessionCount: 12 })).toEqual(['sessions:1', 'sessions:10']);
    expect(ids({ trainingWeek: 5 })).toEqual(['phase:1']);
    expect(ids({ trainingWeek: 4 })).toEqual([]);
    expect(ids({ maxTwoDumbbellKg: 8 })).toEqual([]);
    expect(ids({ maxTwoDumbbellKg: 10 })).toEqual(['weight10']);
  });

  test('rowing journey: Trakai after 28 km, Kaunas after 103 km, Vilnius closes the loop', () => {
    expect(ids({ rowMeters: 27_999 })).toEqual([]);
    expect(ids({ rowMeters: 28_000 })).toEqual(['city:trakai:0']);
    expect(ids({ rowMeters: 110_000 })).toEqual(['city:trakai:0', 'city:kaunas:0']);
    const lap = ids({ rowMeters: (journey.loopKm + 30) * 1000 });
    expect(lap).toContain('city:vilnius:1');
    expect(lap).toContain('city:trakai:1');
    const pos = journeyPosition(journey, 110_000);
    expect(pos.last.id).toBe('kaunas');
    expect(pos.next.id).toBe('raseiniai');
    expect(pos.toNextKm).toBeCloseTo(78);
  });

  test('coasters, week goal, birthday and anniversary', () => {
    expect(ids({ alcoholFreeDays: 30 })).toEqual(['coasters:7', 'coasters:30']);
    expect(ids({ weekCompleted: true })).toEqual(['week:2027-03-08']);
    expect(ids({ birthday: '03-10' })).toEqual(['birthday:2027']);
    expect(ids({ todayISO: '2027-11-30' })).toEqual(['anniversary:1']);
    expect(ids({ todayISO: '2026-11-30' })).toEqual([]);
  });

  test('after a long break only the highest unseen of each kind is shown, but all are marked seen', () => {
    const all = achievedMilestones(plan, journey, { ...base, sessionCount: 30, alcoholFreeDays: 8, weekCompleted: true });
    const r = toCelebrate(all, new Set(['sessions:1']));
    expect(r.show.map((m) => m.id)).toEqual(['sessions:25', 'coasters:7', 'week:2027-03-08']);
    expect(r.markSeen).toEqual(['sessions:10', 'sessions:25', 'coasters:7', 'week:2027-03-08']);
    expect(toCelebrate(all, new Set(r.markSeen.concat('sessions:1'))).show).toEqual([]);
  });

  test('messages from the son: by key, by kind, in the right language', () => {
    const map = parseMessages(
      JSON.stringify({ app: 'tevuks_fit_messages', messages: { sessions_10: { lt: 'Šaunu!', de: 'Super!' }, week: 'Gut gemacht, Tėvuk!' } }),
    );
    const [, ten] = achievedMilestones(plan, journey, { ...base, sessionCount: 10 });
    expect(messageFor(map, ten, 'lt')).toBe('Šaunu!');
    expect(messageFor(map, ten, 'en')).toBe('Šaunu!');
    const [week] = achievedMilestones(plan, journey, { ...base, weekCompleted: true });
    expect(messageFor(map, week, 'de')).toBe('Gut gemacht, Tėvuk!');
    expect(() => parseMessages('{"messages":{}}')).toThrow('notMessages');
  });
});

describe('backup reminder', () => {
  const D = 86_400_000;
  const now = 100 * D;
  test('not before 3 sessions and a week of training', () => {
    expect(backupDue({ now, sessions: [now - 10 * D, now - 9 * D] })).toBe(false);
    expect(backupDue({ now, sessions: [now - 5 * D, now - 4 * D, now - D] })).toBe(false);
    expect(backupDue({ now, sessions: [now - 8 * D, now - 4 * D, now - D] })).toBe(true);
  });
  test('every 14 days after the last backup; "later" waits 3 days', () => {
    const s = [now - 60 * D, now - 50 * D, now - 40 * D];
    expect(backupDue({ now, sessions: s, lastBackupAt: now - 13 * D })).toBe(false);
    expect(backupDue({ now, sessions: s, lastBackupAt: now - 14 * D })).toBe(true);
    expect(backupDue({ now, sessions: s, lastBackupAt: now - 20 * D, snoozedAt: now - 2 * D })).toBe(false);
    expect(backupDue({ now, sessions: s, lastBackupAt: now - 20 * D, snoozedAt: now - 3 * D })).toBe(true);
  });
});
