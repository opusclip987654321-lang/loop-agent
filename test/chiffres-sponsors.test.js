import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import '../public/chiffres-sponsors-calc.js';
import { PLANS, nettoyerProjets, appliquerProjet } from '../server/releve-serveurs.js';

const LC = globalThis.LAChiffresSponsors;
const groupe = (o) => ({ contactees: 0, reponses: 0, positives: 0, neutres: 0, negatives: 0, a_classer: 0, stop: 0, rejets: 0, sans_reponse: 0, rdv: 0, ...o });
const chiffres = {
  totaux: { fiches: 1016, contactees: 625, premiers_mails: 708, relancees: 344, relances_envoyees: 434, rejets: 48, stop: 3, reponses: 38, positives: 7, neutres: 21, negatives: 6, a_classer: 4, rdv: 2, signes: 0, sans_reponse: 536, sans_reponse_en_cours: 45, sans_reponse_finie: 491, seulement_reponse_auto: 43, pretes: 82, email_a_trouver: 323, ecartees: 32 },
  moment_reponse: { premier_mail: 21, relance_1: 15, relance_2: 1, relance_3: 0, relance_4_plus: 0 },
  par_style: { s7_idee_courte: groupe({ contactees: 75, reponses: 9, positives: 1 }), s2_court: groupe({ contactees: 40, reponses: 6, positives: 2 }), s3_preuve: groupe({ contactees: 10, positives: 5 }) },
  par_famille: { beaute_mode: groupe({ contactees: 70 }) },
  par_taille: { grande: groupe({ contactees: 300 }) },
  par_variante: { a_prix: groupe({ contactees: 300 }) },
  semaines: { '2026-12-07': { premiers_mails: 74, relances: 143, reponses: 15, positives: 0, negatives: 0, stop: 2 }, '2026-12-14': { premiers_mails: 27, relances: 126, reponses: 13, positives: 3, negatives: 2, stop: 0 } },
};

test('nettoyer : seuls les nombres et les codes attendus entrent', () => {
  const sale = structuredClone(chiffres);
  sale.totaux.nom = 'Kolonell';
  sale.totaux.stop = -1;
  sale.par_style['Nom Entreprise'] = groupe({ contactees: 1 });
  sale.par_style.s2_court.email = 'a@b.fr';
  sale.semaines.hier = { premiers_mails: 1 };
  sale.secret = 'x';
  const c = LC.nettoyer(sale);
  assert.ok(!('nom' in c.totaux));
  assert.ok(!('stop' in c.totaux), 'un nombre négatif est refusé (donnée absente, pas 0)');
  assert.deepEqual(Object.keys(c.par_style), ['s7_idee_courte', 's2_court', 's3_preuve']);
  assert.ok(!('email' in c.par_style.s2_court));
  assert.deepEqual(Object.keys(c.semaines), ['2026-12-07', '2026-12-14']);
  assert.ok(!('secret' in c));
  assert.ok(!JSON.stringify(c).includes('@'));
  assert.equal(LC.nettoyer(null), null);
  assert.equal(LC.nettoyer({ totaux: {} }), null);
  assert.equal(LC.nettoyer('texte'), null);
});

test('lignes : triées par entreprises contactées, avec les taux', () => {
  const l = LC.lignes(chiffres.par_style);
  assert.deepEqual(l.map((x) => x.code), ['s7_idee_courte', 's2_court', 's3_preuve']);
  assert.equal(l[1].taux_positives, 5);
  assert.equal(l[1].taux_reponse, 15);
  assert.equal(l[0].label, 'S7 · Idée courte');
  assert.equal(LC.label('s9_nouveau_style'), 'S9 nouveau style', 'un code inconnu reste lisible');
  assert.equal(LC.taux(1, 0), null);
});

test('le relevé horaire range les chiffres dans le projet Impacteur Sponsors', () => {
  const r = nettoyerProjets({
    'impacteur-sponsors': { jours: { '2026-12-18': { mails_envoyes: 17 } }, etat: { mails_envoyes_total: 708, chiffres } },
    leviaro: { jours: { '2026-12-18': { premiers_mails: 3 } }, etat: { chiffres } },
  });
  assert.equal(r['impacteur-sponsors'].etat.chiffres, undefined, 'pas mélangé aux nombres de etat');
  assert.equal(r['impacteur-sponsors'].chiffres.totaux.contactees, 625);
  assert.equal(r.leviaro.chiffres, undefined, 'seulement Impacteur Sponsors');
  const doc = { kpis: [] };
  const ecrits = appliquerProjet(doc, PLANS['impacteur-sponsors'], r['impacteur-sponsors'], '2026-12-18', '2026-12-18T16:00:00.000Z');
  assert.ok(ecrits.includes('Chiffres prospection'));
  assert.equal(doc.chiffresProspection.recu_le, '2026-12-18T16:00:00.000Z');
  assert.equal(doc.chiffresProspection.totaux.positives, 7);
  // Un relevé suivant remplace le précédent (totaux du moment, pas des ajouts)
  const plus = structuredClone(chiffres);
  plus.totaux.positives = 8;
  appliquerProjet(doc, PLANS['impacteur-sponsors'], nettoyerProjets({ 'impacteur-sponsors': { jours: {}, etat: { chiffres: plus } } })['impacteur-sponsors'], '2026-12-18', '2026-12-18T17:00:00.000Z');
  assert.equal(doc.chiffresProspection.totaux.positives, 8);
  // Un ancien serveur sans chiffres ne touche pas l'onglet
  const sans = nettoyerProjets({ 'impacteur-sponsors': { jours: { '2026-12-18': { mails_envoyes: 1 } }, etat: {} } })['impacteur-sponsors'];
  appliquerProjet(doc, PLANS['impacteur-sponsors'], sans, '2026-12-18', 'z');
  assert.equal(doc.chiffresProspection.recu_le, '2026-12-18T17:00:00.000Z');
});

test('la page s’affiche avec les chiffres, et le lien n’apparaît que s’il y en a', () => {
  const nav = { html: '', insertAdjacentHTML(_, h) { this.html += h; }, querySelectorAll: () => [] };
  const ctx = {
    window: { LAChiffresSponsors: LC },
    data: { chiffresProspection: { recu_le: '2026-12-18T16:00:00.000Z', origine: 'Serveur', ...LC.nettoyer(chiffres) } },
    projectDef: { name: 'Impacteur Sponsors' },
    main: { innerHTML: '' },
    location: { hash: '#chiffres-prospection' },
    esc: (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
    document: { getElementById: (id) => (id === 'nav' ? nav : { textContent: '' }) },
    render: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../public/chiffres-sponsors.js', import.meta.url), 'utf8'), ctx);
  const html = ctx.main.innerHTML;
  assert.match(nav.html, /Chiffres prospection/);
  for (const attendu of ['Entreprises contactées', '625', 'Réponses positives', 'STOP', 'Sans réponse', 'Par type de mail', 'Par type d’entreprise', 'Beauté et mode', 'Semaine du 14/12', 'Après la relance 1', '⭐']) {
    assert.ok(html.includes(attendu), attendu);
  }
  // S3 (10 contactées, 50 % positives) ne peut pas être « le meilleur » : trop peu d'envois
  assert.match(html, /S2 · Court[^<]*⭐/);
  assert.match(html, /trop tôt pour juger/);

  const nav2 = { html: '', insertAdjacentHTML(_, h) { this.html += h; }, querySelectorAll: () => [] };
  const ctx2 = { ...ctx, data: {}, location: { hash: '' }, main: { innerHTML: '' }, document: { getElementById: () => nav2 }, render: () => {} };
  vm.createContext(ctx2);
  vm.runInContext(readFileSync(new URL('../public/chiffres-sponsors.js', import.meta.url), 'utf8'), ctx2);
  assert.equal(nav2.html, '');
});

test('lire_projet donne les chiffres à l’agent Impacteur Sponsors (et rien aux autres projets)', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { openDb } = await import('../server/db.js');
  const { createAgentTools } = await import('../server/agent-tools.js');
  const { enregistrerProjets } = await import('../server/releve-serveurs.js');
  const dataDir = mkdtempSync(join(tmpdir(), 'loop-agent-chiffres-'));
  const db = openDb(dataDir);
  try {
    const tools = Object.fromEntries(createAgentTools({ db, dataDir }).map((t) => [t.name, t]));
    const avant = await tools.lire_projet.handler({ projet: 'impacteur-sponsors' });
    assert.equal(avant.chiffres_prospection, undefined);
    if (!db.getDoc('project:impacteur-sponsors')) db.putDoc('project:impacteur-sponsors', JSON.stringify({ kpis: [] }), 0, 'walid');
    const ecrits = enregistrerProjets(db, nettoyerProjets({ 'impacteur-sponsors': { jours: {}, etat: { chiffres } } }), { aujourdhui: '2026-12-18' });
    assert.ok(ecrits.includes('Chiffres prospection'));
    const p = await tools.lire_projet.handler({ projet: 'impacteur-sponsors' });
    assert.equal(p.chiffres_prospection.totaux.contactees, 625);
    assert.equal(p.chiffres_prospection.par_type_de_mail[0].groupe, 'S7 · Idée courte');
    assert.match(p.chiffres_prospection.consigne, /sens_reponse/);
    assert.equal((await tools.lire_projet.handler({ projet: 'leviaro' })).chiffres_prospection, undefined);
  } finally {
    db.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});
