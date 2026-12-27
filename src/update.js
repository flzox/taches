// Mise à jour transparente : la nouvelle version se télécharge seule, puis la page se recharge
// quand personne n'est en train de saisir quelque chose et que les derniers gestes sont enregistrés.
let busy = false;
let waiting = false;
const writing = new Set();
const apply = () => { if (waiting && !busy && !writing.size) location.reload(); };
// Recharger trop tôt perdrait le geste. Hors ligne, la confirmation n'arrive pas : après 5 secondes,
// il est écrit dans le téléphone et partira au retour du réseau.
export function track(write) {
  const over = () => { if (writing.delete(write)) apply(); };
  writing.add(write);
  write.then(over, over);
  setTimeout(over, 5000);
}
export function setBusy(b) { busy = b; apply(); }

export async function keepUpToDate() {
  if (!('serviceWorker' in navigator)) return;
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) { waiting = true; apply(); } });
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const check = () => { if (!document.hidden) reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', check);
    setInterval(check, 3600000);
  } catch (err) { console.error(err); }
}
