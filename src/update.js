// Mise à jour transparente : la nouvelle version se télécharge seule, puis la page se recharge
// quand personne n'est en train de saisir quelque chose.
let busy = false;
let waiting = false;
const apply = () => { if (waiting && !busy) location.reload(); };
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
