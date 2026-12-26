// Copie des dernières données affichées, pour ouvrir l'appli sans attendre la connexion à Firebase.
// Elle ne sert qu'à l'affichage du départ : Firestore la remplace dès qu'il répond.
const KEY = 'copie';
export function loadCopy() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    return c?.user?.uid && c.settings?.cats && c.settings.names && Array.isArray(c.tasks) ? c : null;
  } catch { return null; }
}
export function saveCopy(copy) {
  try { localStorage.setItem(KEY, JSON.stringify(copy)); } catch { clearCopy(); }
}
export function clearCopy() {
  try { localStorage.removeItem(KEY); } catch { /* rien à effacer */ }
}
