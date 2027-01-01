import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import * as store from './link.js';
import { REPEAT, WHEN, currentWhen, ends, fullDay, group, iso, moment, nextDue, shortDay } from './dates.js';
import { THEMES, applyTheme, saveTheme, savedTheme } from './themes.js';
import AVATARS, { avatarOf, avatarUrl } from './avatars.js';
import { toCsv } from './csv.js';
import { clearCopy, saveCopy } from './copy.js';
import { inOrder, saveFilters, saveFolded, saveOrder, savedFilters, savedFolded, savedOrder } from './filters.js';
import { BUBBLE_ICON, DAY_ICON, EDIT_ICON, ICONS, LOCK_ICON, NONE_ICON, PLANNING_ICON, PLUS_ICON, REPEAT_ICON, SEND_ICON, USER_ICON, iconOf } from './icons.js';
import { sorter } from './sort.js';
import { byTime, progress, sorted } from './subs.js';
import { keepUpToDate, setBusy, track } from './update.js';

const NONE = 'Sans catégorie';
const Icon = ({ d, size = 24, w = 2, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={w}
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{children}<path d={d} /></svg>
);
const GEAR = 'M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14.1 2.5H9.9l-.4 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4.2l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.3.9 2-3.4z';
const CHECK = 'M5 12.5l4.500 4.500L19 7.500';

const Drawing = ({ svg, size = 21 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
);

const Chip = ({ on, onClick, children }) => (
  <button type="button" class="chip" aria-pressed={on} onClick={onClick}>{children}</button>
);
const nameIn = (list, k) => list.find(([x]) => x === k)?.[1];
const Head = ({ title }) => (
  <header class="bar"><button type="button" class="icon" aria-label="Retour" onClick={() => history.back()}>
    <Icon d="M15 5l-7 7 7 7" /></button><h1>{title}</h1></header>
);

function useToday() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow((old) => (iso(old) === iso(new Date()) ? old : new Date()));
    const id = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return now;
}

function App() {
  const [user, setUser] = useState(store.start?.user);
  // Tout ce qui est enregistré, y compris les catégories perso de l'autre personne, retirées avant l'affichage.
  const [allSettings, setSettings] = useState(store.start?.settings || null);
  const [allTasks, setTasks] = useState(store.start?.tasks || null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const [screen, setScreen] = useState('list');
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [who, setWho] = useState(() => savedFilters().who);
  const [cat, setCat] = useState(() => savedFilters().cat);
  const [folded, setFolded] = useState(savedFolded);
  const [order, setOrder] = useState(savedOrder);
  const [rail] = useState(() => sorter((ids) => setOrder((old) => {
    const next = [...ids, ...old.filter((id) => !ids.includes(id))];
    saveOrder(next);
    return next;
  })));
  const [showDone, setShowDone] = useState(false);
  const [wide, setWide] = useState(false);
  const [toast, setToast] = useState(null);
  const [picked, setPicked] = useState(null); // tâches choisies par appui long, null hors sélection
  const press = useRef({});
  const now = useToday();
  const e = ends(now);
  const joining = useRef(false);

  useEffect(() => store.onUser(setUser, (err) => {
    console.error(err);
    if (store.start) setOffline(true); else setError('load');
  }), []);
  useEffect(() => {
    if (!user) return undefined;
    return store.watch({
      onSettings: (s, cached) => {
        if (s) setSettings(s);
        if (!cached && !store.slotOf(s, user.uid) && !joining.current) {
          joining.current = true;
          store.join(user).catch(fail).finally(() => { joining.current = false; });
        }
      },
      onTasks: (t, cached) => { if (t.length || !cached) setTasks(t); setOffline(cached); },
      onError: fail,
    });
  }, [user?.uid]);
  useEffect(() => {
    if (error) clearCopy();
    else if (user && allSettings && allTasks) saveCopy({ user: { uid: user.uid, email: user.email }, settings: allSettings, tasks: allTasks });
  }, [user, allSettings, allTasks, error]);
  useEffect(() => {
    const back = () => {
      setScreen(history.state?.screen || 'list');
      setPicked(null);
      setTimeout(() => { history.scrollRestoration = 'auto'; }, 100);
    };
    addEventListener('popstate', back);
    // Après une recharge, on repart de la liste.
    if (history.state?.screen) history.replaceState(null, '');
    return () => removeEventListener('popstate', back);
  }, []);
  useEffect(() => { scrollTo(0, 0); }, [screen]);
  useEffect(() => { setBusy(screen !== 'list' || !!picked); }, [screen, !picked]);
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(setToast, 6000, null);
    return () => clearTimeout(id);
  }, [toast]);

  function fail(err) {
    console.error(err);
    if (err.code === 'not-found') return; // la tâche vient d'être supprimée par l'autre personne
    if (err.code === 'permission-denied') setError('denied');
    else if (err.code !== 'unavailable') setToast({ text: "La modification n'a pas pu être enregistrée." });
  }
  const go = (s) => { history.pushState({ screen: s }, ''); setScreen(s); };
  const run = (p) => { track(p); p.catch(fail); };

  if (error === 'load') {
    return (<Message text="L'appli n'a pas pu se charger."><button type="button" class="primary" onClick={() => location.reload()}>Réessayer</button></Message>);
  }
  if (user === undefined) return <Message text="Chargement…" />;
  if (!user) return <Login />;
  if (error === 'denied') return <Denied user={user} />;
  if (!allSettings || !allTasks) return <Message text={navigator.onLine ? 'Chargement…' : 'Connectez-vous à Internet pour la première ouverture.'} />;

  const mySlot = store.slotOf(allSettings, user.uid) || 'f';
  const other = mySlot === 'f' ? 'a' : 'f';
  const own = (id) => allSettings.owners?.[id] === mySlot; // catégorie perso, même supprimée depuis
  const visible = (id) => !allSettings.owners?.[id] || own(id);
  const settings = { ...allSettings, cats: [...inOrder(allSettings.cats.filter((c) => !allSettings.owners?.[c.id]), order), ...inOrder(allSettings.cats.filter((c) => own(c.id)), order)] };
  const tasks = allTasks.filter((t) => visible(t.cat));
  const label = (k) => ({ b: 'Les deux', n: 'Non assignée' }[k] || settings.names[k] || (k === mySlot ? 'Moi' : 'Autre'));
  const catName = (id) => settings.cats.find((c) => c.id === id)?.name || NONE;
  const known = (id) => (settings.cats.some((c) => c.id === id) ? id : '');
  const tick = (t) => {
    if (!t.repeat || !t.due || t.done) { run(store.setDone(t.id, !t.done)); return; }
    const due = nextDue(t, e.today);
    const subs = Object.entries(t.subs || {});
    run(store.reschedule(t.id, { due, when: 'date' }, Object.fromEntries(subs.map(([k]) => [k, false]))));
    setToast({ text: `Fait. Prochaine fois : ${shortDay(due, e).toLowerCase()}`, undo: () => run(store.reschedule(t.id, t, Object.fromEntries(subs.map(([k, s]) => [k, s.done])))) });
  };
  const edit = (t) => { setDraft({ ...t, cat: known(t.cat) || (own(t.cat) ? t.cat : ''), when: currentWhen(t, e) }); go('form'); };
  // Une initiale par personne, deux lettres si les prénoms commencent pareil.
  const initials = (k) => {
    const [a, b] = [k, k === 'f' ? 'a' : 'f'].map((x) => [...label(x)]);
    const first = a[0].toUpperCase();
    return first === b[0].toUpperCase() ? first + (a[1] || '') : first;
  };
  const face = (k) => <i key={k} class={k}>{k !== 'n' && (avatarOf(settings, k) ? <img src={avatarUrl(avatarOf(settings, k))} alt="" /> : initials(k))}</i>;
  const ctx = { settings, tasks, e, mySlot, other, label, catName, known, own, run, tick, edit, setToast, user, initials, face };

  if (screen === 'task') return <Task key={openId} {...ctx} task={tasks.find((t) => t.id === openId)} />;
  if (screen === 'form' && draft) {
    return <Form {...ctx} draft={draft} setDraft={setDraft} />;
  }
  if (screen === 'set') return <Settings {...ctx} />;

  // Les catégories perso n'ont rien à montrer pour l'autre personne ni pour les tâches non assignées.
  const listed = (id) => who === 'all' || who === mySlot || !own(id);
  const activeCat = cat === 'all' || cat === '' || (known(cat) && listed(cat)) ? cat : 'all';
  const mine = (t) => who === 'all' || (own(t.cat) ? who === mySlot : t.who === who || (t.who === 'b' && who !== 'n'));
  const seen = tasks.filter((t) => mine(t) && (activeCat === 'all' || known(t.cat) === activeCat));
  const todo = seen.filter((t) => !t.done);
  const done = seen.filter((t) => t.done).sort((a, b) => (b.doneAt?.seconds || 0) - (a.doneAt?.seconds || 0));
  const groups = group(todo, e);
  if (showDone && done.length) groups.push({ key: 'done', label: 'Fait', items: done });

  const open = (t) => { setOpenId(t.id); go('task'); };
  // Sélection de plusieurs tâches. Seules les tâches affichées comptent : on n'efface rien qu'on ne voit pas.
  const chosen = picked && seen.filter((t) => picked.includes(t.id) && (!t.done || showDone));
  const startPicking = (id) => {
    clearTimeout(press.current.timer);
    if (picked) return;
    history.scrollRestoration = 'manual'; // la liste ne doit pas bouger quand on quitte la sélection
    history.pushState({ screen: 'list' }, '');
    setPicked([id]);
    setToast(null);
    setWide(false);
  };
  const stopPicking = () => { setPicked(null); history.back(); };
  const togglePicked = (id) => {
    const next = picked.includes(id) ? chosen.filter((t) => t.id !== id).map((t) => t.id) : [...picked, id];
    if (next.length) setPicked(next); else stopPicking();
  };
  const removePicked = () => {
    chosen.forEach((t) => run(store.removeTask(t.id)));
    setToast({ text: chosen.length > 1 ? `${chosen.length} tâches supprimées.` : 'Tâche supprimée.', undo: () => chosen.forEach((t) => run(store.restoreTask(t))) });
    stopPicking();
  };
  const pressing = (id) => ({
    onPointerDown: (ev) => {
      clearTimeout(press.current.timer);
      press.current = { down: true, x: ev.clientX, y: ev.clientY };
      if (!picked && ev.button === 0) press.current.timer = setTimeout(() => { press.current.held = true; navigator.vibrate?.(15); startPicking(id); }, 450);
    },
    onPointerMove: (ev) => { if (Math.hypot(ev.clientX - press.current.x, ev.clientY - press.current.y) > 10) clearTimeout(press.current.timer); },
    onPointerUp: () => { clearTimeout(press.current.timer); press.current.down = false; },
    onPointerCancel: () => { clearTimeout(press.current.timer); press.current.down = false; },
    onContextMenu: (ev) => { ev.preventDefault(); if (!picked) { press.current.held = press.current.down; startPicking(id); } },
    // Le relâchement de l'appui long ne doit ni ouvrir ni cocher la tâche ; pendant la sélection, toucher la tâche la choisit.
    onClickCapture: (ev) => {
      if (!press.current.held && !picked) return;
      ev.stopPropagation();
      if (press.current.held) press.current.held = false; else togglePicked(id);
    },
  });
  const add = () => {
    const last = settings.cats.filter((c) => !own(c.id)).pop()?.id || '';
    setDraft({ id: null, title: '', who: who === 'all' ? 'n' : who, cat: activeCat === 'all' ? last : activeCat, when: '', due: '', repeat: '' });
    go('form');
  };
  // Le chiffre de « Planning » ne compte que les tâches qui ont une échéance.
  const count = (k) => tasks.filter((t) => !t.done && mine(t) && (k === 'all' ? t.due : known(t.cat) === k)).length;
  const cats = [{ id: 'all', name: 'Planning', svg: PLANNING_ICON, color: 'encre' }, ...settings.cats.filter((c) => listed(c.id)).map((c) => {
    const { color, svg } = iconOf(settings, c.id);
    return { ...c, svg, color };
  })];
  if (activeCat === '' || tasks.some((t) => !known(t.cat) && listed(t.cat))) cats.splice(cats.filter((c) => !own(c.id)).length, 0, { id: '', name: NONE, svg: NONE_ICON, color: 'encre' });
  const whoName = (k) => (k === 'n' ? 'Non assignées' : label(k));
  const pickWho = (k) => { setWho(k); saveFilters({ who: k, cat }); };
  const fold = (key) => {
    const next = folded.includes(key) ? folded.filter((k) => k !== key) : [...folded, key];
    setFolded(next); saveFolded(next);
  };

  return (
    <div class={'page' + (picked ? ' picking' : '')}>
      {picked ? <header class="top"><button type="button" class="icon" aria-label="Annuler la sélection" onClick={stopPicking}><Icon d="M6 6l12 12M18 6L6 18" /></button>
        <h1 aria-live="polite">{chosen.length} sélectionnée{chosen.length > 1 && 's'}</h1>
        <button type="button" class="icon" aria-label="Supprimer les tâches choisies" disabled={!chosen.length} onClick={removePicked}><Drawing svg={ICONS['trash-2'][2]} size={24} /></button></header>
      : <header class="top">
        <div class="title"><div><h1>Tâches</h1>{offline && <p>Hors ligne</p>}</div>
          <div class={'people' + (who === 'all' ? '' : ' chosen')} role="group" aria-label="Personnes">{[mySlot, other, 'n'].map((k) => (
            <button type="button" key={k} aria-pressed={who === k} aria-label={whoName(k)} title={whoName(k)} onClick={() => pickWho(who === k ? 'all' : k)}>{face(k)}</button>))}</div>
          <button type="button" class="icon" aria-label="Paramètres" onClick={() => go('set')}><Icon d={GEAR}><circle cx="12" cy="12" r="3.2" /></Icon></button></div>
      </header>}
      <div class="split">
        <div class="rail-place">
          <nav ref={rail} class={'rail' + (wide ? ' wide' : '')} aria-label="Catégories" onKeyDown={(ev) => { if (ev.key === 'Escape') setWide(false); }}>
            <button type="button" class="fold" aria-expanded={wide} aria-label={wide ? 'Réduire les catégories' : 'Élargir les catégories'} onClick={() => setWide(!wide)}>
              <span class="pic"><Icon d={wide ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} size={22} /></span><span class="name">Catégories</span></button>
            {cats.map((c, i) => [i === 1 && <div key="cut" class="cut" />, own(c.id) && !own(cats[i - 1].id) && <div key="perso" class="apart">{wide && 'Perso'}</div>,
              <button type="button" key={c.id} {...(c.id && c.id !== 'all' && { 'data-cat': c.id, 'data-side': own(c.id) ? 'perso' : 'partagee' })} class={c.color} aria-pressed={activeCat === c.id} aria-label={`${c.name} (${count(c.id)})${own(c.id) ? ', perso' : ''}`} title={c.name}
                onClick={() => { if (picked) stopPicking(); setCat(c.id); saveFilters({ who, cat: c.id }); setWide(false); }}>
                <span class="pic"><Drawing svg={c.svg} /></span><span class="name">{c.name}</span><span class="count">{count(c.id) || ''}</span></button>])}
          </nav>
        </div>
        {wide && <div class="veil" onClick={() => setWide(false)} />}
        <main class="list">
          <h2>{activeCat === 'all' ? 'Planning' : catName(activeCat)}{who !== 'all' && <small> · {whoName(who)}</small>}</h2>
          {own(activeCat) && <p class="lock"><Drawing svg={LOCK_ICON} size={15} />Perso, affichée seulement chez vous</p>}
          {groups.map((g) => {
            const folds = activeCat === 'all' && g.key !== 'done';
            const shut = folds && folded.includes(g.key);
            const heading = <>{g.label} <span>{g.items.length}</span></>;
            return (<section key={g.key} class={shut ? 'shut' : ''}><h3 class={g.key === 'late' ? 'late' : ''}>{folds
              ? <button type="button" aria-expanded={!shut} onClick={() => fold(g.key)}><Icon d="M6 9l6 6 6-6" size={16} />{heading}</button> : heading}</h3>
              {!shut && g.items.map((t) => {
                const notes = byTime(t.comments).length;
                const meta = [t.due && (currentWhen(t, e) === 'date' || t.due < e.today) && shortDay(t.due, e), activeCat === 'all' && catName(t.cat)].filter(Boolean).join(' · ');
                return (
                  <div class={'task' + (t.done ? ' done' : '') + (picked?.includes(t.id) ? ' picked' : '')} key={t.id} {...pressing(t.id)}>
                    <button type="button" class="tick" {...(picked ? { role: 'checkbox', 'aria-checked': picked.includes(t.id) } : { role: null, 'aria-checked': null })} aria-label={picked ? t.title : (t.done ? 'Remettre à faire : ' : 'Marquer comme fait : ') + t.title}
                      onClick={() => tick(t)}><span><Icon d={CHECK} size={14} w={3.2} /></span></button>
                    <button type="button" class="body" onClick={() => open(t)}><b>{t.title}{progress(t.subs) && <small> {progress(t.subs)}</small>}</b>
                      {(meta || t.repeat || notes > 0) && <span class={g.key === 'late' ? 'late' : ''}>{t.repeat && <i class="again" role="img" aria-label={nameIn(REPEAT, t.repeat)}><Drawing svg={REPEAT_ICON} size={13} /></i>}{meta}
                        {notes > 0 && <em class={'tag' + (meta || t.repeat ? ' after' : '')} role="img" aria-label={`${notes} commentaire${notes > 1 ? 's' : ''}`}><Drawing svg={BUBBLE_ICON} size={13} />{notes}</em>}</span>}</button>
                    <span class="who" role="img" aria-label={own(t.cat) ? 'Perso' : label(t.who)}>{own(t.cat) ? <Drawing svg={LOCK_ICON} size={17} /> : (t.who === 'b' ? [mySlot, other] : [t.who]).map(face)}</span>
                  </div>);
              })}
            </section>);
          })}
          {!todo.length && <p>{tasks.length ? 'Rien à faire ici.' : 'Aucune tâche pour le moment. Touchez + pour ajouter la première.'}</p>}
          {done.length > 0 && <button type="button" class="link" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Masquer' : 'Voir'} les tâches faites ({done.length})</button>}
        </main>
      </div>
      {!picked && <button type="button" class="plus" aria-label="Ajouter une tâche" onClick={add}><Icon d="M12 5v14M5 12h14" size={26} w={2.4} /></button>}
      {toast && <div class="toast" role="status"><span>{toast.text}</span>
        {toast.undo && <button type="button" onClick={() => { toast.undo(); setToast(null); }}>Annuler</button>}</div>}
    </div>
  );
}

// Commentaires signés. On ne supprime que les siens.
function Comments({ task: t, e, mySlot, label, face, run }) {
  const [text, setText] = useState('');
  const written = useRef('');
  const write = (v) => { written.current = v; setText(v); };
  const send = () => {
    const said = written.current.trim();
    if (!said) return;
    write('');
    run(store.setComment(t.id, ...store.newComment(said, mySlot)));
  };
  // Comme pour une sous-tâche, un texte pas encore envoyé part quand on quitte l'écran.
  const leaving = useRef(send);
  leaving.current = send;
  useEffect(() => () => leaving.current(), []);
  const all = byTime(t.comments);
  return (
    <section class="talk"><h3>Commentaires{all.length > 0 && ` (${all.length})`}</h3>
      {all.map(([id, c]) => (
        <div class="comment" key={id}>{face(c.by)}<div><p class="small"><b>{label(c.by)}</b> · {moment(c.at, e)}</p><p>{c.text}</p></div>
          {c.by === mySlot && <button type="button" class="icon" aria-label={'Supprimer le commentaire : ' + c.text} onClick={() => run(store.removeComment(t.id, id))}><Icon d="M7 7l10 10M17 7L7 17" size={20} /></button>}</div>))}
      <div class="write">{face(mySlot)}<input aria-label="Nouveau commentaire" placeholder="Ajouter un commentaire" maxLength={500} autocomplete="off" enterkeyhint="send" value={text}
        onInput={(ev) => write(ev.currentTarget.value)} onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.isComposing) send(); }} />
        <button type="button" aria-label="Envoyer" disabled={!text.trim()} onMouseDown={(ev) => ev.preventDefault()} onClick={send}><Drawing svg={SEND_ICON} size={20} /></button></div>
    </section>
  );
}

// Une tâche ouverte : ses sous-tâches d'abord, et un résumé de ses réglages, qui ouvre la fiche.
function Task({ task: t, settings, e, mySlot, label, catName, known, own, run, tick, edit, face }) {
  const [text, setText] = useState('');
  const written = useRef('');
  const write = (v) => { written.current = v; setText(v); };
  const add = () => {
    const title = written.current.trim();
    if (!t || !title) return;
    write('');
    run(store.setSub(t.id, ...store.newSub(title)));
  };
  // Un texte écrit mais pas validé est gardé, même si on quitte l'écran avec le bouton retour du téléphone.
  const leaving = useRef(add);
  leaving.current = add;
  useEffect(() => () => leaving.current(), []);
  useEffect(() => { if (!t) history.back(); }, [!t]); // supprimée ou rendue perso par l'autre personne
  if (!t) return null;
  const subs = sorted(t.subs);
  const { color, svg } = known(t.cat) ? iconOf(settings, t.cat) : { color: 'encre', svg: NONE_ICON };
  const when = currentWhen(t, e);
  const facts = [[svg, catName(t.cat), color], own(t.cat) ? [LOCK_ICON, 'Perso'] : [USER_ICON, label(t.who)],
    t.due && [DAY_ICON, when === 'date' || t.due < e.today ? shortDay(t.due, e) : nameIn(WHEN, when), t.due < e.today && !t.done ? 'late' : ''], t.repeat && [REPEAT_ICON, nameIn(REPEAT, t.repeat)]].filter(Boolean);
  const summary = (
    <button type="button" class="summary" onClick={() => edit(t)}><span class="facts">{facts.map(([d, l, c]) => <span key={d} class={c || undefined}><Drawing svg={d} size={18} />{l}</span>)}</span>
      <span class="sr">Modifier les réglages</span><Drawing svg={EDIT_ICON} size={20} /></button>
  );
  return (
    <div class="page"><Head title="Tâche" />
      <main class="fields">
        <div class={'task whole' + (t.done ? ' done' : '')}><button type="button" class="tick" aria-label={(t.done ? 'Remettre à faire : ' : 'Marquer comme fait : ') + t.title}
          onClick={() => { tick(t); history.back(); }}><span><Icon d={CHECK} size={16} w={3.2} /></span></button><h2>{t.title}</h2></div>
        {!subs.length && summary}
        <section><h3>Sous-tâches{progress(t.subs) && ` ${progress(t.subs)}`}</h3>
          {subs.map(([id, s]) => (
            <div class={'task sub' + (s.done ? ' done' : '')} key={id}>
              <button type="button" class="line" aria-pressed={s.done} aria-label={'Fait : ' + s.title} onClick={() => run(store.setSubDone(t.id, id, !s.done))}>
                <span class="tick"><span><Icon d={CHECK} size={14} w={3.2} /></span></span><b>{s.title}</b></button>
              <button type="button" class="icon" aria-label={'Retirer ' + s.title} onClick={() => run(store.removeSub(t.id, id))}><Icon d="M7 7l10 10M17 7L7 17" size={20} /></button>
            </div>))}
          <div class="task add"><Drawing svg={PLUS_ICON} size={20} /><input aria-label="Nouvelle sous-tâche" placeholder="Ajouter une sous-tâche" maxLength={200} autocomplete="off" enterkeyhint="done" value={text}
            onInput={(ev) => write(ev.currentTarget.value)} onBlur={add} onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.isComposing) add(); }} /></div></section>
        {subs.length > 0 && summary}
        <Comments {...{ task: t, e, mySlot, label, face, run }} />
      </main></div>
  );
}

function Form({ settings, tasks, e, mySlot, other, label, catName, known, own, run, setToast, draft: d, setDraft }) {
  const [missing, setMissing] = useState(false);
  const [unfolded, setUnfolded] = useState('');
  const input = useRef(null);
  const set = (o) => setDraft({ ...d, ...o });
  useEffect(() => { if (!d.id) input.current?.focus(); }, []);
  const save = (ev) => {
    ev.preventDefault();
    if (!d.title.trim()) { setMissing(true); input.current?.focus(); return; }
    const old = tasks.find((t) => t.id === d.id);
    const same = old && old.repeat === d.repeat && old.due === d.due;
    run(store.saveTask({ ...d, who: own(d.cat) ? mySlot : d.who, repeatFrom: !d.repeat ? '' : (same && old.repeatFrom) || d.due }));
    history.back();
  };
  const remove = () => {
    const old = tasks.find((t) => t.id === d.id);
    if (old) {
      run(store.removeTask(d.id));
      setToast({ text: 'Tâche supprimée.', undo: () => run(store.restoreTask(old)) });
    }
    history.go(-2); // la fiche, puis la tâche
  };
  // La tâche d'une catégorie perso supprimée reste perso tant qu'on ne choisit pas une autre catégorie.
  const [lost] = useState(own(d.cat) && !known(d.cat) ? d.cat : '');
  const catChoice = (c) => [c.id, c.name, iconOf(settings, c.id).svg];
  const perso = settings.cats.filter((c) => own(c.id));
  const { color, svg } = known(d.cat) ? iconOf(settings, d.cat) : { color: 'encre', svg: NONE_ICON };
  const pickDue = (k) => { const due = k === 'date' ? d.due || e.today : e[k] || ''; set({ when: k, due, ...(!due && { repeat: '' }) }); };
  const pickRepeat = (k) => set({ repeat: k, ...(k && !d.due && { when: 'today', due: e.today }) });
  const Choices = (list, value, pick) => list.map(([k, l, icon]) => (
    <button type="button" key={k} aria-pressed={value === k} onClick={() => { pick(k); setUnfolded(''); }}>
      {icon && <Drawing svg={icon} size={20} />}<span>{l}</span>{value === k && <Icon d={CHECK} size={18} w={2.4} />}</button>));
  // Une ligne par réglage : son choix actuel à droite, la liste dessous quand on la touche.
  const Line = (name, value, icon, choices, { tint = '', below } = {}) => {
    const on = unfolded === name;
    const inside = <><span class={tint ? 'sign ' + tint : 'sign'}><Drawing svg={icon} size={20} /></span><span class="what">{name}</span><span class="value">{value}</span></>;
    return (<div class={'setting' + (on ? ' on' : '')} key={name}>
      {choices ? <button type="button" class="head" aria-expanded={on} aria-label={`${name} : ${value}`} onClick={() => setUnfolded(on ? '' : name)}>{inside}<Icon d="M6 9l6 6 6-6" size={18} /></button> : <div class="head">{inside}<i /></div>}
      {on && <div class="choices" role="group" aria-label={name}>{choices}</div>}{below}</div>);
  };
  return (
    <form class="page" onSubmit={save}>
      <Head title={d.id ? 'Réglages de la tâche' : 'Nouvelle tâche'} />
      <div class="fields">
        <div class="field"><input ref={input} type="text" aria-label="Tâche" maxLength={200} autocomplete="off" enterkeyhint="done" value={d.title} placeholder="Que faut-il faire ?"
          aria-invalid={missing} onInput={(ev) => { setMissing(false); set({ title: ev.currentTarget.value }); }} />
          {missing && <p class="error" role="alert">Écrivez d'abord ce qu'il faut faire.</p>}</div>
        <div class="sheet">
          {Line('Catégorie', catName(d.cat), svg, <>
            {Choices([...settings.cats.filter((c) => !own(c.id)).map(catChoice), ['', NONE, NONE_ICON]], known(d.cat), (k) => set({ cat: k || lost }))}
            {perso.length > 0 && <><p class="lock"><Drawing svg={LOCK_ICON} size={15} />Perso</p>{Choices(perso.map(catChoice), d.cat, (k) => set({ cat: k }))}</>}</>, { tint: color })}
          {Line('Pour qui', own(d.cat) ? 'Vous (perso)' : label(d.who), USER_ICON, !own(d.cat) && Choices([mySlot, other, 'b', 'n'].map((k) => [k, label(k)]), d.who, (k) => set({ who: k })))}
          {Line('Échéance', d.when === 'date' ? shortDay(d.due, e) : nameIn(WHEN, d.when), DAY_ICON, Choices(WHEN, d.when, pickDue), {
            below: d.when === 'date' && <div class="below"><input type="date" aria-label="Date précise" value={d.due} onInput={(ev) => ev.currentTarget.value && set({ due: ev.currentTarget.value })} /></div> })}
          {Line('Répétition', nameIn(REPEAT, d.repeat || ''), REPEAT_ICON, Choices(REPEAT, d.repeat || '', pickRepeat), {
            below: d.repeat && <p class="below small">Une fois cochée, elle reviendra le {fullDay(nextDue({ due: d.due, repeat: d.repeat }, e.today))}.</p> })}
        </div>
      </div>
      <div class="actions">
        {d.id && <button type="button" class="delete" onClick={remove}>Supprimer</button>}
        <button type="submit" class="primary">Enregistrer</button></div>
    </form>
  );
}

function NameField({ id, text, value, onSave }) {
  const [v, setV] = useState(null); // null : on affiche la valeur partagée
  return (<div><label class="small" for={id}>{text}</label>
    <input id={id} type="text" maxLength={20} autocomplete="off" value={v ?? value} onInput={(ev) => setV(ev.currentTarget.value)}
      onChange={() => { if (v !== null && v.trim() && v.trim() !== value) onSave(v); setV(null); }} /></div>);
}

const plain = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');
const wordsOf = (x) => plain(x).split(/[^a-z0-9]+/).filter(Boolean);
// Les mots tapés sont cherchés au début des mots de chaque icône, sans accents ni pluriel.
const findIcons = (list, text) => {
  const asked = wordsOf(text).map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w));
  return list.filter(([, , label, , words = '']) => { const all = wordsOf(`${label} ${words}`); return asked.every((w) => all.some((x) => x.startsWith(w))); });
};
const COMMON = Object.entries(ICONS).map(([k, [color, text, svg]]) => [k, color, text, svg]);
function IconPicker({ value, pick }) {
  const [list, setList] = useState(COMMON);
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const input = useRef();
  useEffect(() => {
    import('./more-icons.js').then(({ WORDS, MORE }) => setList([
      ...COMMON.map((icon) => [...icon, WORDS[icon[0]]]), ...Object.entries(MORE).map(([k, [color, label, svg, words]]) => [k, color, label, svg, words]),
    ]), console.error); // sans réseau, les icônes courantes restent proposées
  }, []);
  const asked = text.trim();
  const shown = asked ? findIcons(list, asked) : all ? list : list.filter(([k]) => ICONS[k] || k === value);
  const named = asked && shown.length <= 18;
  return (
    <div class="picker">
      <div class="search"><Drawing svg={'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'} size={22} />
        <input ref={input} aria-label="Chercher une icône" placeholder="Chercher : colis, jardin, école…" autocomplete="off" enterkeyhint="search" value={text}
          onInput={(ev) => setText(ev.currentTarget.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); }} />
        {text && <button type="button" class="icon" aria-label="Effacer la recherche" onClick={() => { setText(''); input.current.focus(); }}><Icon d="M7 7l10 10M17 7L7 17" size={20} /></button>}</div>
      <p class="small" role="status">{!asked ? (all ? 'Toutes les icônes' : 'Les plus courantes') : shown.length ? `${shown.length} icône${shown.length > 1 ? 's' : ''}` : 'Aucune icône pour ce mot. Essayez un mot plus simple.'}</p>
      <div class={'icons' + (named ? ' named' : '')} role="group" aria-label="Icône">{shown.map(([k, color, label, svg]) => (
        <button type="button" key={k} class={color} aria-pressed={value === k} aria-label={label} onClick={() => pick({ name: k, color, svg })}><Drawing svg={svg} size={named ? 27 : 23} />{named && <span>{label}</span>}</button>))}</div>
      {!asked && !all && list.length > COMMON.length && <button type="button" class="link" onClick={() => setAll(true)}>Voir les {list.length} icônes</button>}
    </div>
  );
}
// Le dessin n'est enregistré que pour une icône absente de la liste courante.
const drawingOf = ({ name, color, svg }) => (ICONS[name] ? null : [name, color, svg]);

function Settings({ settings, tasks, mySlot, other, label, catName, known, own, run, user, initials, face }) {
  const [theme, setTheme] = useState(savedTheme);
  const [asking, setAsking] = useState('');
  const [name, setName] = useState('');
  const [newIcon, setNewIcon] = useState(() => iconOf({}, ''));
  const [picking, setPicking] = useState(null); // catégorie dont on choisit l'icône, '' pour la nouvelle
  const [posing, setPosing] = useState(''); // personne dont on choisit l'avatar
  const [problem, setProblem] = useState('');
  const [moving, setMoving] = useState(''); // catégorie à partager ou à rendre perso
  const [newOwner, setNewOwner] = useState('');
  const [leaving, setLeaving] = useState('');
  const addCat = (ev) => {
    ev.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (['Planning', NONE, ...settings.cats.map((c) => c.name)].some((c) => c.toLowerCase() === n.toLowerCase())) { setProblem('Cette catégorie existe déjà.'); return; }
    run(store.addCat(n, newIcon.name, drawingOf(newIcon), newOwner));
    setName('');
    setNewIcon(iconOf({}, ''));
    setPicking(null);
  };
  const IconButton = ({ icon, id, text }) => (
    <button type="button" class={'pick ' + icon.color} aria-label={text} aria-expanded={picking === id} onClick={() => setPicking(picking === id ? null : id)}>
      <Drawing svg={icon.svg} size={23} /></button>
  );
  const otherName = settings.names[other] || "L'autre personne";
  const CatRow = (c) => {
    const n = tasks.filter((t) => t.cat === c.id).length;
    const perso = own(c.id);
    const act = perso ? 'Partager' : 'Rendre perso';
    return (<div class="cat" key={c.id}><div class="row">{IconButton({ icon: iconOf(settings, c.id), id: c.id, text: `Changer l'icône de ${c.name}` })}<div><b>{c.name}</b><span class="small">{n ? `${n} tâche${n > 1 ? 's' : ''}` : 'Aucune tâche'}</span></div>
      <button type="button" class="move" aria-label={`${act} ${c.name}`} aria-expanded={moving === c.id} onClick={() => { setMoving(moving === c.id ? '' : c.id); setAsking(''); }}>{act}</button>
      <button type="button" class="icon danger" aria-label={'Supprimer ' + c.name} aria-expanded={asking === c.id} onClick={() => { setAsking(asking === c.id ? '' : c.id); setMoving(''); }}><Drawing svg={ICONS['trash-2'][2]} size={20} /></button></div>
      {picking === c.id && <IconPicker value={iconOf(settings, c.id).name} pick={(icon) => { run(store.setCatIcon(c.id, icon.name, drawingOf(icon))); setPicking(null); }} />}
      {moving === c.id && <div class="ask"><p>{perso ? `${otherName} verra « ${c.name} » et toutes ses tâches.` : `« ${c.name} » et ses tâches ne s'afficheront plus que chez vous. ${otherName} ne les verra plus.`}</p>
        <div><button type="button" onClick={() => setMoving('')}>Annuler</button>
          <button type="button" class="go" onClick={() => { run(store.setCatOwner(c.id, perso ? '' : mySlot)); setMoving(''); }}>{act}</button></div></div>}
      {asking === c.id && <div class="ask"><p>Supprimer « {c.name} » ? {n > 1 ? `Ses ${n} tâches seront gardées dans « ${NONE} »${perso ? ', chez vous seulement' : ''}.` : n ? `Sa tâche sera gardée dans « ${NONE} »${perso ? ', chez vous seulement' : ''}.` : "Aucune tâche ne l'utilise."}</p>
        <div><button type="button" onClick={() => setAsking('')}>Garder</button>
          <button type="button" class="yes" onClick={() => { run(store.removeCat(c)); setAsking(''); }}>Supprimer</button></div></div>}</div>);
  };
  const exportAll = () => {
    const csv = toCsv(tasks.map((t) => [t.title, label(t.who), catName(t.cat), t.due, t.done ? 'oui' : 'non',
      sorted(t.subs).map(([, s]) => s.title + (s.done ? ' (fait)' : '')).join(', '), t.repeat ? nameIn(REPEAT, t.repeat) : '']));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `taches-${iso(new Date())}.csv` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const leave = async () => {
    setLeaving('Déconnexion…');
    if (!(await store.leave())) setLeaving('Des modifications attendent Internet. Réessayez une fois connecté.');
  };
  const Person = ({ slot, ...field }) => {
    const chosen = avatarOf(settings, slot);
    const pick = (id) => { run(store.setAvatar(slot, id)); setPosing(''); };
    return (<div key={slot}><div class="person"><button type="button" class="pose" aria-label={`Changer l'avatar de ${label(slot)}`} aria-expanded={posing === slot} onClick={() => setPosing(posing === slot ? '' : slot)}>{face(slot)}</button>
      <NameField {...field} value={settings.names[slot]} onSave={(v) => run(store.setName(slot, v))} /></div>
      {posing === slot && <div class="icons poses" role="group" aria-label="Avatar">
        <button type="button" aria-pressed={!chosen} aria-label="Garder l'initiale" onClick={() => pick('')}>{initials(slot)}</button>
        {Object.entries(AVATARS).map(([id, name]) => <button type="button" key={id} aria-pressed={chosen === id} aria-label={name} onClick={() => pick(id)}><img src={avatarUrl(id)} alt="" /></button>)}</div>}</div>);
  };
  return (
    <div class="page"><Head title="Paramètres" />
      <div class="settings">
        <section><h2>Prénoms et avatars</h2>
          {Person({ slot: mySlot, id: 'moi', text: 'Mon prénom' })}
          {Person({ slot: other, id: 'autre', text: "Prénom de l'autre personne" })}
          <p class="small">Touchez un rond pour changer d'avatar. Il est le même sur vos deux téléphones.</p></section>
        <section><h2>Couleur</h2>
          <div class="themes">{THEMES.map((t) => (
            <button type="button" key={t.id} aria-pressed={theme.id === t.id} style={{ background: t.vars.head, color: t.vars.ink, borderColor: theme.id === t.id ? t.vars.ink : t.dark ? t.vars.fline : t.vars.head }}
              onClick={() => { saveTheme(t); setTheme(t); }}><span>{t.name}</span>{theme.id === t.id && <Icon d={CHECK} size={18} w={3.2} />}</button>))}</div>
          <p class="small">Ce choix ne change que ce téléphone.</p></section>
        <section><h2>Catégories partagées</h2><div>{settings.cats.filter((c) => !own(c.id)).map(CatRow)}</div></section>
        <section><h2>Catégories perso</h2><p class="small">{settings.cats.some((c) => own(c.id)) ? "Elles ne s'affichent que chez vous." : 'Aucune pour le moment. Une catégorie perso ne s\'affiche que chez vous.'}</p>
          <div>{settings.cats.filter((c) => own(c.id)).map(CatRow)}</div></section>
        <section><h2>Nouvelle catégorie</h2>
          <div class="chips both" role="group" aria-label="Visible par">
            <Chip on={!newOwner} onClick={() => setNewOwner('')}>Partagée</Chip>
            <Chip on={!!newOwner} onClick={() => setNewOwner(mySlot)}><Drawing svg={LOCK_ICON} size={16} />Perso</Chip></div>
          <p class="small">{newOwner ? "Elle ne s'affichera que chez vous." : `${otherName} la verra aussi.`}</p>
          <form class="new" onSubmit={addCat}>{IconButton({ icon: newIcon, id: '', text: 'Icône de la nouvelle catégorie' })}<input aria-label="Nouvelle catégorie" placeholder="Nom de la catégorie" maxLength={24} autocomplete="off" value={name}
            onInput={(ev) => { setName(ev.currentTarget.value); setProblem(''); }} /><button type="submit" class="primary">Créer</button></form>
          {picking === '' && <IconPicker value={newIcon.name} pick={(icon) => { setNewIcon(icon); setPicking(null); }} />}
          {problem && <p class="error" role="alert">{problem}</p>}</section>
        <section><h2>Copie de secours</h2><button type="button" class="outline" onClick={exportAll}>Exporter les tâches</button>
          <p class="small">Enregistre sur ce téléphone un fichier à ouvrir avec Google Sheets.</p></section>
        <section><h2>Compte</h2><p class="small">{user.email}</p>
          <button type="button" class="outline" onClick={leave}>Se déconnecter</button>
          {leaving && <p class="small" role="status">{leaving}</p>}</section>
      </div></div>
  );
}

const Message = ({ text, children }) => <div class="center"><h1>Tâches</h1><p>{text}</p>{children}</div>;

function Login() {
  const [msg, setMsg] = useState('');
  const start = () => {
    setMsg('');
    store.signIn().catch((err) => {
      console.error(err);
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err.code)) return;
      setMsg(err.code === 'auth/popup-blocked' ? 'La fenêtre de connexion a été bloquée. Autorisez-la, puis réessayez.'
        : err.code === 'auth/network-request-failed' ? 'Pas de connexion Internet. Réessayez plus tard.'
          : `La connexion n'a pas abouti (${err.code || 'erreur inconnue'}).`);
    });
  };
  return (<Message text="Les tâches de la maison, à deux."><button type="button" class="primary" onClick={start}>Se connecter avec Google</button>
    {msg && <p class="error" role="alert">{msg}</p>}</Message>);
}

const Denied = ({ user }) => (
  <Message text={`Le compte ${user.email} n'a pas accès à ces tâches.`}>
    <button type="button" class="primary" onClick={() => store.leave()}>Changer de compte</button>
    <button type="button" class="outline" onClick={() => location.reload()}>Réessayer</button></Message>
);

applyTheme(savedTheme());
render(<App />, document.getElementById('app'));
keepUpToDate();
