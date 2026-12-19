// Onglet Revenus vidéo (demande de Walid du 19/12/2026) : un tableau par semaine, montant gagné
// sur TikTok, Facebook et YouTube, nombre de vidéos longues et de shorts, total de la semaine.
// - Les agents le remplissent chaque semaine (outil enregistrer_revenus_video).
// - « ? » = pas relevé, jamais confondu avec 0. « * » = total partiel (une plateforme manque).
// - Le lien n'apparaît que dans les projets qui ont des revenus vidéo, juste sous
//   « Prospection communauté ». Chargé après prospection.js.
'use strict';

const REV_SLUG = 'revenus-video';
const LRv = window.LARevenusVideo;
const REV_MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function revList() {
  return LRv.sorted(data.revenusVideo);
}
const revEur = (v) =>
  typeof v === 'number' ? v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : '<span class="tiny" title="Pas relevé">?</span>';
const revNum = (v) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : '<span class="tiny" title="Pas relevé">?</span>');
const revDay = (iso) => `${Number(iso.slice(8, 10))} ${REV_MOIS[Number(iso.slice(5, 7)) - 1]}`;
const revWeek = (monday) => `${revDay(monday)} → ${revDay(LRv.weekEnd(monday))} ${LRv.weekEnd(monday).slice(0, 4)}`;
const revTotal = (t) => (t.value === null ? revEur(null) : revEur(t.value) + (t.partial ? '<span title="Total partiel : une plateforme n’est pas relevée">*</span>' : ''));

function revenusPage() {
  const list = revList();
  const head = `<div class="heading"><div><div class="tiny" style="margin-bottom:8px">${esc(projectDef.name.toUpperCase())} / REVENUS VIDÉO</div><h1>Revenus vidéo</h1><p class="intro">Ce que les vidéos rapportent chaque semaine (du lundi au dimanche) sur TikTok, Facebook et YouTube, avec le nombre de vidéos longues et de shorts publiés. Rempli chaque semaine.</p></div></div>`;
  if (!list.length) return `${head}<div class="empty">Pas encore de revenus vidéo.</div>`;
  const plat = LRv.PLATFORMS.map((p) => `<th class="r">${esc(p.label)}</th>`).join('');
  const body = list
    .map((r) => {
      const cells = LRv.PLATFORMS.map((p) => `<td class="r">${revEur(r[p.key])}</td>`).join('');
      const note = r.note ? `<div class="tiny">${esc(r.note)}</div>` : '';
      return `<tr><td style="white-space:nowrap">${esc(revWeek(r.week))}${note}</td>${cells}<td class="r">${revNum(r.longues)}</td><td class="r">${revNum(r.shorts)}</td><td class="r"><strong>${revTotal(LRv.total(r))}</strong></td></tr>`;
    })
    .join('');
  const c = LRv.cumul(list);
  const foot = `<tr><td><strong>Depuis le début</strong><div class="tiny">${list.length} semaine${list.length > 1 ? 's' : ''}</div></td><td colspan="5"></td><td class="r"><strong>${revTotal({ value: c.value, partial: c.partial > 0 })}</strong></td></tr>`;
  const table = `<section class="tile" style="margin-top:14px"><h2 style="margin-top:0">Semaine par semaine</h2><div style="overflow-x:auto"><table class="mtbl"><thead><tr><th>Semaine</th>${plat}<th class="r">Vidéos longues</th><th class="r">Shorts</th><th class="r">Total</th></tr></thead><tbody>${body}${foot}</tbody></table></div><p class="tiny">« ? » = pas relevé. « * » = total partiel, une plateforme manque. Shorts = shorts différents de la semaine (le même short publié sur les 3 réseaux compte pour 1). Vidéo longue = 3 minutes ou plus.</p></section>`;
  return head + table;
}

// render : ajoute le lien juste sous « Prospection communauté » (ou en bas du menu) et affiche la page.
const baseRenderRevenus = render;
render = function () {
  const isPage = location.hash.slice(1) === REV_SLUG;
  baseRenderRevenus();
  if (!revList().length && !isPage) return;
  const nav = document.getElementById('nav');
  if (isPage) nav.querySelectorAll('a.active').forEach((a) => a.classList.remove('active'));
  const link = `<a href="#${REV_SLUG}" class="${isPage ? 'active' : ''}"><span class="num">💶</span>Revenus vidéo</a>`;
  const prosp = nav.querySelector('a[href="#prospection"]');
  if (prosp) prosp.insertAdjacentHTML('afterend', link);
  else nav.insertAdjacentHTML('beforeend', link);
  if (isPage) {
    document.getElementById('breadcrumb').textContent = 'Revenus vidéo';
    main.innerHTML = revenusPage();
  }
};

render();
