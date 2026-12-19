// Onglet Revenus vidéo (demande de Walid du 19/12/2026) : « un tableau par semaine avec le montant
// gagné sur chaque plateforme (TikTok, Facebook, YouTube), le nombre de vidéos longues et shorts et
// le total de gain », rempli chaque semaine. Calculs partagés par le site et le serveur.
// Une ligne = une semaine (lundi → dimanche, clé = date du lundi AAAA-MM-JJ).
// Donnée absente = null (« ? »), jamais 0. Aucun chiffre réel ici : ils vivent dans la base
// (champ `revenusVideo`).
(function (root) {
  'use strict';

  const PLATFORMS = [
    { key: 'tiktok', arg: 'tiktok_eur', label: 'TikTok' },
    { key: 'facebook', arg: 'facebook_eur', label: 'Facebook' },
    { key: 'youtube', arg: 'youtube_eur', label: 'YouTube' },
  ];
  const COUNTS = [
    { key: 'longues', arg: 'videos_longues', label: 'Vidéos longues' },
    { key: 'shorts', arg: 'shorts', label: 'Shorts' },
  ];
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const round2 = (v) => Math.round(v * 100) / 100;

  // Lundi de la semaine d'une date AAAA-MM-JJ (semaine du lundi au dimanche).
  function weekStart(date) {
    const d = new Date(String(date) + 'T12:00:00Z');
    if (Number.isNaN(+d)) return null;
    const dow = (d.getUTCDay() + 6) % 7; // 0 = lundi
    return new Date(+d - dow * 86400000).toISOString().slice(0, 10);
  }
  const weekEnd = (monday) => new Date(+new Date(monday + 'T12:00:00Z') + 6 * 86400000).toISOString().slice(0, 10);

  // Total de la semaine :
  // - les 3 plateformes connues → leur somme (complet) ;
  // - sinon un total lu tel quel dans le bilan (total_eur) s'il existe → ce total (complet) ;
  // - sinon la somme de ce qui est connu, marquée partielle ; rien de connu → null.
  function total(row) {
    const known = PLATFORMS.filter((p) => isNum(row[p.key]));
    if (known.length === PLATFORMS.length) return { value: round2(known.reduce((s, p) => s + row[p.key], 0)), partial: false };
    if (isNum(row.total)) return { value: round2(row.total), partial: false };
    if (!known.length) return { value: null, partial: false };
    return { value: round2(known.reduce((s, p) => s + row[p.key], 0)), partial: true };
  }

  // Semaines du plus récent au plus ancien.
  function sorted(rows) {
    return (Array.isArray(rows) ? rows : []).filter((r) => r && r.week).sort((a, b) => b.week.localeCompare(a.week));
  }

  // Cumul sur toutes les semaines (somme des totaux connus) et nombre de semaines incomplètes.
  function cumul(rows) {
    let sum = null;
    let partial = 0;
    for (const r of rows) {
      const t = total(r);
      if (t.value === null) continue;
      sum = round2((sum || 0) + t.value);
      if (t.partial) partial++;
    }
    return { value: sum, partial };
  }

  root.LARevenusVideo = { PLATFORMS, COUNTS, weekStart, weekEnd, total, sorted, cumul };
})(typeof window !== 'undefined' ? window : globalThis);
