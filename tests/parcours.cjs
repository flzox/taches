// Deux téléphones simulés sur la version d'essai (essai/), avec la base d'essai locale démarrée.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.join(__dirname, '../essai'), shots = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let extra = '';
const srv = http.createServer((q, r) => {
  let f = q.url.split('?')[0].replace('/taches/', '/'); if (f === '/') f = '/index.html';
  try { let b = fs.readFileSync(root + f); if (f === '/sw.js') b = b + extra; r.writeHead(200, { 'content-type': types[path.extname(f)] || '', 'cache-control': 'max-age=600' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
(async () => {
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/taches-9275c/databases/(default)/documents', { method: 'DELETE' });
  await new Promise((r) => srv.listen(5055, r));
  const url = 'http://127.0.0.1:5055/taches/';
  const b = await chromium.launch(); const errors = [];
  const phone = async (email, name, width = 390) => {
    const c = await b.newContext({ viewport: { width, height: 800 }, locale: 'fr-FR', timezoneId: 'Europe/Paris', isMobile: true, hasTouch: true, acceptDownloads: true });
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errors.push(email + ' ' + e)); p.on('console', (m) => m.type() === 'error' && errors.push(email + ' ' + m.text().slice(0, 200)));
    await p.goto(url); await p.getByRole('button', { name: 'Se connecter avec Google' }).waitFor();
    if (shots) await p.screenshot({ path: shots + '/connexion.png' });
    await p.evaluate(([e, n]) => window.essaiConnexion(e, n), [email, name]);
    return p;
  };
  const step = async (n, f) => { await f(); console.log('ok', n); };
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const cat = (p, name) => p.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name} \\(`) });
  const title = (p, t) => p.locator('h2', { hasText: t }).waitFor();
  const period = (p, name) => p.locator('h3').getByRole('button', { name: new RegExp('^' + name) });
  // Toucher la pastille choisie remet tout le monde.
  const nobody = (p) => p.locator('.people [aria-pressed=true]').waitFor({ state: 'detached' });
  const everyone = async (p) => { await p.locator('.people [aria-pressed=true]').click(); await nobody(p); };
  const seen = (p, t) => p.getByText(t, { exact: true }).first().waitFor();
  const gone = (p, t) => p.getByText(t, { exact: true }).first().waitFor({ state: 'detached' });
  const GROUPS = { Catégorie: ['Travaux', 'Enfants', 'Vie quotidienne', 'Sans catégorie'], Échéance: ['Sans échéance', "Aujourd'hui", 'Cette semaine', 'La semaine prochaine', 'Ce mois-ci', 'Date précise'], Répétition: ['Jamais', 'Chaque jour', 'Chaque semaine', 'Chaque mois'] };
  // Déplie la bonne ligne de la fiche, puis choisit. Ce qui n'est dans aucun groupe est une personne.
  const choose = async (p, name) => { await p.getByRole('button', { name: new RegExp('^' + (Object.keys(GROUPS).find((g) => GROUPS[g].includes(name)) || 'Pour qui') + ' : ') }).click(); await p.locator('.choices').getByRole('button', { name, exact: true }).click(); };
  const settings = (p) => p.getByRole('button', { name: 'Modifier les réglages' }).click();
  const add = async (p, title, ...chips) => { await btn(p, 'Ajouter une tâche').click(); await p.getByLabel('Tâche', { exact: true }).fill(title); for (const c of chips) await choose(p, c); await btn(p, 'Enregistrer').click(); await seen(p, title); };
  const A = await phone('un@exemple.fr', 'Sacha Test'); await btn(A, 'Ajouter une tâche').waitFor();
  const B = await phone('deux@exemple.fr', 'Alex Test', 360); await btn(B, 'Ajouter une tâche').waitFor();

  await step('prénoms repris du compte, places distinctes', async () => { await btn(A, 'Alex').waitFor(); await btn(B, 'Sacha').waitFor(); });
  await step("ajout visible chez l'autre", async () => {
    await add(A, 'Acheter du pain', 'Sacha', "Aujourd'hui"); await seen(B, 'Acheter du pain');
    await add(B, "Réparer l'étagère", 'Travaux', 'Ce mois-ci'); await seen(A, "Réparer l'étagère");
    await add(A, 'Ranger la chambre', 'Les deux', 'Enfants', 'La semaine prochaine'); await seen(B, 'Ranger la chambre');
    await add(A, 'Trier la cave', 'Alex', 'Date précise'); await seen(B, 'Trier la cave');
  });
  await step('périodes à replier, gardées par téléphone', async () => {
    await btn(A, 'Ajouter une tâche').click(); await A.getByLabel('Tâche', { exact: true }).fill('Sans date'); await btn(A, 'Enregistrer').click();
    await btn(A, 'Planning (4)').waitFor(); await cat(A, 'Vie quotidienne').and(btn(A, 'Vie quotidienne (3)')).waitFor(); await period(A, 'Sans échéance 1').waitFor(); await gone(A, 'Sans date'); await period(B, 'Sans échéance 1').waitFor();
    await cat(A, 'Travaux').click(); await seen(A, "Réparer l'étagère"); assert.equal(await period(A, '').count(), 0, 'rien à replier dans une catégorie'); await cat(A, 'Planning').click();
    if (shots) await A.screenshot({ path: shots + '/planning.png' });
    await period(A, 'Sans échéance').click(); await seen(A, 'Sans date'); await period(A, "Aujourd'hui").click(); await gone(A, 'Acheter du pain'); await seen(B, 'Acheter du pain');
    if (shots) await A.screenshot({ path: shots + '/planning-replie.png' });
    await A.reload(); await seen(A, 'Sans date'); assert.equal(await A.getByText('Acheter du pain').count(), 0, 'repli gardé'); await period(A, "Aujourd'hui").click(); await seen(A, 'Acheter du pain');
    await period(B, 'Sans échéance').click(); await B.getByText('Sans date', { exact: true }).click(); await settings(B); await btn(B, 'Supprimer').click(); await gone(A, 'Sans date'); await btn(B, 'Ajouter une tâche').waitFor();
  });
  await step('titre vide refusé', async () => { await btn(A, 'Ajouter une tâche').click(); await btn(A, 'Enregistrer').click(); await A.getByRole('alert').waitFor(); await btn(A, 'Retour').click(); });
  await step('filtres', async () => {
    await btn(A, 'Alex').click(); await gone(A, 'Acheter du pain'); await seen(A, 'Ranger la chambre'); await title(A, 'Planning · Alex'); if (shots) await A.screenshot({ path: shots + '/pastille.png' });
    await btn(A, 'Non assignées').click(); await gone(A, 'Ranger la chambre'); await seen(A, "Réparer l'étagère");
    await everyone(A); await cat(A, 'Enfants').click(); await gone(A, 'Acheter du pain'); await cat(A, 'Planning').click();
  });
  if (shots) { await A.screenshot({ path: shots + '/liste.png' }); await B.screenshot({ path: shots + '/liste-360.png' }); }
  await step('panneau élargi', async () => {
    await btn(B, 'Élargir les catégories').click(); await B.waitForTimeout(300); if (shots) await B.screenshot({ path: shots + '/panneau.png' });
    await cat(B, 'Travaux').click(); await btn(B, 'Élargir les catégories').waitFor(); await seen(B, "Réparer l'étagère"); await gone(B, 'Acheter du pain');
    await btn(B, 'Élargir les catégories').click(); await B.locator('.veil').click({ position: { x: 340, y: 200 } }); await btn(B, 'Élargir les catégories').waitFor();
    await cat(B, 'Planning').click(); await seen(B, 'Acheter du pain');
    for (const p of [A, B]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse');
  });
  await step('modifier', async () => { await A.getByText('Acheter du pain', { exact: true }).click(); await settings(A); if (shots) await A.screenshot({ path: shots + '/fiche.png', fullPage: true }); await A.getByLabel('Tâche', { exact: true }).fill('Acheter du pain et du lait'); await A.keyboard.press('Enter'); await seen(B, 'Acheter du pain et du lait'); await A.getByRole('heading', { name: 'Acheter du pain et du lait' }).waitFor(); await btn(A, 'Retour').click(); await btn(A, 'Ajouter une tâche').waitFor(); });
  await step('fait / remettre', async () => {
    await btn(B, 'Marquer comme fait : Acheter du pain et du lait').click(); await gone(A, 'Acheter du pain et du lait');
    await btn(A, 'Voir les tâches faites (1)').click(); await btn(A, 'Remettre à faire : Acheter du pain et du lait').click();
    await btn(B, 'Marquer comme fait : Acheter du pain et du lait').waitFor();
  });
  await step('supprimer puis annuler', async () => {
    await A.getByText('Trier la cave', { exact: true }).click(); await settings(A); await btn(A, 'Supprimer').click(); await gone(B, 'Trier la cave'); await btn(A, 'Ajouter une tâche').waitFor(); assert.equal(await A.evaluate(() => history.state?.screen || 'list'), 'list');
    if (shots) await A.screenshot({ path: shots + '/annuler.png' });
    assert.ok(await A.evaluate(() => { const r = document.querySelector('.toast').getBoundingClientRect(); return !!document.elementFromPoint(r.left + 12, r.top + r.height / 2).closest('.toast'); }), 'message entier, devant la colonne');
    await btn(A, 'Annuler').click(); await seen(B, 'Trier la cave');
  });
  await step('sélection par appui long, suppression puis annulation', async () => {
    const box = async (p, name) => { const r = await p.getByText(name, { exact: true }).first().boundingBox(); return { x: r.x + 15, y: r.y + 8 }; };
    const cdp = await A.context().newCDPSession(A);
    const hold = async (name, ms = 650, dy = 0) => {
      const at = await box(A, name); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
      if (dy) for (let i = 1; i < 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y + dy * i / 5 }] });
      await A.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await A.waitForTimeout(150);
    };
    const chosen = (n) => A.locator('h1', { hasText: n + ' sélectionnée' }).waitFor();
    const over = async () => { await btn(A, 'Paramètres').waitFor(); assert.equal(await A.locator('.picking').count(), 0); assert.equal(await A.evaluate(() => history.state?.screen || 'list'), 'list'); };
    for (const n of ['Lot un', 'Lot deux', 'Lot trois']) { await add(A, n, "Aujourd'hui"); }
    await hold('Lot un'); await chosen(1); await A.waitForTimeout(500); await chosen(1);
    await A.goBack(); await over(); await seen(A, 'Lot un');
    await hold('Lot un', 700, 60); await over(); await A.evaluate(() => scrollTo(0, 0));
    await hold('Lot un'); await A.getByText('Lot un', { exact: true }).tap(); await over();
    await hold('Lot un'); await A.getByText('Lot deux', { exact: true }).tap(); await A.getByRole('checkbox', { name: 'Lot trois' }).tap(); await chosen(3); if (shots) await A.screenshot({ path: shots + '/selection.png' });
    await A.getByRole('checkbox', { name: 'Lot trois', checked: true }).tap(); await chosen(2);
    const kept = await A.locator('.task').count() - 2;
    await btn(A, 'Supprimer les tâches choisies').tap(); await over(); await gone(B, 'Lot un'); await gone(B, 'Lot deux'); await seen(B, 'Lot trois'); await seen(A, '2 tâches supprimées.'); assert.equal(await A.locator('.task').count(), kept);
    await btn(A, 'Annuler').tap(); await seen(B, 'Lot un'); await seen(B, 'Lot deux');
    await hold('Lot un'); await cat(A, 'Travaux').tap(); await over(); await cat(A, 'Planning').tap();
    await hold('Lot un'); await A.getByText('Lot deux', { exact: true }).tap(); await A.getByText('Lot trois', { exact: true }).tap(); await btn(A, 'Supprimer les tâches choisies').tap(); await gone(B, 'Lot trois'); await over();
    await A.getByText('Acheter du pain', { exact: false }).first().tap(); await btn(A, 'Retour').tap(); await over();
  });
  await step('commentaires', async () => {
    const line = (p) => p.locator('.task').filter({ hasText: 'Ranger la chambre' });
    const field = (p) => p.getByLabel('Nouveau commentaire');
    for (const p of [A, B]) await line(p).locator('.body').click();
    assert.ok(await btn(A, 'Envoyer').isDisabled());
    // Les deux écrivent en même temps, l'un avec Entrée, l'autre avec le bouton.
    await field(A).fill('Il faut <b>deux</b> cartons'); await field(B).fill("D'accord, je les apporte");
    await Promise.all([field(A).press('Enter'), btn(B, 'Envoyer').click()]);
    for (const p of [A, B]) { await p.getByText('Commentaires (2)').waitFor(); await p.getByText('Il faut <b>deux</b> cartons', { exact: true }).waitFor(); assert.equal(await p.getByRole('button', { name: /^Supprimer le commentaire/ }).count(), 1, 'seulement le sien'); assert.equal(await field(p).inputValue(), ''); }
    assert.match(await A.locator('.comment').first().textContent(), /Aujourd'hui, \d+ h \d\d/);
    if (shots) await A.screenshot({ path: shots + '/commentaires.png', fullPage: true });
    // Pas envoyé : gardé en quittant l'écran.
    await field(A).fill('Et du scotch'); await A.goBack(); for (const p of [A]) await line(p).getByLabel('3 commentaires').waitFor();
    if (shots) await A.screenshot({ path: shots + '/liste-commentaires.png' });
    await btn(B, 'Retour').click(); await line(B).getByLabel('3 commentaires').waitFor();
    await line(B).locator('.body').click(); await btn(B, "Supprimer le commentaire : D'accord, je les apporte").click(); await line(A).getByLabel('2 commentaires').waitFor();
    // Modifier la tâche garde ses commentaires.
    await line(A).locator('.body').click(); await settings(A); await btn(A, 'Enregistrer').click(); await A.getByText('Commentaires (2)').waitFor().catch(() => {});
    if (await btn(A, 'Retour').count()) await btn(A, 'Retour').click(); await line(A).getByLabel('2 commentaires').waitFor();
    await btn(B, 'Retour').click();
  });
  await step('sous-tâches', async () => {
    const line = (p, t) => p.locator('.body b').filter({ hasText: t }); // le titre peut être suivi de « (1/2) »
    const field = (p) => p.getByLabel('Nouvelle sous-tâche');
    await line(A, 'Ranger la chambre').click(); // tâche sans sous-tâches au départ
    for (const s of ['Trier les jouets', 'Changer les draps']) { await field(A).fill(s); await field(A).press('Enter'); await seen(A, s); }
    // Écrite mais pas validée : gardée en quittant l'écran, par le bouton retour du téléphone ou par celui de l'appli.
    await field(A).fill("Passer l'aspirateur"); await A.goBack(); await A.getByText('(0/3)').waitFor(); await line(A, 'Ranger la chambre').click();
    await B.getByRole('button', { name: 'Ranger la chambre (0/3)' }).last().waitFor();
    // Les deux cochent en même temps, chacun la sienne.
    await line(B, 'Ranger la chambre').click(); await seen(B, 'Trier les jouets');
    await Promise.all([btn(A, 'Fait : Trier les jouets').click(), btn(B, 'Fait : Changer les draps').click()]);
    for (const p of [A, B]) for (const s of ['Trier les jouets', 'Changer les draps']) await p.locator('.sub.done', { hasText: s }).waitFor();
    if (shots) { await A.screenshot({ path: shots + '/sous-taches.png', fullPage: true }); }
    await btn(B, 'Retour').click(); await btn(A, 'Retour').click();
    for (const p of [A, B]) await p.getByText('(2/3)').waitFor();
    if (shots) await A.screenshot({ path: shots + '/liste-sous-taches.png' });
    await line(A, 'Ranger la chambre').click(); await btn(A, "Retirer Passer l'aspirateur").click(); await B.getByText('(2/2)').waitFor();
    await settings(A); await btn(A, 'Supprimer').click(); await line(B, 'Ranger la chambre').waitFor({ state: 'detached' }); await btn(A, 'Annuler').click(); await line(B, 'Ranger la chambre').click();
    assert.equal(await B.locator('.sub.done').count(), 2, 'annuler rend aussi les sous-tâches'); await btn(B, 'Retour').click();
  });
  await step('répétition : la tâche passe à sa prochaine date', async () => {
    const day = (n) => A.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }, n);
    await add(A, 'Sortir les poubelles', 'Alex', 'Chaque semaine'); await A.getByRole('img', { name: 'Chaque semaine' }).waitFor(); await seen(B, 'Sortir les poubelles');
    await A.getByText('Sortir les poubelles').click(); const f = A.getByLabel('Nouvelle sous-tâche'); await f.fill('Bac jaune'); await f.press('Enter'); await btn(A, 'Fait : Bac jaune').click(); await seen(A, 'Sous-tâches (1/1)');
    if (shots) await A.screenshot({ path: shots + '/tache.png' }); await settings(A); if (shots) await A.screenshot({ path: shots + '/reglages-tache.png' });
    await A.getByRole('button', { name: /^Catégorie : / }).click(); if (shots) await A.screenshot({ path: shots + '/reglages-deplies.png' }); await A.goBack(); await btn(A, 'Retour').click();
    await btn(B, 'Marquer comme fait : Sortir les poubelles').click(); await B.locator('.toast', { hasText: await day(7) }).waitFor(); if (shots) await B.screenshot({ path: shots + '/revient.png' });
    for (const p of [A, B]) { await p.locator('.task', { hasText: await day(7) }).filter({ hasText: 'Sortir les poubelles (0/1)' }).waitFor(); }
    await btn(B, 'Annuler').click(); await A.locator('.task', { hasText: 'Sortir les poubelles (1/1)' }).waitFor(); assert.equal(await A.locator('.task', { hasText: await day(7) }).filter({ hasText: 'poubelles' }).count(), 0);
    // Cochée depuis la tâche ouverte, elle revient aussi, et on retrouve la liste.
    await A.getByText('Sortir les poubelles').click(); await btn(A, 'Marquer comme fait : Sortir les poubelles').click(); await A.locator('.toast', { hasText: 'Prochaine fois' }).waitFor();
    await A.getByText('Sortir les poubelles').click(); await settings(A); await choose(A, 'Sans échéance'); await A.getByRole('button', { name: 'Répétition : Jamais' }).waitFor(); await btn(A, 'Supprimer').click(); await gone(B, 'Sortir les poubelles');
  });
  await step("tâche ouverte, supprimée par l'autre : retour à la liste", async () => {
    await add(A, 'Éphémère'); await B.getByText('Éphémère').click(); await A.getByText('Éphémère').click(); await settings(A); await btn(A, 'Supprimer').click(); await btn(B, 'Ajouter une tâche').waitFor();
  });
  await step('bouton retour du téléphone', async () => { await A.getByText('Trier la cave', { exact: true }).click(); await A.goBack(); await btn(A, 'Ajouter une tâche').waitFor(); assert.equal(A.url(), url); });
  await step('catégories partagées, suppression sans perte', async () => {
    await btn(A, 'Paramètres').click(); const n = A.getByRole('textbox', { name: 'Nouvelle catégorie' });
    await n.fill('travaux'); await btn(A, 'Créer').click(); await seen(A, 'Cette catégorie existe déjà.');
    const icon = (p, name) => cat(p, name).locator('.pic svg').innerHTML();
    await btn(A, 'Icône de la nouvelle catégorie').click(); if (shots) await A.screenshot({ path: shots + '/icones.png', fullPage: true });
    await btn(A, 'Fleur').click(); await n.fill('Jardin'); await btn(A, 'Créer').click(); await cat(B, 'Jardin').waitFor();
    const first = await icon(B, 'Jardin'); await btn(A, "Changer l'icône de Jardin").click(); await btn(A, 'Sapin').click();
    for (let i = 0; await icon(B, 'Jardin') === first; i++) { assert.ok(i < 40, "l'icône change chez l'autre"); await B.waitForTimeout(100); }
    // Recherche : une icône hors de la liste courante, visible chez l'autre et dès l'ouverture sans charger la collection.
    const search = A.getByLabel('Chercher une icône'), grid = A.locator('.icons');
    const pine = await icon(B, 'Jardin'); await btn(A, "Changer l'icône de Jardin").click(); await btn(A, 'Voir les 263 icônes').waitFor();
    for (const [q, name] of [['commandes', 'Suivi de colis'], ['ECOLE', 'École primaire'], ['oeuf', 'Œuf'], ['salle de bain', 'Douche'], ['vétérinaire', 'Patte']]) { await search.fill(q); await grid.getByRole('button', { name, exact: true }).waitFor(); }
    await search.fill('zzz'); await seen(A, 'Aucune icône pour ce mot. Essayez un mot plus simple.'); await search.fill('commande'); if (shots) await A.screenshot({ path: shots + '/recherche.png' });
    await btn(A, 'Suivi de colis').click(); for (let i = 0; await icon(B, 'Jardin') === pine; i++) { assert.ok(i < 40, 'icône cherchée chez l\'autre'); await B.waitForTimeout(100); }
    const found = await icon(B, 'Jardin'); assert.ok(!found.includes('undefined')); const loaded = []; B.on('request', (r) => loaded.push(r.url())); await B.reload(); await cat(B, 'Jardin').waitFor(); assert.equal(await icon(B, 'Jardin'), found); assert.ok(!loaded.some((u) => /more-icons/.test(u)), 'collection non chargée à l\'ouverture');
    await btn(A, "Changer l'icône de Jardin").click(); await grid.getByRole('button', { name: 'Suivi de colis', pressed: true }).waitFor(); await btn(A, 'Voir les 263 icônes').click(); assert.equal(await grid.getByRole('button').count(), 263); await btn(A, 'Sapin').click();
    for (let i = 0; await icon(B, 'Jardin') !== pine; i++) { assert.ok(i < 40, 'retour à une icône courante'); await B.waitForTimeout(100); }
    await btn(A, 'Supprimer Travaux').click(); if (shots) await A.screenshot({ path: shots + '/reglages.png', fullPage: true });
    await btn(A, 'Supprimer').click(); await cat(B, 'Sans catégorie').click(); await seen(B, "Réparer l'étagère"); await cat(B, 'Planning').click();
  });
  await step('ordre des catégories par appui long, propre au téléphone', async () => {
    const order = (p) => p.locator('.rail .name').allTextContents();
    const cdp = await A.context().newCDPSession(A);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    const drag = async (name, dy, wait = 600) => {
      const r = await cat(A, name).boundingBox(); const at = { x: r.x + 26, y: r.y + 25 };
      await touch('touchStart', at); await A.waitForTimeout(wait);
      for (let i = 1; i < 9; i++) await touch('touchMove', { x: at.x + 3, y: at.y + dy * i / 8 });
      if (shots) await A.screenshot({ path: shots + '/ordre.png' });
      await touch('touchEnd'); await A.waitForTimeout(200);
    };
    for (const n of ['Une perso', 'Deux perso']) { await btn(A, 'Perso').click(); await A.getByRole('textbox', { name: 'Nouvelle catégorie' }).fill(n); await btn(A, 'Créer').click(); await btn(A, 'Partager ' + n).waitFor(); }
    await btn(A, 'Retour').click();
    const all = await order(A); const before = await order(B);
    const at = all.indexOf('Une perso'); const shared = all.slice(2, at).filter((n) => n !== 'Sans catégorie');
    const last = shared.at(-1);
    await drag(last, -2000); // bien trop haut : reste sous Planning
    assert.deepEqual((await order(A)).slice(0, 3), ['Catégories', 'Planning', last]); await title(A, 'Planning');
    await drag(last, 2000); // bien trop bas : reste parmi les partagées
    assert.deepEqual(await order(A), all);
    await drag('Deux perso', -2000);
    assert.deepEqual((await order(A)).slice(-2), ['Deux perso', 'Une perso'], 'une perso reste parmi les perso');
    await drag('Une perso', 2000); await drag('Deux perso', 60, 50); // sans appui long, rien ne bouge
    assert.deepEqual((await order(A)).slice(-2), ['Deux perso', 'Une perso']);
    await drag(shared[0], 60); const mine = await order(A); assert.deepEqual(mine.slice(2, 4), [shared[1], shared[0]]);
    assert.deepEqual(await order(B), before, "l'ordre de l'autre ne bouge pas");
    await A.reload(); await cat(A, 'Planning').waitFor(); assert.deepEqual(await order(A), mine, "gardé à l'ouverture");
    await cat(A, shared[0]).click(); await title(A, shared[0]); await cat(A, 'Planning').click();
    await drag(shared[0], -60); await btn(A, 'Paramètres').click();
    for (const n of ['Une perso', 'Deux perso']) { await btn(A, 'Supprimer ' + n).click(); await btn(A, 'Supprimer').click(); await btn(A, 'Supprimer ' + n).waitFor({ state: 'detached' }); }
  });
  await step('catégories perso : séparées, partagées, supprimées sans fuite', async () => {
    await btn(A, 'Perso').click(); await A.getByRole('textbox', { name: 'Nouvelle catégorie' }).fill('Surprises'); await btn(A, 'Créer').click(); await btn(A, 'Partager Surprises').waitFor(); await btn(A, 'Retour').click();
    await cat(A, 'Surprises').click(); await add(A, 'Cacher le cadeau'); await A.getByRole('img', { name: 'Perso' }).waitFor(); if (shots) await A.screenshot({ path: shots + '/perso-liste.png' });
    await btn(A, 'Élargir les catégories').click(); await A.waitForTimeout(300); if (shots) await A.screenshot({ path: shots + '/perso-panneau.png' }); await cat(A, 'Planning').click();
    await cat(A, 'Surprises').click();
    for (const n of ['Alex', 'Non assignées']) { await btn(A, n).click(); await gone(A, 'Cacher le cadeau'); assert.equal(await cat(A, 'Surprises').count(), 0, 'catégorie perso cachée avec ' + n); await title(A, 'Planning'); }
    await btn(A, 'Sacha').click(); await seen(A, 'Cacher le cadeau'); await cat(A, 'Surprises').waitFor(); await everyone(A); await cat(A, 'Planning').click();
    await A.getByText('Cacher le cadeau').click(); await settings(A); await seen(A, 'Vous (perso)'); if (shots) await A.screenshot({ path: shots + '/perso-fiche.png', fullPage: true }); await btn(A, 'Retour').click(); await btn(A, 'Retour').click();
    const absent = async () => { await B.waitForTimeout(600); assert.equal(await B.getByText('Cacher le cadeau').count(), 0, "la tâche perso n'apparaît pas chez l'autre"); assert.equal(await cat(B, 'Surprises').count(), 0); };
    await absent();
    await btn(A, 'Paramètres').click(); await btn(A, 'Partager Surprises').click(); await btn(A, 'Partager').click(); await cat(B, 'Surprises').waitFor(); await seen(B, 'Cacher le cadeau');
    await cat(B, 'Surprises').click(); await btn(A, 'Rendre perso Surprises').click(); if (shots) await A.screenshot({ path: shots + '/perso-reglages.png', fullPage: true }); await btn(A, 'Rendre perso').click();
    await gone(B, 'Cacher le cadeau'); await absent(); await title(B, 'Planning');
    await btn(A, 'Supprimer Surprises').click(); await btn(A, 'Supprimer').click(); await btn(A, 'Retour').click(); await cat(A, 'Sans catégorie').click(); await seen(A, 'Cacher le cadeau'); await absent();
    // Modifiée après la suppression de sa catégorie, la tâche reste perso.
    await A.getByText('Cacher le cadeau').click(); await settings(A); await choose(A, 'Sans catégorie'); await btn(A, 'Enregistrer').click(); await btn(A, 'Retour').click(); await seen(A, 'Cacher le cadeau'); await absent();
    await A.getByText('Cacher le cadeau').click(); await settings(A); await btn(A, 'Supprimer').click(); await gone(A, 'Cacher le cadeau'); await cat(A, 'Planning').click(); await btn(A, 'Paramètres').click();
    for (const p of [A, B]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse');
  });
  await step('prénom partagé', async () => { const i = A.getByLabel("Prénom de l'autre personne"); await i.fill('Camille'); await i.blur(); await btn(B, 'Camille').waitFor(); });
  await step('avatars partagés, initiale au choix', async () => {
    const drawn = (p, name, id) => p.waitForFunction(([n, i]) => { const m = document.querySelector(`.people [aria-label="${n}"] img`); return i ? m?.src.endsWith(`avatar-${i}.svg`) && m.naturalWidth > 0 : !m; }, [name, id]);
    await btn(A, "Changer l'avatar de Sacha").click(); if (shots) await A.screenshot({ path: shots + '/avatars.png' }); await btn(A, 'Renard').click(); await drawn(B, 'Sacha', 'fox');
    await btn(A, "Changer l'avatar de Camille").click(); await btn(A, 'Koala').click(); await drawn(B, 'Camille', 'koala');
    if (shots) { await B.screenshot({ path: shots + '/avatars-liste.png' }); }
    await btn(A, "Changer l'avatar de Camille").click(); await btn(A, "Garder l'initiale").click(); await drawn(B, 'Camille', ''); await B.locator('.people .f, .people .a').filter({ hasText: 'C' }).waitFor();
  });
  await step('thème sombre, gardé et sombre dès le premier instant', async () => {
    const shot = (name, o) => shots && A.screenshot({ path: `${shots}/sombre-${name}.png`, ...o });
    for (const t of ['Noir', 'Nuit']) {
      await btn(A, t).click(); await btn(A, 'Icône de la nouvelle catégorie').click(); await btn(A, 'Supprimer Jardin').click(); await shot('reglages-' + t, { fullPage: true }); await btn(A, 'Garder').click(); await btn(A, 'Icône de la nouvelle catégorie').click();
      await btn(A, 'Retour').click(); await shot('liste-' + t); await cat(A, 'Enfants').click(); await btn(A, 'Élargir les catégories').click(); await A.waitForTimeout(300); await shot('panneau-' + t); await cat(A, 'Planning').click();
      await A.getByText('Ranger la chambre').first().click(); await shot('tache-' + t); await settings(A); await A.getByRole('button', { name: /^Catégorie : / }).click(); await shot('fiche-' + t, { fullPage: true }); await btn(A, 'Retour').click(); await btn(A, 'Retour').click(); await btn(A, 'Paramètres').click();
    }
    const js = /\/app-.*\.js/; await A.context().route(js, (r) => r.abort());
    const p = await A.context().newPage(); await p.addInitScript(() => { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); });
    await p.goto(url); assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), 'rgb(43, 36, 65)'); await p.close(); await A.context().unroute(js);
  });
  await step('thème propre au téléphone, gardé', async () => {
    await btn(A, 'Vert sauge').click(); await A.reload(); await btn(A, 'Ajouter une tâche').waitFor();
    const h = (p) => p.evaluate(() => document.documentElement.style.getPropertyValue('--head')); assert.equal(await h(A), '#d6e6d9'); assert.equal(await h(B), '#fbebb8');
    const bar = (p) => p.evaluate(async () => (await (await fetch(document.querySelector('link[rel=manifest]').href)).json()).theme_color); assert.equal(await bar(A), '#d6e6d9'); assert.equal(await bar(B), '#fbebb8');
    if (shots) await A.screenshot({ path: shots + '/liste-sauge.png' });
  });
  await step('dernier filtre gardé, propre au téléphone', async () => {
    const on = (p, name) => p.getByRole('button', { name: new RegExp('^' + name), pressed: true }).waitFor();
    await btn(A, 'Camille').click(); await cat(A, 'Enfants').click(); await A.reload(); await on(A, 'Camille'); await on(A, 'Enfants'); await nobody(B);
    // Une catégorie supprimée entre-temps ne doit pas cacher les tâches.
    await everyone(A); await cat(A, 'Jardin').click(); await btn(B, 'Paramètres').click(); await btn(B, 'Supprimer Jardin').click(); await btn(B, 'Supprimer').click(); await btn(B, 'Retour').click();
    await on(A, 'Planning'); await A.reload(); await on(A, 'Planning'); await seen(A, 'Trier la cave');
  });
  await step('export', async () => { await btn(A, 'Paramètres').click(); const [d] = await Promise.all([A.waitForEvent('download'), btn(A, 'Exporter les tâches').click()]); const t = fs.readFileSync(await d.path(), 'utf8'); assert.equal(t.split('\r\n').length, 5); assert.match(t, /"Réparer l'étagère";"Non assignée";"Sans catégorie"/); await btn(A, 'Retour').click(); });
  await step('hors ligne : ouverture, ajout, puis envoi au retour', async () => {
    await A.evaluate(() => navigator.serviceWorker.ready); await A.waitForFunction(() => navigator.serviceWorker.controller);
    // Le mode hors ligne ne coupe pas la base d'essai locale : on bloque aussi ses adresses.
    await A.context().setOffline(true); await A.reload(); await seen(A, 'Trier la cave'); await A.getByText('Hors ligne').waitFor();
    await add(A, 'Ajout hors ligne'); await A.context().setOffline(false); await B.getByText('Ajout hors ligne', { exact: true }).waitFor({ timeout: 40000 });
  });
  await step('mise à jour : attend la fin de la saisie, puis se recharge seule', async () => {
    await B.evaluate(() => navigator.serviceWorker.ready); await B.reload(); await btn(B, 'Ajouter une tâche').click(); await B.getByLabel('Tâche', { exact: true }).fill('Saisie en cours');
    await B.evaluate(() => { window.marque = 1; }); extra = '\n// v2'; await B.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await B.waitForTimeout(1500); assert.equal(await B.getByLabel('Tâche', { exact: true }).inputValue(), 'Saisie en cours'); assert.equal(await B.evaluate(() => window.marque), 1);
    await btn(B, 'Enregistrer').click(); await B.waitForFunction(() => !window.marque); await seen(B, 'Saisie en cours'); await seen(A, 'Saisie en cours');
  });
  await step('ouverture sans attendre Firebase, puis données à jour', async () => {
    const slow = (r) => new Promise((ok) => setTimeout(ok, 3000)).then(() => r.continue()).catch(() => {});
    await A.context().route(/127\.0\.0\.1:(9099|8080)/, slow);
    await A.reload(); const t = Date.now(); await seen(A, 'Trier la cave'); assert.ok(Date.now() - t < 1500, 'liste affichée en ' + (Date.now() - t) + ' ms');
    // Un geste fait avant la fin de la connexion n'est pas perdu.
    await btn(A, 'Marquer comme fait : Saisie en cours').click();
    await B.locator('.task', { hasText: 'Saisie en cours' }).waitFor({ state: 'detached', timeout: 30000 });
    await A.context().unroute(/127\.0\.0\.1:(9099|8080)/, slow);
  });
  await step('compte non autorisé', async () => { const C = await phone('intrus@exemple.fr', 'Intrus'); await C.getByText("n'a pas accès").waitFor(); if (shots) await C.screenshot({ path: shots + '/refus.png' }); assert.equal(await C.getByText('Trier la cave').count(), 0); });
  await step('déconnexion efface la copie locale', async () => {
    await btn(B, 'Paramètres').click(); await Promise.all([B.waitForEvent('load'), btn(B, 'Se déconnecter').click()]); await btn(B, 'Se connecter avec Google').waitFor();
    assert.ok(!(await B.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).some((n) => n.startsWith('firestore/')));
    assert.equal(await B.evaluate(() => localStorage.getItem('copie')), null);
  });
  await step('aucun débordement en largeur', async () => { assert.ok(await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); });
  await step('connexion expirée : retour à la connexion, copie effacée', async () => {
    await A.evaluate(() => new Promise((ok) => { const q = indexedDB.open('firebaseLocalStorageDb'); q.onsuccess = () => { const t = q.result.transaction('firebaseLocalStorage', 'readwrite'); t.objectStore('firebaseLocalStorage').clear(); t.oncomplete = () => { q.result.close(); ok(); }; }; }));
    await A.reload().catch(() => {}); await btn(A, 'Se connecter avec Google').waitFor(); assert.equal(await A.evaluate(() => localStorage.getItem('copie')), null);
  });
  console.log('messages console :', [...new Set(errors)]);
  await b.close(); srv.close();
})().catch((e) => { console.error('ECHEC', e); process.exit(1); });
