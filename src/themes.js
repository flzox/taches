const light = (id, name, head, btn, ink, mute, line, fline, soft) => ({
  id, name, vars: { head, btn, ink, mute, line, fline, soft, acc: ink, on: '#fff', card: '#fff', rail: `color-mix(in srgb, ${soft} 55%, #fff)`, pic: '#857e90' },
});
const dark = (id, name, head, btn, ink, mute, line, fline, soft, acc, on, card, rail, pic) => ({
  id, name, dark: true, vars: { head, btn, ink, mute, line, fline, soft, acc, on, card, rail, pic },
});
// head : bandeau, soft : fond de la liste, card : cadres et champs, acc et on : boutons pleins et leur texte.
export const THEMES = [
  light('jaune', 'Jaune doux', '#fbebb8', '#fef7df', '#3d3350', '#6a6178', '#ebe7ee', '#a49bb0', '#fdf3d3'),
  light('sauge', 'Vert sauge', '#d6e6d9', '#ebf3ec', '#27402f', '#566a5c', '#e3eae4', '#93a698', '#e6f0e8'),
  light('brume', 'Bleu brume', '#d5e4f0', '#eaf2f8', '#24394e', '#56687a', '#e2e9ef', '#93a4b4', '#e5eef6'),
  light('peche', 'Pêche', '#f9dfd3', '#fdf0ea', '#4d2f2c', '#75595a', '#f0e6e2', '#b39a95', '#fcebe3'),
  light('lavande', 'Lavande', '#e2daf4', '#f1edfa', '#3a2f5c', '#665d80', '#e9e5f0', '#a39ab8', '#eeeaf9'),
  light('perle', 'Gris perle', '#dfe2e7', '#f1f2f4', '#2c323b', '#5d6470', '#e5e7ea', '#9aa0aa', '#edeff2'),
  dark('nuit', 'Nuit', '#2d2645', '#3d3559', '#ece7f7', '#aea6c5', '#3b3451', '#7a7196', '#1a1529', '#cfc3f2', '#241d38', '#2b2441', '#221c34', '#8f87a8'),
  dark('noir', 'Noir', '#1c1c1e', '#2d2d30', '#f0f0f0', '#a6a6ab', '#303033', '#77777d', '#0b0b0c', '#e6e6e6', '#161616', '#1f1f21', '#141415', '#88888e'),
];
// Une appli installée prend la couleur de la barre du haut dans sa fiche d'installation, lue à l'ouverture : une fiche par thème.
export const manifestOf = (t) => (t === THEMES[0] ? 'manifest.webmanifest' : `manifest-${t.id}.webmanifest`);
const KEY = 'theme';
export function savedTheme() {
  try { return THEMES.find((t) => t.id === localStorage.getItem(KEY)) || THEMES[0]; } catch { return THEMES[0]; }
}
export function applyTheme(t) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(t.vars)) root.style.setProperty('--' + k, v);
  root.classList.toggle('dark', !!t.dark);
  root.style.background = t.vars.card;
  root.style.colorScheme = document.querySelector('meta[name=color-scheme]').content = t.dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = t.vars.head;
  const link = document.querySelector('link[rel=manifest]');
  if (link.getAttribute('href') !== manifestOf(t)) link.href = manifestOf(t);
  // « fond » est lu par index.html avant tout le reste, pour ne pas ouvrir en blanc quand le thème est sombre.
  try { if (t.dark) localStorage.setItem('fond', t.vars.card); else localStorage.removeItem('fond'); } catch { /* fond clair à l'ouverture */ }
}
export function saveTheme(t) {
  applyTheme(t);
  try { localStorage.setItem(KEY, t.id); } catch { /* le thème reste valable jusqu'à la fermeture */ }
}
