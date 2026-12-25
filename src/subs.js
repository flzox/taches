// Les tâches créées avant les sous-tâches n'ont pas de champ « subs ».
export const sorted = (subs) => Object.entries(subs || {}).sort(([a, x], [b, y]) => x.order - y.order || a.localeCompare(b));
// « (1/2) » : une faite sur deux. Vide quand il n'y a pas de sous-tâche.
export const progress = (subs) => {
  const all = Object.values(subs || {});
  return all.length ? `(${all.filter((s) => s.done).length}/${all.length})` : '';
};
