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
import { slotOf } from './link.js';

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

// La première connexion prend la place libre.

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
      q.docs.map((d) => ({ who: 'n', cat: '', when: '', due: '', repeat: '', done: false, title: '', ...d.data({ serverTimestamps: 'estimate' }), id: d.id })),
      q.metadata.fromCache), onError),
  ];
  return () => stops.forEach((f) => f());
}

const fields = ({ title, who, cat, when, due, repeat = '', repeatFrom = '' }) => ({ title: title.trim(), who, cat, when, due, repeat, repeatFrom });

export function saveTask(t) {
  return t.id
    ? setDoc(doc(tasksRef, t.id), { ...fields(t), updatedAt: serverTimestamp() }, { merge: true })
    : setDoc(doc(tasksRef), { ...fields(t), subs: t.subs || {}, done: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export const setDone = (id, done) => updateDoc(doc(tasksRef, id), { done, doneAt: done ? serverTimestamp() : null, updatedAt: serverTimestamp() });
// Une tâche qui se répète n'est pas « faite » : la même passe à sa prochaine date. done : { idSousTâche: faite ou non }.
export const reschedule = (id, { due, when }, done) => updateDoc(doc(tasksRef, id), {
  due, when, updatedAt: serverTimestamp(), ...Object.fromEntries(Object.entries(done).map(([k, v]) => [`subs.${k}.done`, v])),
});
export const removeTask = (id) => deleteDoc(doc(tasksRef, id));
// Les dates venues de la copie locale redeviennent des dates Firestore.
const date = (v) => (Number.isInteger(v?.seconds) ? new Timestamp(v.seconds, v.nanoseconds || 0) : v ?? null);
export const restoreTask = ({ id, ...t }) => setDoc(doc(tasksRef, id), {
  ...t, createdAt: date(t.createdAt), updatedAt: date(t.updatedAt), doneAt: date(t.doneAt),
});

// Sous-tâches : { id: { title, done, order } }. Chaque geste n'écrit que la sienne, pour ne rien écraser chez l'autre personne.
export const setSub = (taskId, id, sub) => updateDoc(doc(tasksRef, taskId), { ['subs.' + id]: sub, updatedAt: serverTimestamp() });
export const setSubDone = (taskId, id, done) => updateDoc(doc(tasksRef, taskId), { [`subs.${id}.done`]: done, updatedAt: serverTimestamp() });
export const removeSub = (taskId, id) => updateDoc(doc(tasksRef, taskId), { ['subs.' + id]: deleteField(), updatedAt: serverTimestamp() });

// Commentaires : { id: { text, by, at } }, by étant la place (f ou a) de la personne et at l'heure de son téléphone.
export const setComment = (taskId, id, comment) => updateDoc(doc(tasksRef, taskId), { ['comments.' + id]: comment, updatedAt: serverTimestamp() });
export const removeComment = (taskId, id) => updateDoc(doc(tasksRef, taskId), { ['comments.' + id]: deleteField(), updatedAt: serverTimestamp() });

export const setName = (slot, name) => updateDoc(settingsRef, { ['names.' + slot]: name.trim() });
export const setAvatar = (slot, avatar) => updateDoc(settingsRef, { ['avatars.' + slot]: avatar });
// Les icônes sont à part de « cats », pour ne pas toucher aux catégories déjà enregistrées.
// « owners » donne la place (f ou a) de la personne à qui une catégorie perso appartient. C'est un tri à l'affichage, pas une protection.
// « drawings » garde le dessin d'une icône qui n'est pas dans icons.js ; drawing est absent pour les autres.
export function addCat(name, icon, drawing, owner) {
  const { id } = doc(tasksRef);
  return updateDoc(settingsRef, { cats: arrayUnion({ id, name }), ['icons.' + id]: icon, ...(drawing && { ['drawings.' + id]: drawing }), ...(owner && { ['owners.' + id]: owner }) });
}
export const setCatOwner = (id, owner) => updateDoc(settingsRef, { ['owners.' + id]: owner || deleteField() });
export const setCatIcon = (id, icon, drawing) => updateDoc(settingsRef, { ['icons.' + id]: icon, ['drawings.' + id]: drawing || deleteField() });
// Les tâches ne sont pas modifiées : une catégorie inconnue s'affiche « Sans catégorie ».
// « owners » est gardé, sinon les tâches d'une catégorie perso supprimée apparaîtraient chez l'autre personne.
export const removeCat = (cat) => updateDoc(settingsRef, { cats: arrayRemove(cat), ['icons.' + cat.id]: deleteField(), ['drawings.' + cat.id]: deleteField() });
