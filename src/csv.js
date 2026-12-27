const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
// Le point-virgule et la marque UTF-8 font ouvrir le fichier correctement en français.
export const toCsv = (rows) => '\ufeff' + [['Tâche', 'Pour qui', 'Catégorie', 'Échéance', 'Fait', 'Sous-tâches', 'Répétition'], ...rows]
  .map((r) => r.map(cell).join(';')).join('\r\n');
