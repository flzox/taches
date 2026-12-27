import test from 'node:test';
import assert from 'node:assert/strict';
import { ends, currentWhen, group, nextDue } from '../src/dates.js';
const at = (s) => ends(new Date(s + 'T09:00:00'));

test('fins de période', () => {
  assert.deepEqual(at('2027-01-08'), { today: '2027-01-08', week: '2027-01-10', next: '2027-01-17', month: '2027-01-31' });
  assert.deepEqual(at('2027-01-10'), { today: '2027-01-10', week: '2027-01-10', next: '2027-01-17', month: '2027-01-31' }, 'dimanche');
  assert.deepEqual(at('2026-12-28'), { today: '2026-12-28', week: '2027-01-03', next: '2027-01-10', month: '2026-12-31' }, "passage d'année");
  assert.equal(at('2028-02-01').month, '2028-02-29');
  assert.equal(at('2027-03-26').next, '2027-04-04', "changement d'heure");
});
test('autour de minuit, le jour est celui du téléphone', () => {
  assert.equal(ends(new Date(2027, 0, 8, 0, 5)).today, '2027-01-08');
  assert.equal(ends(new Date(2027, 0, 8, 23, 55)).today, '2027-01-08');
});
test('une échéance choisie avant se relit au présent', () => {
  const next = { when: 'next', due: '2027-01-17' };
  assert.equal(currentWhen(next, at('2027-01-08')), 'next');
  assert.equal(currentWhen(next, at('2027-01-12')), 'week');
  assert.equal(currentWhen(next, at('2027-01-19')), 'date');
  assert.equal(currentWhen({ when: '', due: '' }, at('2027-01-08')), '');
});
test('groupes', () => {
  const t = (due) => ({ title: 'x', due });
  const g = (day, ...d) => group(d.map(t), at(day)).map((x) => x.key);
  assert.deepEqual(g('2027-01-08', '', '2027-02-01', '2027-01-31', '2027-01-17', '2027-01-10', '2027-01-08', '2027-01-07'),
    ['late', 'today', 'week', 'next', 'month', 'later', 'none']);
  assert.deepEqual(g('2027-01-11', '2027-01-10'), ['late'], '« cette semaine » est en retard le lundi suivant');
  assert.deepEqual(g('2026-12-28', '2026-12-31', '2027-01-08', '2027-01-15'), ['week', 'next', 'later']);
});
test("une tâche qui se répète revient à sa prochaine date", () => {
  const next = (due, repeat, today, repeatFrom) => nextDue({ due, repeat, repeatFrom }, today);
  assert.equal(next('2026-12-27', 's1', '2026-12-27'), '2027-01-03');
  assert.equal(next('2027-01-02', 's2', '2026-12-27'), '2027-01-16', 'cochée en avance');
  assert.equal(next('2026-12-01', 's1', '2026-12-27'), '2026-12-29', 'en retard : même jour de la semaine, sans accumuler');
  assert.equal(next('2026-12-20', 'j1', '2026-12-27'), '2026-12-28');
  assert.equal(next('2027-01-31', 'm1', '2027-01-31'), '2027-02-28');
  assert.equal(next('2027-02-28', 'm1', '2027-02-28', '2027-01-31'), '2027-03-31', 'le 31 est retrouvé après février');
  assert.equal(next('2028-02-29', 'a1', '2028-02-29'), '2029-02-28');
  assert.equal(next('2027-03-21', 's1', '2027-03-21'), '2027-03-28', "changement d'heure");
});
