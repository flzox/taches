// Lien entre l'écran et store.js. Firebase pèse l'essentiel de l'appli : on affiche d'abord la copie locale,
// puis on le charge. Les gestes faits entre-temps attendent qu'il soit prêt.
import { loadCopy } from './copy.js';

export const start = loadCopy();
let store = null;
const painted = () => new Promise((ok) => {
  requestAnimationFrame(() => setTimeout(ok));
  setTimeout(ok, 500); // une page en arrière-plan ne se dessine pas
});
const ready = (start ? painted() : Promise.resolve()).then(() => import('./store.js')).then((s) => { store = s; return s; });
const later = (name) => (...args) => ready.then((s) => s[name](...args));

// Chaque compte occupe une des deux places (f ou a).
export const slotOf = (settings, uid) => ['f', 'a'].find((k) => settings?.uids?.[k] === uid) || null;

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');
export const newSub = (title) => [newId(), { title, done: false, order: Date.now() }];
export const newComment = (text, by) => [newId(), { text, by, at: Date.now() }];

export function onUser(cb, onError) { ready.then((s) => s.onUser(cb), onError); }
export function watch(callbacks) {
  let stop = null;
  let stopped = false;
  ready.then((s) => { if (!stopped) stop = s.watch(callbacks); }, () => {}); // l'échec est signalé par onUser
  return () => { stopped = true; stop?.(); };
}
// Appelé directement : le navigateur n'ouvre la fenêtre Google que dans la foulée du toucher.
export const signIn = () => store.signIn();
export const [leave, join, saveTask, setDone, reschedule, removeTask, restoreTask, setSub, setSubDone, removeSub, setComment, removeComment, setName, setAvatar, addCat, setCatIcon, setCatOwner, removeCat] = [
  'leave', 'join', 'saveTask', 'setDone', 'reschedule', 'removeTask', 'restoreTask', 'setSub', 'setSubDone', 'removeSub', 'setComment', 'removeComment', 'setName', 'setAvatar', 'addCat', 'setCatIcon', 'setCatOwner', 'removeCat',
].map(later);
