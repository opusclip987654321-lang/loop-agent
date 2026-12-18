// Onglet Prospection communauté (demande de Walid du 18/12/2026) : le parcours des MP de
// prospection, de l'envoi au payant, jour par jour et réseau par réseau, pour voir à quelle
// étape la personne décroche.
// - Les agents remplissent l'onglet à chaque tour (outil enregistrer_prospection).
// - « ? » = donnée absente (pas mesurée ce jour-là), jamais confondue avec 0.
// - Le lien n'apparaît que dans les projets qui ont des chiffres de prospection.
// Chargé après agenda.js : ajoute le lien et la page, comme agenda.js.
'use strict';

const PROSP_SLUG = 'prospection';
const LPc = window.LAProspection;

function prospList() {
  return Array.isArray(data.prospection) ? data.prospection.filter((r) => r && r.date && r.network) : [];
}
const prospNum = (v) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : '<span class="tiny" title="Pas mesuré">?</span>');
const prospRate = (v) => (v === null ? '—' : v.toLocaleString('fr-FR') + ' %');
const prospNet = (n) => LPc.NETWORK_LABELS[n] || n;
const prospDay = (d) => {
  const [y, m, j] = d.split('-');
  return `${j}/${m}`;
};

// Pastilles du haut : semaine en cours (lundi → aujourd'hui) contre la semaine d'avant, par réseau.
function prospWeekSection(list) {
  const P = window.LAPeriodes;
  const [prev, cur] = P.lastKeys('semaine', 2);
  const now = LPc.byNetworkForPeriod(list, cur, 'semaine');
  const before = LPc.byNetworkForPeriod(list, prev, 'semaine');
  const nets = LPc.NETWORKS.filter((n) => now[n] || before[n]);
  if (!nets.length) return '';
  const diff = (a, b) => {
    if (typeof a !== 'number' || typeof b !== 'number') return '';
    const d = a - b;
    return `<span class="tiny" style="color:var(--${d >= 0 ? 'green' : 'red'})">${d >= 0 ? '+' : ''}${d.toLocaleString('fr-FR')} vs semaine d’avant (${b.toLocaleString('fr-FR')})</span>`;
  };
  const boxes = nets
    .map((n) => {
      const t = now[n] || LPc.totals([]);
      const b = before[n] || LPc.totals([]);
      return `<div class="metricbox"><span class="tiny">${esc(prospNet(n))} · cette semaine</span>
<strong>${prospNum(t.sent)} MP → ${prospNum(t.positives)} positives</strong>
<span class="tiny">Taux de positives : ${prospRate(LPc.rate(t.positives, t.sent))} · payants : ${prospNum(t.paid)}</span>
${diff(t.sent, b.sent)}</div>`;
    })
    .join('');
  return `<div class="metricgrid">${boxes}</div><p class="tiny">Semaine du lundi à aujourd’hui (${esc(P.label(cur, 'semaine'))}). Taux de positives = réponses positives ÷ MP envoyés le même jour (une réponse peut arriver le lendemain de l’envoi).</p>`;
}

// Tableau principal : une ligne par jour et par réseau, le parcours de gauche à droite.
function prospDaySection(list) {
  const rows = LPc.byDayNetwork(list).slice(0, 60);
  const head = LPc.STEPS.map((s) => `<th class="r">${esc(s.label)}</th>`).join('');
  const body = rows
    .map((r) => {
      const cells = LPc.STEPS.map((s) => `<td class="r">${prospNum(r[s.key])}</td>`).join('');
      const notes = list
        .filter((x) => x.date === r.date && x.network === r.network && x.note)
        .map((x) => esc(x.note))
        .join(' · ');
      return `<tr><td style="white-space:nowrap">${esc(prospDay(r.date))}</td><td>${esc(prospNet(r.network))}${notes ? `<div class="tiny">${notes}</div>` : ''}</td>${cells}<td class="r">${prospRate(LPc.rate(r.positives, r.sent))}</td></tr>`;
    })
    .join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Jour par jour</h2><p class="tiny">De gauche à droite, le chemin de la personne : là où le chiffre chute d’un coup, c’est l’étape à améliorer. « ? » = pas mesuré ce jour-là.</p><div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>Jour</th><th>Réseau</th>${head}<th class="r">% positives</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

// Comparaison des textes testés, sur les 14 derniers jours.
function prospTextSection(list) {
  const since = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);
  const rows = LPc.byText(list.filter((r) => r.date >= since));
  if (!rows.length) return '';
  const head = LPc.STEPS.map((s) => `<th class="r">${esc(s.label)}</th>`).join('');
  const body = rows
    .map((r) => `<tr><td>${esc(prospNet(r.network))}</td><td><strong>${esc(r.text)}</strong><div class="tiny">${r.days} jour${r.days > 1 ? 's' : ''}</div></td>${LPc.STEPS.map((s) => `<td class="r">${prospNum(r[s.key])}</td>`).join('')}<td class="r">${prospRate(LPc.rate(r.positives, r.sent))}</td></tr>`)
    .join('');
  return `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Par texte testé (14 derniers jours)</h2><div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>Réseau</th><th>Texte</th>${head}<th class="r">% positives</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

function prospectionPage() {
  const list = prospList();
  const head = `<div class="heading"><div><div class="tiny" style="margin-bottom:8px">${esc(projectDef.name.toUpperCase())} / PROSPECTION COMMUNAUTÉ</div><h1>Prospection communauté</h1><p class="intro">Les messages privés envoyés aux abonnés, et ce qu’ils deviennent : réponse, réponse positive, lien d’abonnement envoyé, clic, abonné payant. Les agents remplissent cette page à chaque tour.</p></div></div>`;
  if (!list.length) return `${head}<div class="empty">Pas encore de chiffres de prospection.</div>`;
  return `${head}${prospWeekSection(list)}${prospDaySection(list)}${prospTextSection(list)}`;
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
