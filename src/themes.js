export const THEMES = [
  { id: 'jaune', name: 'Jaune doux', head: '#fbebb8', btn: '#fef7df', ink: '#3d3350', mute: '#6a6178', line: '#ebe7ee', fline: '#a49bb0', soft: '#fdf3d3' },
  { id: 'sauge', name: 'Vert sauge', head: '#d6e6d9', btn: '#ebf3ec', ink: '#27402f', mute: '#566a5c', line: '#e3eae4', fline: '#93a698', soft: '#e6f0e8' },
  { id: 'brume', name: 'Bleu brume', head: '#d5e4f0', btn: '#eaf2f8', ink: '#24394e', mute: '#56687a', line: '#e2e9ef', fline: '#93a4b4', soft: '#e5eef6' },
  { id: 'peche', name: 'Pêche', head: '#f9dfd3', btn: '#fdf0ea', ink: '#4d2f2c', mute: '#75595a', line: '#f0e6e2', fline: '#b39a95', soft: '#fcebe3' },
];
// Une appli installée prend la couleur de la barre du haut dans sa fiche d'installation, lue à l'ouverture : une fiche par thème.
export const manifestOf = (t) => (t === THEMES[0] ? 'manifest.webmanifest' : `manifest-${t.id}.webmanifest`);
const KEY = 'theme';
export function savedTheme() {
  try { return THEMES.find((t) => t.id === localStorage.getItem(KEY)) || THEMES[0]; } catch { return THEMES[0]; }
}
export function applyTheme(t) {
  for (const k of ['head', 'btn', 'ink', 'mute', 'line', 'fline', 'soft']) document.documentElement.style.setProperty('--' + k, t[k]);
  document.querySelector('meta[name=theme-color]').content = t.head;
  const link = document.querySelector('link[rel=manifest]');
  if (link.getAttribute('href') !== manifestOf(t)) link.href = manifestOf(t);
}
export function saveTheme(t) {
  applyTheme(t);
  try { localStorage.setItem(KEY, t.id); } catch { /* le thème reste valable jusqu'à la fermeture */ }
}
