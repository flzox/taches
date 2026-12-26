// Tout ce qui parle à Firebase.
import { initializeApp } from 'firebase/app';
import {
  getAuth, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, connectAuthEmulator, signInWithCredential,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, setDoc, updateDoc,
  deleteDoc, runTransaction, arrayUnion, arrayRemove, serverTimestamp, connectFirestoreEmulator, waitForPendingWrites,
  Timestamp, terminate, clearIndexedDbPersistence, deleteField,
} from 'firebase/firestore';
import { firebaseConfig } from './firebase-config.js';
import { clearCopy, loadCopy } from './copy.js';

const app = initializeApp(firebaseConfig);
const copy = loadCopy();
// Sur téléphone, getAuth attend le chargement de la fenêtre de connexion Google avant de rendre le compte.
// On s'en passe quand quelqu'un est déjà connecté.
const auth = copy ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }) : getAuth(app);
auth.languageCode = 'fr';
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

if (__ESSAI__) { // uniquement dans la version d'essai locale, retiré de la version en ligne
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  window.essaiConnexion = (email, name) => signInWithCredential(auth, GoogleAuthProvider.credential(
    JSON.stringify({ sub: email, email, email_verified: true, name })));
}

const settingsRef = doc(db, 'foyer', 'reglages');
const tasksRef = collection(db, 'taches');
const STARTING_CATS = [
  { id: 'travaux', name: 'Travaux' }, { id: 'enfants', name: 'Enfants' }, { id: 'quotidien', name: 'Vie quotidienne' },
];

const DATES = ['createdAt', 'updatedAt', 'doneAt'];
export const start = copy && {
  ...copy,
  tasks: copy.tasks.map((t) => ({ ...t, ...Object.fromEntries(DATES.filter((k) => t[k]).map((k) => [k, new Timestamp(t[k].seconds, t[k].nanoseconds)])) })),
};

export const onUser = (cb) => onAuthStateChanged(auth, (user) => {
  if (left) return;
  if (!user && copy) { // la connexion a expiré : on repart de l'écran de connexion complet
    clearCopy();
    location.reload();
    return;
  }
  cb(user);
});

export function signIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

let left = false;
// Efface aussi la copie locale des tâches, après avoir envoyé ce qui attendait encore.
export async function leave() {
  const sent = await Promise.race([waitForPendingWrites(db).then(() => true), new Promise((r) => setTimeout(r, 5000, false))]);
  if (!sent) return false;
  clearCopy();
  left = true;
  await signOut(auth);
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch { /* un autre onglet est ouvert */ }
  clearCopy(); // une dernière mise à jour a pu la réécrire entre-temps
  location.reload();
  return true;
}

// Chaque compte occupe une des deux places (f ou a). La première connexion prend la place libre.
export const slotOf = (settings, uid) => ['f', 'a'].find((k) => settings?.uids?.[k] === uid) || null;

export function join(user) {
  const first = (user.displayName || '').trim().split(/\s+/)[0].slice(0, 20);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(settingsRef);
    const s = snap.data() || { version: 1, names: { f: '', a: '' }, uids: { f: '', a: '' }, cats: STARTING_CATS };
    if (slotOf(s, user.uid)) return;
    const k = ['f', 'a'].find((x) => !s.uids[x]);
    if (!k) { if (!snap.exists()) tx.set(settingsRef, s); return; }
    const names = { ...s.names, [k]: s.names[k] || first };
    const uids = { ...s.uids, [k]: user.uid };
    if (snap.exists()) tx.update(settingsRef, { names, uids }); else tx.set(settingsRef, { ...s, names, uids });
  });
}

export function watch({ onSettings, onTasks, onError }) {
  const opt = { includeMetadataChanges: true };
  const stops = [
    onSnapshot(settingsRef, opt, (s) => onSettings(s.data() || null, s.metadata.fromCache), onError),
    onSnapshot(tasksRef, opt, (q) => onTasks(
      q.docs.map((d) => ({ who: 'n', cat: '', when: '', due: '', done: false, title: '', ...d.data({ serverTimestamps: 'estimate' }), id: d.id })),
      q.metadata.fromCache), onError),
  ];
  return () => stops.forEach((f) => f());
}

const fields = ({ title, who, cat, when, due }) => ({ title: title.trim(), who, cat, when, due });

export function saveTask(t) {
  return t.id
    ? setDoc(doc(tasksRef, t.id), { ...fields(t), updatedAt: serverTimestamp() }, { merge: true })
    : setDoc(doc(tasksRef), { ...fields(t), subs: t.subs || {}, done: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export const setDone = (id, done) => updateDoc(doc(tasksRef, id), { done, doneAt: done ? serverTimestamp() : null, updatedAt: serverTimestamp() });
export const removeTask = (id) => deleteDoc(doc(tasksRef, id));
export const restoreTask = ({ id, ...t }) => setDoc(doc(tasksRef, id), t);

// Sous-tâches : { id: { title, done, order } }. Chaque geste n'écrit que la sienne, pour ne rien écraser chez l'autre personne.
export const newSub = (title) => [doc(tasksRef).id, { title, done: false, order: Date.now() }];
export const setSub = (taskId, id, sub) => updateDoc(doc(tasksRef, taskId), { ['subs.' + id]: sub, updatedAt: serverTimestamp() });
export const setSubDone = (taskId, id, done) => updateDoc(doc(tasksRef, taskId), { [`subs.${id}.done`]: done, updatedAt: serverTimestamp() });
export const removeSub = (taskId, id) => updateDoc(doc(tasksRef, taskId), { ['subs.' + id]: deleteField(), updatedAt: serverTimestamp() });

export const setName = (slot, name) => updateDoc(settingsRef, { ['names.' + slot]: name.trim() });
export const addCat = (name) => updateDoc(settingsRef, { cats: arrayUnion({ id: doc(tasksRef).id, name }) });
// Les tâches ne sont pas modifiées : une catégorie inconnue s'affiche « Sans catégorie ».
export const removeCat = (cat) => updateDoc(settingsRef, { cats: arrayRemove(cat) });
