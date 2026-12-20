// Onglet Export riz (demande de Walid du 20/12/2026) : toutes les infos du projet riz
// Asie → Cameroun / Gabon, au même endroit, juste sous Argent.
// - Rangées en 5 secteurs choisis par Walid, dans son ordre : fournisseurs, prix,
//   produit, transport, pays (« pour que ce soit logique à lire »).
// - Le contenu vit sur le serveur (document « export-riz »), jamais dans le code : les
//   agents l'écrivent avec ecrire_export_riz, Walid peut corriger un secteur à la main.
// - Texte en Markdown simple, affiché sans jamais exécuter de HTML (tout est échappé).
// Chargé après agenda.js : ajoute le lien et la page, comme frais.js.
'use strict';

const RIZ_SLUG = 'export-riz';
const RIZ_KEY = 'export-riz';
const RIZ_SECTORS = [
  { id: 'fournisseurs', title: 'Fournisseurs', icon: '🏭', hint: 'Usines par pays, contacts, mails envoyés et réponses, alertes.' },
  { id: 'prix', title: 'Prix', icon: '💲', hint: 'Prix d’achat (FOB) par pays et par type de riz, marges.' },
  { id: 'produit', title: 'Produit', icon: '🌾', hint: 'Types de riz, qualités, ce que veulent les acheteurs, certificats.' },
  { id: 'transport', title: 'Transport', icon: '🚢', hint: 'Fret, ports, conteneurs, délais, rendu Douala et Gabon.' },
  { id: 'pays', title: 'Pays', icon: '🌍', hint: 'Pays d’achat (Vietnam, Thaïlande, Cambodge, Laos) et pays de vente (Cameroun, Gabon, France).' },
];
let rizSector = RIZ_SECTORS[0].id;

function rizDoc() {
  try {
    const raw = LA.get(RIZ_KEY);
    const d = raw ? JSON.parse(raw) : null;
    if (d && typeof d === 'object' && !Array.isArray(d)) {
      if (!d.sectors || typeof d.sectors !== 'object') d.sectors = {};
      return d;
    }
  } catch {}
  return { sectors: {} };
}

// Liens : seulement http(s) et mailto, ouverts dans un nouvel onglet.
function rizSafeUrl(u) {
  const s = String(u || '').trim();
  return /^(https?:\/\/|mailto:)/i.test(s) ? s : '';
}
// Mise en forme d'une ligne : le texte est déjà échappé quand on arrive ici.
function rizInline(s) {
  return s
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
      const u = rizSafeUrl(url.replace(/&amp;/g, '&'));
      return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label}</a>` : m;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (m, pre, url) => `${pre}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
}
function rizCells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => rizInline(c.trim()));
}
function rizMarkdown(src) {
  const lines = esc(String(src || '').replace(/\r/g, '')).split('\n');
  const out = [];
  let para = [];
  let list = null;
  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map(rizInline).join('<br>')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${rizInline(i)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t) {
      flushPara();
      flushList();
      continue;
    }
    if (t.startsWith('|')) {
      flushPara();
      flushList();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      i--;
      const sep = rows.length > 1 && /^\|?\s*:?-{2,}/.test(rows[1].trim());
      const head = sep ? `<thead><tr>${rizCells(rows[0]).map((c) => `<th>${c}</th>`).join('')}</tr></thead>` : '';
      const body = (sep ? rows.slice(2) : rows).map((r) => `<tr>${rizCells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
      out.push(`<div style="overflow-x:auto"><table class="mtbl riz-table">${head}<tbody>${body}</tbody></table></div>`);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(t);
    if (h) {
      flushPara();
      flushList();
      const lvl = Math.min(h[1].length + 1, 4);
      out.push(`<h${lvl} class="riz-h">${rizInline(h[2])}</h${lvl}>`);
      continue;
    }
    const li = /^([-*•]|\d+[.)])\s+(.*)$/.exec(t);
    if (li) {
      flushPara();
      const tag = /\d/.test(li[1]) ? 'ol' : 'ul';
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      list.items.push(li[2]);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(t)) {
      flushPara();
      flushList();
      out.push('<hr class="riz-hr">');
      continue;
    }
    flushList();
    para.push(t);
  }
  flushPara();
  flushList();
  return out.join('');
}

function rizDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function setRizSector(id) {
  if (!RIZ_SECTORS.some((s) => s.id === id)) return;
  rizSector = id;
  render();
}
function editRizDialog() {
  const s = RIZ_SECTORS.find((x) => x.id === rizSector);
  const cur = rizDoc().sectors[s.id] || {};
  modal(
    'Modifier « ' + s.title + ' »',
    `<p class="note">Texte simple : <code>### Titre</code>, <code>- liste</code>, <code>| tableau |</code>, <code>**gras**</code>. Pas de mot de passe ni de donnée bancaire.</p><textarea id="rizText" style="min-height:360px;font-family:ui-monospace,monospace;font-size:0.85rem">${esc(cur.content || '')}</textarea><label for="rizSource">D’où viennent ces infos</label><input id="rizSource" value="${esc(cur.source || '')}" placeholder="ex. appel avec l’usine du 22/12"><div class="actions">${btn('Enregistrer', 'saveRizSector()', 'good')}${btn('Annuler', 'closeDialog()')}</div>`,
  );
}
function saveRizSector() {
  const s = RIZ_SECTORS.find((x) => x.id === rizSector);
  const content = String(document.getElementById('rizText').value || '').slice(0, 30000);
  const source = String(document.getElementById('rizSource').value || '').trim().slice(0, 300);
  const doc = rizDoc();
  doc.sectors[s.id] = { content, source, updatedAt: new Date().toISOString(), updatedBy: 'walid' };
  LA.set(RIZ_KEY, JSON.stringify(doc));
  closeDialog();
  render();
  notify('« ' + s.title + ' » enregistré.');
}

function rizPage() {
  const doc = rizDoc();
  const tabs = RIZ_SECTORS.map((s, i) => {
    const filled = !!(doc.sectors[s.id] && doc.sectors[s.id].content);
    return btn(`${i + 1}. ${s.icon} ${s.title}${filled ? '' : ' (vide)'}`, `setRizSector('${s.id}')`, rizSector === s.id ? 'active' : '');
  }).join('');
  const s = RIZ_SECTORS.find((x) => x.id === rizSector);
  const cur = doc.sectors[s.id] || {};
  const meta = [cur.updatedAt ? 'Mis à jour le ' + rizDate(cur.updatedAt) + (cur.updatedBy === 'walid' ? ' par toi' : ' par l’agent') : '', cur.source ? 'Source : ' + cur.source : '']
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  const body = cur.content
    ? `<div class="riz-body">${rizMarkdown(cur.content)}</div>`
    : `<div class="empty">Rien pour l’instant dans « ${esc(s.title)} ». L’agent le remplira avec le dossier riz, ou ajoute-le toi-même.</div>`;
  return `<div class="heading"><div><div class="tiny" style="margin-bottom:8px">TOUS PROJETS / EXPORT RIZ</div><h1>Export riz</h1><p class="intro">Riz d’Asie (Vietnam, Thaïlande, Cambodge, Laos) vers le Cameroun et le Gabon : tout le projet au même endroit, rangé en 5 secteurs.</p></div></div>
<div class="toolbar riz-tabs">${tabs}</div>
<section class="tile" style="margin-top:14px"><div class="mline" style="align-items:flex-start"><div><h2 style="margin:0">${s.icon} ${esc(s.title)}</h2><p class="note" style="margin:4px 0 0">${esc(s.hint)}</p></div>${btn('Modifier', 'editRizDialog()')}</div>${meta ? `<p class="tiny" style="margin-top:10px">${meta}</p>` : ''}${body}</section>`;
}

// render : ajoute le lien Export riz juste sous Argent (demande de Walid) et affiche sa page.
const baseRenderRiz = render;
render = function () {
  const isRiz = location.hash.slice(1) === RIZ_SLUG;
  baseRenderRiz();
  const nav = document.getElementById('nav');
  if (isRiz) nav.querySelectorAll('a.active').forEach((a) => a.classList.remove('active'));
  const link = `<a href="#${RIZ_SLUG}" class="${isRiz ? 'active' : ''}"><span class="num">🌾</span>Export riz</a>`;
  const money = nav.querySelector(`a[href="#${moneyPage.slug}"]`);
  if (money) money.insertAdjacentHTML('afterend', link);
  else nav.insertAdjacentHTML('beforeend', link);
  if (isRiz) {
    document.getElementById('breadcrumb').textContent = 'Export riz';
    main.innerHTML = rizPage();
  }
};

render();
