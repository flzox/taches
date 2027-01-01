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

// Les périodes repliées dans « Planning », gardées elles aussi sur ce téléphone. Au départ, seule « Sans échéance » l'est.
const FOLDED = 'replis';
export function savedFolded() {
  try {
    const keys = JSON.parse(localStorage.getItem(FOLDED));
    return Array.isArray(keys) ? keys : ['none'];
  } catch { return ['none']; }
}
export function saveFolded(keys) {
  try { localStorage.setItem(FOLDED, JSON.stringify(keys)); } catch { /* le repli reste valable jusqu'à la fermeture */ }
}

// L'ordre des catégories dans la colonne, propre à ce téléphone. Celles qui n'y sont pas encore viennent à la fin.
const ORDER = 'ordre';
export function savedOrder() {
  try {
    const ids = JSON.parse(localStorage.getItem(ORDER));
    return Array.isArray(ids) ? ids : [];
  } catch { return []; }
}
export function saveOrder(ids) {
  try { localStorage.setItem(ORDER, JSON.stringify(ids)); } catch { /* l'ordre reste valable jusqu'à la fermeture */ }
}
export const inOrder = (cats, ids) => {
  const rank = (c) => (ids.includes(c.id) ? ids.indexOf(c.id) : ids.length);
  return [...cats].sort((a, b) => rank(a) - rank(b));
};
