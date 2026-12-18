import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { createAgentTools } from '../server/agent-tools.js';
import '../public/periodes.js';
import '../public/prospection-calc.js';

const LP = globalThis.LAProspection;
const PROJET = 'impacteur-communaute';

function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), 'loop-agent-prosp-'));
  const db = openDb(dataDir);
  const tools = Object.fromEntries(createAgentTools({ db, dataDir }).map((t) => [t.name, t]));
  const project = () => JSON.parse(db.getDoc('project:' + PROJET)?.value || '{}');
  return { db, tools, project, done: () => (db.close(), rmSync(dataDir, { recursive: true, force: true })) };
}
const iso = (d) => d.toISOString().slice(0, 10);
const TODAY = iso(new Date());

// Chiffres fictifs (le dépôt est public).
test('prospection : une ligne par jour, réseau et texte ; un nouvel appel remplace le total du jour', async () => {
  const s = setup();
  try {
    const msg = await s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', texte: 'D1', mp_envoyes: 40, reponses: 6, positives: 4, d_ou: 'fichier fictif' });
    assert.match(msg, /MP envoyés 40/);
    assert.match(msg, /Payants \?/);
    await s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', texte: 'D1', mp_envoyes: 50, liens_envoyes: 2, d_ou: 'fichier fictif' });
    let list = s.project().prospection;
    assert.equal(list.length, 1, 'même jour, réseau et texte : mis à jour, pas dupliqué');
    assert.equal(list[0].sent, 50, 'le total du jour remplace, il ne s’ajoute pas');
    assert.equal(list[0].positives, 4, 'une étape non redonnée est gardée');
    assert.equal(list[0].links, 2);
    assert.equal(list[0].paid, null, 'donnée absente = null, jamais 0');
    assert.equal(list[0].date, TODAY);

    await s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', texte: 'A', mp_envoyes: 10, positives: 0, d_ou: 'fichier fictif' });
    await s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'facebook', mp_envoyes: 20, d_ou: 'fichier fictif' });
    list = s.project().prospection;
    assert.equal(list.length, 3);
    assert.equal(list.find((r) => r.network === 'facebook').text, 'tous');

    const p = await s.tools.lire_projet.handler({ projet: PROJET });
    assert.equal(p.prospection.semaine_en_cours.instagram.mp_envoyes, 60);
    assert.equal(p.prospection.semaine_en_cours.instagram.positives, 4);
    assert.equal(p.prospection.semaine_en_cours.instagram.payants, 'indisponible');
    assert.equal(p.prospection.derniers_jours.length, 3);
  } finally {
    s.done();
  }
});

test('prospection : les entrées invalides sont refusées', async () => {
  const s = setup();
  try {
    await assert.rejects(s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'myspace', mp_envoyes: 1, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', mp_envoyes: -1, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', mp_envoyes: 2.5, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', date: '18/12/2026', mp_envoyes: 1, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_prospection.handler({ projet: PROJET, reseau: 'instagram', d_ou: 'x' }), /au moins un chiffre/);
    assert.equal((s.project().prospection || []).length, 0);
  } finally {
    s.done();
  }
});

test('prospection : calculs (sommes, taux, regroupements)', () => {
  const rows = [
    { date: '2026-01-06', network: 'instagram', text: 'D1', sent: 40, replies: 5, positives: 4, links: null, clicks: null, paid: null },
    { date: '2026-01-06', network: 'instagram', text: 'A', sent: 10, replies: 1, positives: 0, links: null, clicks: null, paid: null },
    { date: '2026-01-07', network: 'facebook', text: 'tous', sent: 0, replies: 3, positives: 2, links: 1, clicks: null, paid: null },
  ];
  const t = LP.totals(rows);
  assert.equal(t.sent, 50);
  assert.equal(t.clicks, null, 'aucune ligne ne connaît les clics : null');
  assert.equal(LP.rate(4, 50), 8);
  assert.equal(LP.rate(2, 0), null, 'pas de taux sur une base nulle');
  assert.equal(LP.rate(null, 10), null);

  const days = LP.byDayNetwork(rows);
  assert.equal(days.length, 2);
  assert.equal(days[0].date, '2026-01-07', 'le plus récent d’abord');
  assert.equal(days[1].sent, 50, 'les textes du même jour sont additionnés');
  assert.deepEqual(days[1].texts.sort(), ['A', 'D1']);

  const texts = LP.byText(rows);
  assert.equal(texts.length, 2, '« tous » n’est pas un texte testé');
  assert.equal(texts[0].text, 'D1');

  const months = LP.byMonthNetwork([...rows, { date: '2025-12-30', network: 'instagram', text: 'D1', sent: 5, replies: null, positives: null, links: null, clicks: null, paid: null }]);
  assert.equal(months.length, 3);
  assert.equal(months[0].month, '2026-01');
  assert.equal(months.find((m) => m.month === '2026-01' && m.network === 'instagram').sent, 50);
  assert.equal(months.find((m) => m.month === '2026-01' && m.network === 'instagram').days, 1);
  assert.equal(months[2].positives, null, 'mois sans réponse mesurée : null');
  assert.equal(LP.positiveRate(months[2]), null);
  const partial = LP.totals([{ sent: 100, positives: null }, { sent: 50, positives: 5 }]);
  assert.equal(LP.positiveRate(partial), 10, 'le taux ne compte que les jours où les positives sont connues');

  const week = LP.byNetworkForPeriod(rows, globalThis.LAPeriodes.periodKey('2026-01-06', 'semaine'), 'semaine');
  assert.equal(week.instagram.sent, 50);
  assert.equal(week.facebook.positives, 2);
});
