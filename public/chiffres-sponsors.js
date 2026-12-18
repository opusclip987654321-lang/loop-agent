// Onglet Chiffres prospection (Impacteur Sponsors, demande de Walid du 18/12/2026) : combien
// d'entreprises contactées, relancées, STOP, réponses positives ou négatives, sans réponse, et quel
// type de mail et quel type d'entreprise marchent le mieux.
// - Rempli chaque heure par le relevé du serveur Impacteur Sponsors (champ `chiffresProspection`).
// - Le lien n'apparaît que dans les projets qui ont ces chiffres.
// Chargé après prospection.js : ajoute le lien et la page, comme prospection.js.
'use strict';

const CHIFFRES_SLUG = 'chiffres-prospection';
const LCSp = window.LAChiffresSponsors;
// Règle de la loop sponsors : un test se tranche à partir de 40 envois par branche.
const CHIFFRES_MIN = 40;

function chiffresData() {
  const c = data.chiffresProspection;
  return c && c.totaux ? c : null;
}
const chN = (v) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : '<span class="tiny" title="Pas mesuré">?</span>');
const chPct = (v) => (v === null || v === undefined ? '—' : v.toLocaleString('fr-FR') + ' %');
const chDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(+d) ? '?' : d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

function chBox(titre, valeur, detail) {
  return `<div class="metricbox"><span class="tiny">${esc(titre)}</span><strong>${valeur}</strong>${detail ? `<span class="tiny">${detail}</span>` : ''}</div>`;
}

// Pastilles du haut : le parcours, de l'entreprise contactée au rendez-vous.
function chiffresTop(t) {
  const pctC = (v) => chPct(LCSp.taux(v, t.contactees));
  return `<div class="metricgrid">
${chBox('Entreprises contactées', chN(t.contactees), `${chN(t.premiers_mails)} premiers mails envoyés · ${chN(t.pretes)} prêtes à partir · ${chN(t.email_a_trouver)} sans email`)}
${chBox('Relancées', chN(t.relancees), `${chN(t.relances_envoyees)} relances envoyées`)}
${chBox('Réponses humaines', chN(t.reponses), `${pctC(t.reponses)} des contactées`)}
${chBox('Réponses positives', chN(t.positives), `${pctC(t.positives)} des contactées · ${chN(t.rdv)} rendez-vous · ${chN(t.signes)} signé(s)`)}
${chBox('Réponses neutres', chN(t.neutres), 'Accusé de réception, renvoi vers une autre adresse')}
${chBox('Réponses négatives', chN(t.negatives), t.a_classer ? `${chN(t.a_classer)} réponse(s) pas encore classée(s)` : 'Toutes les réponses sont classées')}
${chBox('STOP', chN(t.stop), `${pctC(t.stop)} des contactées`)}
${chBox('Sans réponse', chN(t.sans_reponse), `${chN(t.sans_reponse_en_cours)} encore dans les relances · ${chN(t.sans_reponse_finie)} séquence finie · dont ${chN(t.seulement_reponse_auto)} avec seulement une réponse automatique`)}
${chBox('Adresses rejetées', chN(t.rejets), 'Le mail n’est jamais arrivé et rien n’est reparti depuis')}
</div>`;
}

// Quand les entreprises répondent : au premier mail ou après quelle relance.
function chiffresMoment(m) {
  const total = LCSp.MOMENTS.reduce((n, x) => n + (m[x.key] || 0), 0);
  if (!total) return '';
  const rows = LCSp.MOMENTS.map((x) => `<tr><td>${esc(x.label)}</td><td class="r">${chN(m[x.key])}</td><td class="r">${chPct(LCSp.taux(m[x.key] || 0, total))}</td></tr>`).join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Quand les entreprises répondent</h2><p class="tiny">Réponses humaines (hors STOP) selon le dernier mail reçu avant la réponse. Sert à juger les relances.</p><table class="mtbl"><thead><tr><th>Moment</th><th class="r">Réponses</th><th class="r">Part</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

// Un découpage (type de mail, secteur, taille, prix) : ce qui marche le mieux.
function chiffresPar(p, groupe) {
  const rows = LCSp.lignes(groupe);
  if (!rows.length) return '';
  const fiables = rows.filter((r) => (r.contactees || 0) >= CHIFFRES_MIN && r.taux_positives !== null);
  const meilleur = fiables.length ? fiables.reduce((a, b) => (b.taux_positives > a.taux_positives || (b.taux_positives === a.taux_positives && b.taux_reponse > a.taux_reponse) ? b : a)) : null;
  const body = rows
    .map((r) => {
      const peu = (r.contactees || 0) < CHIFFRES_MIN;
      const star = meilleur && r.code === meilleur.code ? ' ⭐' : '';
      return `<tr${peu ? ' style="opacity:.65"' : ''}><td>${esc(r.label)}${star}${peu ? '<div class="tiny">Moins de 40 contactées : trop tôt pour juger</div>' : ''}</td><td class="r">${chN(r.contactees)}</td><td class="r">${chN(r.reponses)}</td><td class="r">${chPct(r.taux_reponse)}</td><td class="r"><strong>${chN(r.positives)}</strong></td><td class="r"><strong>${chPct(r.taux_positives)}</strong></td><td class="r">${chN(r.neutres)}</td><td class="r">${chN(r.negatives)}</td><td class="r">${chN(r.a_classer)}</td><td class="r">${chN(r.stop)}</td><td class="r">${chN(r.rejets)}</td><td class="r">${chN(r.sans_reponse)}</td><td class="r">${chN(r.rdv)}</td></tr>`;
    })
    .join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">${esc(p.titre)}</h2>${meilleur ? `<p class="tiny">⭐ Meilleur taux de réponses positives parmi ceux qui ont au moins 40 entreprises contactées.</p>` : ''}<div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>${esc(p.colonne)}</th><th class="r">Contactées</th><th class="r">Réponses</th><th class="r">% réponses</th><th class="r">Positives</th><th class="r">% positives</th><th class="r">Neutres</th><th class="r">Négatives</th><th class="r">À classer</th><th class="r">STOP</th><th class="r">Rejets</th><th class="r">Sans réponse</th><th class="r">RDV</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

// Semaine par semaine, la plus récente en haut.
function chiffresSemaines(s) {
  const keys = Object.keys(s || {}).sort().reverse();
  if (!keys.length) return '';
  const fmt = (d) => d.split('-').reverse().slice(0, 2).join('/');
  const body = keys
    .map((k) => {
      const w = s[k];
      return `<tr><td style="white-space:nowrap">Semaine du ${esc(fmt(k))}</td><td class="r">${chN(w.premiers_mails)}</td><td class="r">${chN(w.relances)}</td><td class="r">${chN(w.reponses)}</td><td class="r">${chN(w.positives)}</td><td class="r">${chN(w.negatives)}</td><td class="r">${chN(w.stop)}</td></tr>`;
    })
    .join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Semaine par semaine</h2><p class="tiny">Une réponse compte la semaine où elle arrive, pas celle du mail.</p><div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>Semaine</th><th class="r">Premiers mails</th><th class="r">Relances</th><th class="r">Réponses</th><th class="r">Positives</th><th class="r">Négatives</th><th class="r">STOP</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

function chiffresPage() {
  const c = chiffresData();
  const head = `<div class="heading"><div><div class="tiny" style="margin-bottom:8px">${esc(projectDef.name.toUpperCase())} / CHIFFRES PROSPECTION</div><h1>Chiffres prospection</h1><p class="intro">Toutes les entreprises démarchées depuis le début : combien ont été contactées et relancées, combien ont répondu (positif, neutre, négatif), dit STOP ou n’ont rien dit, et quel type de mail et quel type d’entreprise marchent le mieux.</p></div></div>`;
  if (!c) return `${head}<div class="empty">Pas encore de chiffres : ils arrivent avec le relevé horaire du serveur Impacteur Sponsors.</div>`;
  const t = c.totaux;
  const definitions = `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Comment lire ces chiffres</h2><p class="tiny">Chaque entreprise contactée est dans une seule case : réponse humaine, STOP, adresse rejetée ou sans réponse. Une réponse est classée par la loop en la lisant : positive (intéressée, veut parler, demande le kit, négocie), neutre (accusé de réception, renvoi vers une autre adresse ou équipe), négative (non, pas de budget, pas maintenant). Les newsletters, tickets automatiques et alertes d’ouverture ne comptent pas comme réponses. « À classer » = réponse que la loop n’a pas encore lue. Les relances s’arrêtent 8 jours après le premier mail (règle du 10/12).</p></section>`;
  return `${head}<p class="tiny">Mis à jour le ${esc(chDate(c.recu_le))} · ${esc(c.origine || 'Serveur Impacteur Sponsors')}</p>${chiffresTop(t)}${chiffresMoment(c.moment_reponse || {})}${LCSp.PAR.map((p) => chiffresPar(p, c[p.key])).join('')}${chiffresSemaines(c.semaines)}${definitions}`;
}

// render : ajoute le lien dans les projets qui ont des chiffres, et affiche la page.
const baseRenderChiffres = render;
render = function () {
  const isPage = location.hash.slice(1) === CHIFFRES_SLUG;
  baseRenderChiffres();
  if (!chiffresData() && !isPage) return;
  const nav = document.getElementById('nav');
  if (isPage) nav.querySelectorAll('a.active').forEach((a) => a.classList.remove('active'));
  nav.insertAdjacentHTML('beforeend', `<a href="#${CHIFFRES_SLUG}" class="${isPage ? 'active' : ''}"><span class="num">📊</span>Chiffres prospection</a>`);
  if (isPage) {
    document.getElementById('breadcrumb').textContent = 'Chiffres prospection';
    main.innerHTML = chiffresPage();
  }
};

render();
