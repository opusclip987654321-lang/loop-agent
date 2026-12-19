// Onglet Prospection communauté (demande de Walid du 18/12/2026) : le parcours des MP de
// prospection, de l'envoi au payant, mois par mois et réseau par réseau (Walid, 18/12 : « mois
// par mois, pas jour par jour »), pour voir à quelle
// étape la personne décroche.
// - Les agents remplissent l'onglet à chaque tour (outil enregistrer_prospection).
// - « ? » = donnée absente (pas mesurée ce jour-là), jamais confondue avec 0.
// - Le lien n'apparaît que dans les projets qui ont des chiffres de prospection.
// Chargé après agenda.js : ajoute le lien et la page, comme agenda.js.
'use strict';

const PROSP_SLUG = 'prospection';
const LPc = window.LAProspection;
// Colonnes affichées : Walid 19/12 « il faut enlever la colonne réponse, la colonne lien envoyé ».
// Les chiffres restent enregistrés (outil des agents), seulement masqués ici.
const PROSP_HIDDEN = ['replies', 'links'];
const PROSP_STEPS = LPc.STEPS.filter((s) => !PROSP_HIDDEN.includes(s.key));

function prospList() {
  return Array.isArray(data.prospection) ? data.prospection.filter((r) => r && r.date && r.network) : [];
}
const prospNum = (v) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : '<span class="tiny" title="Pas mesuré">?</span>');
const prospRate = (v) => (v === null ? '—' : v.toLocaleString('fr-FR') + ' %');
const prospNet = (n) => LPc.NETWORK_LABELS[n] || n;
const PROSP_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const prospMonth = (k) => `${PROSP_MOIS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;

// Pastilles du haut : mois en cours contre le mois d'avant, par réseau.
function prospMonthBoxes(list) {
  const P = window.LAPeriodes;
  const [prev, cur] = P.lastKeys('mois', 2);
  const now = LPc.byNetworkForPeriod(list, cur, 'mois');
  const before = LPc.byNetworkForPeriod(list, prev, 'mois');
  const nets = LPc.NETWORKS.filter((n) => now[n] && typeof now[n].sent === 'number');
  if (!nets.length) return '';
  const diff = (a, b) => {
    if (typeof a !== 'number' || typeof b !== 'number') return '';
    const d = a - b;
    return `<span class="tiny" style="color:var(--${d >= 0 ? 'green' : 'red'})">${d >= 0 ? '+' : ''}${d.toLocaleString('fr-FR')} vs mois d’avant (${b.toLocaleString('fr-FR')})</span>`;
  };
  const boxes = nets
    .map((n) => {
      const t = now[n] || LPc.totals([]);
      const b = before[n] || LPc.totals([]);
      return `<div class="metricbox"><span class="tiny">${esc(prospNet(n))} · ce mois-ci</span>
<strong>${prospNum(t.sent)} MP → ${prospNum(t.positives)} positives</strong>
<span class="tiny">Taux de positives : ${prospRate(LPc.positiveRate(t))} · payants : ${prospNum(t.paid)}</span>
${diff(t.sent, b.sent)}</div>`;
    })
    .join('');
  return `<div class="metricgrid">${boxes}</div><p class="tiny">Mois en cours (${esc(prospMonth(cur))}), jusqu’à aujourd’hui. Taux de positives = réponses positives ÷ MP envoyés, compté seulement sur les jours où les réponses sont connues.</p>`;
}

// Tableau principal : une ligne par mois et par réseau, le parcours de gauche à droite.
function prospMonthSection(list) {
  const rows = LPc.byMonthNetwork(list);
  const head = PROSP_STEPS.map((s) => `<th class="r">${esc(s.label)}</th>`).join('');
  const body = rows
    .map((r) => {
      const cells = PROSP_STEPS.map((s) => `<td class="r">${prospNum(r[s.key])}</td>`).join('');
      return `<tr><td style="white-space:nowrap">${esc(prospMonth(r.month))}<div class="tiny">${r.days} jour${r.days > 1 ? 's' : ''} de prospection</div></td><td>${esc(prospNet(r.network))}</td>${cells}<td class="r">${prospRate(LPc.positiveRate(r))}</td></tr>`;
    })
    .join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Mois par mois</h2><p class="tiny">De gauche à droite, le chemin de la personne : là où le chiffre chute d’un coup, c’est l’étape à améliorer. « ? » = pas mesuré ce mois-là (un total partiel s’affiche quand seuls certains jours sont connus).</p><div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>Mois</th><th>Réseau</th>${head}<th class="r">% positives</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

// Comparaison des textes testés, mois par mois.
function prospTextSection(list) {
  const months = [...new Set(list.map((r) => String(r.date).slice(0, 7)))].sort().reverse();
  const rows = months.flatMap((m) => LPc.byText(list.filter((r) => String(r.date).startsWith(m))).map((t) => ({ ...t, month: m })));
  if (!rows.length) return '';
  const head = PROSP_STEPS.map((s) => `<th class="r">${esc(s.label)}</th>`).join('');
  const body = rows
    .map((r) => `<tr><td style="white-space:nowrap">${esc(prospMonth(r.month))}</td><td>${esc(prospNet(r.network))}</td><td><strong>${esc(r.text)}</strong><div class="tiny">${r.days} jour${r.days > 1 ? 's' : ''}</div></td>${PROSP_STEPS.map((s) => `<td class="r">${prospNum(r[s.key])}</td>`).join('')}<td class="r">${prospRate(LPc.positiveRate(r))}</td></tr>`)
    .join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Par texte testé, mois par mois</h2><div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>Mois</th><th>Réseau</th><th>Texte</th>${head}<th class="r">% positives</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

function prospectionPage() {
  const list = prospList();
  const head = `<div class="heading"><div><div class="tiny" style="margin-bottom:8px">${esc(projectDef.name.toUpperCase())} / PROSPECTION COMMUNAUTÉ</div><h1>Prospection communauté</h1><p class="intro">Les messages privés envoyés aux abonnés, et ce qu’ils deviennent : réponse positive, clic sur le lien, abonné payant. Les agents remplissent cette page à chaque tour.</p></div></div>`;
  if (!list.length) return `${head}<div class="empty">Pas encore de chiffres de prospection.</div>`;
  return `${head}${prospMonthBoxes(list)}${prospMonthSection(list)}${prospTextSection(list)}`;
}

// render : ajoute le lien (après Agenda) dans les projets qui ont des chiffres, et affiche la page.
const baseRenderProspection = render;
render = function () {
  const isProsp = location.hash.slice(1) === PROSP_SLUG;
  baseRenderProspection();
  if (!prospList().length && !isProsp) return;
  const nav = document.getElementById('nav');
  if (isProsp) nav.querySelectorAll('a.active').forEach((a) => a.classList.remove('active'));
  nav.insertAdjacentHTML('beforeend', `<a href="#${PROSP_SLUG}" class="${isProsp ? 'active' : ''}"><span class="num">📈</span>Prospection communauté</a>`);
  if (isProsp) {
    document.getElementById('breadcrumb').textContent = 'Prospection communauté';
    main.innerHTML = prospectionPage();
  }
};

render();
