// À lancer avec la base d'essai locale démarrée (règles avec un@exemple.fr et deux@exemple.fr).
import test, { after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection } from 'firebase/firestore';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').replace('ADRESSE_1', 'un@exemple.fr').replace('ADRESSE_2', 'deux@exemple.fr');
const env = await initializeTestEnvironment({ projectId: 'regles-essai', firestore: { host: '127.0.0.1', port: 8080, rules } });
const as = (email, email_verified = true) => env.authenticatedContext(email, { email, email_verified }).firestore();
beforeEach(() => env.clearFirestore());
after(() => env.cleanup());

test('les deux comptes lisent et écrivent', async () => {
  for (const m of ['un@exemple.fr', 'Deux@Exemple.fr']) {
    const db = as(m);
    await assertSucceeds(setDoc(doc(db, 'taches/x'), { title: 'Pain', done: false }));
    await assertSucceeds(updateDoc(doc(db, 'taches/x'), { done: true }));
    await assertSucceeds(getDocs(collection(db, 'taches')));
    await assertSucceeds(deleteDoc(doc(db, 'taches/x')));
    await assertSucceeds(setDoc(doc(db, 'foyer/reglages'), { cats: [] }));
  }
});
test('tous les autres sont refusés', async () => {
  for (const db of [as('intrus@exemple.fr'), as('un@exemple.fr', false), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDocs(collection(db, 'taches')));
    await assertFails(getDoc(doc(db, 'foyer/reglages')));
    await assertFails(setDoc(doc(db, 'taches/x'), { title: 'Pain' }));
    await assertFails(setDoc(doc(db, 'foyer/reglages'), {}));
  }
});
test('titre vide, réglages supprimés et autres documents refusés', async () => {
  const db = as('un@exemple.fr');
  await assertFails(setDoc(doc(db, 'taches/x'), { title: '' }));
  await assertFails(deleteDoc(doc(db, 'foyer/reglages')));
  await assertFails(setDoc(doc(db, 'autre/x'), { a: 1 }));
});
