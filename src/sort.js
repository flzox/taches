// Ranger la colonne des catégories : appui long sur une icône, puis glisser.
// Une catégorie ne se déplace que parmi celles de son côté (data-side), donc une perso ne peut pas devenir partagée ainsi, ni l'inverse.
// Pendant le geste, rien ne change de place dans la page : les boutons sont seulement décalés à l'affichage.
export function sorter(onSort) {
  let press = null; // { id, el, x, y } depuis le toucher
  let lift = null; // le bouton soulevé et ceux de son côté
  let quiet = false; // le clic du relâchement ne doit pas ouvrir la catégorie
  const settle = (keep) => {
    if (press) clearTimeout(press.timer);
    press = null;
    if (!lift) return;
    const { nav, peers, from, to, timer } = lift;
    lift = null;
    clearInterval(timer);
    nav.classList.remove('sorting');
    for (const p of peers) { p.style.transform = ''; p.classList.remove('lifted'); }
    quiet = true;
    setTimeout(() => { quiet = false; }, 80);
    if (!keep || to === from) return;
    const ids = peers.map((p) => p.dataset.cat);
    ids.splice(to, 0, ...ids.splice(from, 1));
    onSort(ids);
  };
  const place = () => {
    const { nav, el, peers, from, h } = lift;
    const room = 10;
    const gap = Math.max(-from * h - room, Math.min((peers.length - 1 - from) * h + room, press.at - press.y + nav.scrollTop - lift.scroll));
    lift.to = Math.max(0, Math.min(peers.length - 1, from + Math.round(gap / h)));
    el.style.transform = `translateY(${gap}px)`;
    peers.forEach((p, i) => {
      if (p !== el) p.style.transform = i > from && i <= lift.to ? `translateY(${-h}px)` : i < from && i >= lift.to ? `translateY(${h}px)` : '';
    });
  };
  // Longue colonne : elle défile quand le doigt arrive près d'un bord.
  const edge = () => {
    const { nav } = lift;
    const box = nav.getBoundingClientRect();
    const top = Math.max(box.top, 0);
    const step = press.at < top + 40 ? -6 : press.at > Math.min(box.bottom, innerHeight) - 40 ? 6 : 0;
    if (step) { nav.scrollTop += step; place(); }
  };
  const start = (nav) => {
    const { el } = press;
    const peers = [...nav.querySelectorAll('[data-cat]')].filter((p) => p.dataset.side === el.dataset.side);
    if (!el.isConnected || peers.length < 2) return;
    const from = peers.indexOf(el);
    lift = { nav, el, peers, from, to: from, h: el.offsetHeight, scroll: nav.scrollTop, timer: setInterval(edge, 16) };
    nav.classList.add('sorting');
    el.classList.add('lifted');
    navigator.vibrate?.(15);
  };
  const down = (ev) => {
    const el = ev.target.closest('[data-cat]');
    if (press || !el || ev.button !== 0) return;
    const nav = ev.currentTarget;
    press = { id: ev.pointerId, el, x: ev.clientX, y: ev.clientY, at: ev.clientY, timer: setTimeout(() => start(nav), 450) };
  };
  const move = (ev) => {
    if (press?.id !== ev.pointerId) return;
    if (lift) { press.at = ev.clientY; place(); } else if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 10) settle();
  };
  const up = (ev) => { if (press?.id === ev.pointerId) settle(ev.type === 'pointerup'); };
  const stopScroll = (ev) => { if (lift) ev.preventDefault(); };
  const noMenu = (ev) => { if (ev.target.closest('[data-cat]')) ev.preventDefault(); };
  const hush = (ev) => { if (quiet) { ev.stopPropagation(); ev.preventDefault(); } };
  let nav = null;
  return (el) => { // à donner comme « ref » à la colonne
    const act = el ? 'addEventListener' : 'removeEventListener';
    if (!el) settle(false);
    const target = el || nav;
    nav = el;
    target?.[act]('pointerdown', down);
    target?.[act]('touchmove', stopScroll, { passive: false });
    target?.[act]('contextmenu', noMenu);
    target?.[act]('click', hush, true);
    window[act]('pointermove', move);
    window[act]('pointerup', up);
    window[act]('pointercancel', up);
  };
}
