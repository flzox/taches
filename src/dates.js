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

export const REPEAT = [
  ['', 'Jamais'], ['j1', 'Chaque jour'], ['s1', 'Chaque semaine'], ['s2', 'Toutes les 2 semaines'], ['m1', 'Chaque mois'], ['a1', 'Chaque année'],
];
// Prochaine date d'une tâche qui se répète : la première après aujourd'hui et après l'échéance actuelle.
// On compte depuis la première échéance (repeatFrom), sinon le 31 deviendrait le 28 pour toujours après février.
export function nextDue({ due, repeat, repeatFrom }, today) {
  const from = new Date((repeatFrom || due) + 'T12:00:00');
  const [unit, n] = [repeat[0], Number(repeat.slice(1))];
  const after = due > today ? due : today;
  for (let k = 1; ; k++) {
    let d;
    if (unit === 'j' || unit === 's') d = plus(from, k * n * (unit === 's' ? 7 : 1));
    else {
      const month = from.getMonth() + k * n * (unit === 'a' ? 12 : 1);
      d = new Date(from.getFullYear(), month, Math.min(from.getDate(), new Date(from.getFullYear(), month + 1, 0).getDate()), 12);
    }
    if (iso(d) > after) return iso(d);
  }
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
export const fullDay = (s) => new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// « Aujourd'hui, 18 h 05 », « Hier, … » ou « Ven. 8 janv., … »
export function moment(at, e) {
  const d = new Date(at);
  const day = iso(d);
  const name = day === e.today ? "Aujourd'hui" : day === iso(plus(new Date(e.today + 'T12:00:00'), -1)) ? 'Hier' : shortDay(day, e);
  return `${name}, ${d.getHours()} h ${pad(d.getMinutes())}`;
}
export const shortDay = (s, e) => cap(new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', {
  weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) === e.today.slice(0, 4) ? {} : { year: 'numeric' }),
}));
