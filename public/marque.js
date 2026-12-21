// Onglet Marque (demande de Walid du 21/12/2026) : tout ce qu'il faut pour créer et déposer
// sa marque de riz (vendue au Cameroun, au Gabon et peut-être en France), au même endroit,
// juste sous Export riz.
// - Rangé en 6 secteurs, dans l'ordre où l'on avance : étapes, nom et logo, dépôt,
//   sac et étiquette, société et papiers, budget.
// - Le contenu vit sur le serveur (document « marque »), jamais dans le code : les agents
//   l'écrivent avec ecrire_marque, Walid peut corriger un secteur à la main.
// - Même mise en forme que l'onglet Export riz (rizMarkdown : tout le texte est échappé).
// Chargé après export-riz.js, dont il réutilise rizMarkdown et rizDate.
'use strict';

const MARQUE_SLUG = 'marque';
const MARQUE_KEY = 'marque';
const MARQUE_SECTORS = [
  { id: 'etapes', title: 'Étapes', icon: '🧭', hint: 'Le chemin de A à Z, où on en est, et ce que tu dois décider.' },
  { id: 'nom', title: 'Nom et logo', icon: '✏️', hint: 'Choisir le nom, vérifier qu’il est libre (recherche d’antériorité), le logo.' },
  { id: 'depot', title: 'Dépôt', icon: '📜', hint: 'Déposer la marque : OAPI (Cameroun, Gabon et 15 autres pays), France, Europe. Coûts et délais.' },
  { id: 'emballage', title: 'Sac et étiquette', icon: '🛍️', hint: 'Mentions obligatoires, langues, certificat de conformité, types de sacs, impression.' },
  { id: 'societe', title: 'Société et papiers', icon: '🏢', hint: 'À quel nom déposer, société, mandataire, papiers pour vendre.' },
  { id: 'budget', title: 'Budget', icon: '💶', hint: 'Combien ça coûte, poste par poste, avec la source de chaque montant.' },
];
let marqueSector = MARQUE_SECTORS[0].id;

function marqueDoc() {
  try {
    const raw = LA.get(MARQUE_KEY);
    const d = raw ? JSON.parse(raw) : null;
    if (d && typeof d === 'object' && !Array.isArray(d)) {
      if (!d.sectors || typeof d.sectors !== 'object') d.sectors = {};
      return d;
    }
  } catch {}
  return { sectors: {} };
}

function setMarqueSector(id) {
  if (!MARQUE_SECTORS.some((s) => s.id === id)) return;
  marqueSector = id;
  render();
}
function editMarqueDialog() {
  const s = MARQUE_SECTORS.find((x) => x.id === marqueSector);
  const cur = marqueDoc().sectors[s.id] || {};
  modal(
    'Modifier « ' + s.title + ' »',
    `<p class="note">Texte simple : <code>### Titre</code>, <code>- liste</code>, <code>| tableau |</code>, <code>**gras**</code>. Pas de mot de passe ni de donnée bancaire.</p><textarea id="marqueText" style="min-height:360px;font-family:ui-monospace,monospace;font-size:0.85rem">${esc(cur.content || '')}</textarea><label for="marqueSource">D’où viennent ces infos</label><input id="marqueSource" value="${esc(cur.source || '')}" placeholder="ex. devis du mandataire du 05/01"><div class="actions">${btn('Enregistrer', 'saveMarqueSector()', 'good')}${btn('Annuler', 'closeDialog()')}</div>`,
  );
}
function saveMarqueSector() {
  const s = MARQUE_SECTORS.find((x) => x.id === marqueSector);
  const content = String(document.getElementById('marqueText').value || '').slice(0, 30000);
  const source = String(document.getElementById('marqueSource').value || '').trim().slice(0, 300);
  const doc = marqueDoc();
  doc.sectors[s.id] = { content, source, updatedAt: new Date().toISOString(), updatedBy: 'walid' };
  LA.set(MARQUE_KEY, JSON.stringify(doc));
  closeDialog();
  render();
  notify('« ' + s.title + ' » enregistré.');
}

function marquePage() {
  const doc = marqueDoc();
  const tabs = MARQUE_SECTORS.map((s, i) => {
    const filled = !!(doc.sectors[s.id] && doc.sectors[s.id].content);
    return btn(`${i + 1}. ${s.icon} ${s.title}${filled ? '' : ' (vide)'}`, `setMarqueSector('${s.id}')`, marqueSector === s.id ? 'active' : '');
  }).join('');
  const s = MARQUE_SECTORS.find((x) => x.id === marqueSector);
  const cur = doc.sectors[s.id] || {};
  const meta = [cur.updatedAt ? 'Mis à jour le ' + rizDate(cur.updatedAt) + (cur.updatedBy === 'walid' ? ' par toi' : ' par l’agent') : '', cur.source ? 'Source : ' + cur.source : '']
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  const body = cur.content
    ? `<div class="riz-body">${rizMarkdown(cur.content)}</div>`
    : `<div class="empty">Rien pour l’instant dans « ${esc(s.title)} ». L’agent le remplira, ou ajoute-le toi-même.</div>`;
  return `<div class="heading"><div><div class="tiny" style="margin-bottom:8px">TOUS PROJETS / MARQUE</div><h1>Création et dépôt de marque</h1><p class="intro">Ta marque de riz, du choix du nom au sac imprimé : les étapes, le dépôt (OAPI pour le Cameroun et le Gabon, France), l’étiquette et le budget.</p></div></div>
<div class="toolbar riz-tabs">${tabs}</div>
<section class="tile" style="margin-top:14px"><div class="mline" style="align-items:flex-start"><div><h2 style="margin:0">${s.icon} ${esc(s.title)}</h2><p class="note" style="margin:4px 0 0">${esc(s.hint)}</p></div>${btn('Modifier', 'editMarqueDialog()')}</div>${meta ? `<p class="tiny" style="margin-top:10px">${meta}</p>` : ''}${body}</section>`;
}

// render : ajoute le lien Marque juste sous Export riz et affiche sa page.
const baseRenderMarque = render;
render = function () {
  const isMarque = location.hash.slice(1) === MARQUE_SLUG;
  baseRenderMarque();
  const nav = document.getElementById('nav');
  if (isMarque) nav.querySelectorAll('a.active').forEach((a) => a.classList.remove('active'));
  const link = `<a href="#${MARQUE_SLUG}" class="${isMarque ? 'active' : ''}"><span class="num">🏷️</span>Marque</a>`;
  const riz = nav.querySelector(`a[href="#${RIZ_SLUG}"]`);
  if (riz) riz.insertAdjacentHTML('afterend', link);
  else nav.insertAdjacentHTML('beforeend', link);
  if (isMarque) {
    document.getElementById('breadcrumb').textContent = 'Marque';
    main.innerHTML = marquePage();
  }
};

render();
