// Dates en heure locale du téléphone, au format AAAA-MM-JJ. Une semaine va du lundi au dimanche.
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

export const WHEN = [
  ['', 'Sans échéance'], ['today', "Aujourd'hui"], ['week', 'Cette semaine'],
  ['next', 'La semaine prochaine'], ['month', 'Ce mois-ci'], ['date', 'Date précise'],
];

export function ends(now = new Date()) {
  const toSunday = (7 - now.getDay()) % 7;
  return {
    today: iso(now),
    week: iso(plus(now, toSunday)),
    next: iso(plus(now, toSunday + 7)),
    month: iso(new Date(now.getFullYear(), now.getMonth() + 1, 0, 12)),
  };
}

// « La semaine prochaine » choisi il y a huit jours vaut « Cette semaine » aujourd'hui.
export function currentWhen(task, e) {
  if (!task.due) return '';
  if (task.when === 'date' || e[task.when] === task.due) return task.when;
  return ['today', 'week', 'next', 'month'].find((k) => e[k] === task.due) || 'date';
}

export function group(tasks, e) {
  const byDue = (a, b) => (a.due || '').localeCompare(b.due || '') || a.title.localeCompare(b.title, 'fr');
  const out = { late: [], today: [], week: [], next: [], month: [], later: [], none: [] };
  for (const t of [...tasks].sort(byDue)) {
    const d = t.due;
    out[!d ? 'none' : d < e.today ? 'late' : d === e.today ? 'today' : d <= e.week ? 'week'
      : d <= e.next ? 'next' : d <= e.month ? 'month' : 'later'].push(t);
  }
  return [
    ['late', 'En retard'], ['today', "Aujourd'hui"], ['week', 'Cette semaine'], ['next', 'La semaine prochaine'],
    ['month', 'Ce mois-ci'], ['later', 'Plus tard'], ['none', 'Sans échéance'],
  ].map(([key, label]) => ({ key, label, items: out[key] })).filter((g) => g.items.length);
}

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
export const longDay = (d) => cap(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
export const shortDay = (s, e) => cap(new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', {
  weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) === e.today.slice(0, 4) ? {} : { year: 'numeric' }),
}));
