// Onglet Prospection communauté (demande de Walid du 18/12/2026) : calculs partagés par le site
// et le serveur (outils des agents), comme periodes.js.
// Chaque ligne = un jour, un réseau et un texte (ou « tous »), avec le parcours de la personne :
// MP envoyés → réponses → réponses positives → lien envoyé → clics sur le lien → payants.
// But : voir à quelle étape la personne décroche. Donnée absente = null (« ? »), jamais 0.
// Aucun nom ni chiffre réel ici : les données vivent dans la base (champ `prospection`).
(function (root) {
  'use strict';

  const STEPS = [
    { key: 'sent', arg: 'mp_envoyes', label: 'MP envoyés' },
    { key: 'replies', arg: 'reponses', label: 'Réponses' },
    { key: 'positives', arg: 'positives', label: 'Positives' },
    { key: 'links', arg: 'liens_envoyes', label: 'Lien envoyé' },
    { key: 'clicks', arg: 'clics', label: 'Clics lien' },
    { key: 'paid', arg: 'payants', label: 'Payants' },
  ];
  const NETWORKS = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'autre'];
  const NETWORK_LABELS = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', autre: 'Autre' };
  const ALL_TEXTS = 'tous';

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  // Somme d'une étape : null si aucune ligne ne la connaît (donnée absente, pas 0).
  function sumStep(rows, key) {
    let total = null;
    for (const r of rows) if (isNum(r[key])) total = (total || 0) + r[key];
    return total;
  }
  function totals(rows) {
    const out = { rows: rows.length };
    for (const s of STEPS) out[s.key] = sumStep(rows, s.key);
    // MP envoyés des seules lignes où les positives sont connues : base du taux, pour ne pas
    // diviser des positives partielles par tous les envois du mois.
    out.sentMeasured = sumStep(rows.filter((r) => isNum(r.positives)), 'sent');
    return out;
  }
  // Taux en % (une décimale) ; null si une des deux valeurs manque ou si la base est 0.
  // Taux de positives d'un total (voir sentMeasured).
  const positiveRate = (t) => rate(t.positives, t.sentMeasured);
  function rate(part, base) {
    if (!isNum(part) || !isNum(base) || base <= 0) return null;
    return Math.round((part / base) * 1000) / 10;
  }
  function groupBy(rows, keyOf) {
    const map = new Map();
    for (const r of rows) {
      const k = keyOf(r);
      if (k === null || k === undefined) continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    }
    return map;
  }
  // Une ligne par jour et par réseau (les textes du même jour sont additionnés), du plus récent au plus ancien.
  function byDayNetwork(rows) {
    const out = [];
    for (const [k, list] of groupBy(rows, (r) => r.date + '|' + r.network)) {
      const [date, network] = k.split('|');
      out.push({ date, network, texts: [...new Set(list.map((r) => r.text))], ...totals(list) });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date) || NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network));
  }
  // Une ligne par mois et par réseau (clé AAAA-MM), du plus récent au plus ancien (demande de Walid du 18/12).
  function byMonthNetwork(rows) {
    const out = [];
    for (const [k, list] of groupBy(rows, (r) => String(r.date).slice(0, 7) + '|' + r.network)) {
      const [month, network] = k.split('|');
      out.push({ month, network, days: new Set(list.map((r) => r.date)).size, ...totals(list) });
    }
    return out.sort((a, b) => b.month.localeCompare(a.month) || NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network));
  }
  // Une ligne par réseau et par texte testé (hors « tous »), sur les lignes données.
  function byText(rows) {
    const out = [];
    for (const [k, list] of groupBy(rows.filter((r) => r.text && r.text !== ALL_TEXTS), (r) => r.network + '|' + r.text)) {
      const [network, text] = k.split('|');
      out.push({ network, text, days: new Set(list.map((r) => r.date)).size, ...totals(list) });
    }
    return out.sort((a, b) => NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network) || (b.sent || 0) - (a.sent || 0));
  }
  // Totaux par réseau pour une période (clé LAPeriodes, ex. 2026-W51).
  function byNetworkForPeriod(rows, key, gran) {
    const P = root.LAPeriodes;
    const inPeriod = rows.filter((r) => P.periodKey(r.date, gran) === key);
    const out = {};
    for (const [network, list] of groupBy(inPeriod, (r) => r.network)) out[network] = totals(list);
    return out;
  }

  root.LAProspection = { STEPS, NETWORKS, NETWORK_LABELS, ALL_TEXTS, totals, rate, positiveRate, byDayNetwork, byMonthNetwork, byText, byNetworkForPeriod, sumStep };
})(typeof window !== 'undefined' ? window : globalThis);
