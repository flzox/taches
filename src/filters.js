// Le dernier filtre choisi (personne et catégorie), gardé sur ce téléphone seulement.
const KEY = 'filtres';
export function savedFilters() {
  try {
    const { who, cat } = JSON.parse(localStorage.getItem(KEY)) || {};
    return { who: ['all', 'f', 'a', 'n'].includes(who) ? who : 'all', cat: typeof cat === 'string' ? cat : 'all' };
  } catch { return { who: 'all', cat: 'all' }; }
}
export function saveFilters(filters) {
  try { localStorage.setItem(KEY, JSON.stringify(filters)); } catch { /* le filtre reste valable jusqu'à la fermeture */ }
}
