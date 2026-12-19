import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { createAgentTools } from '../server/agent-tools.js';
import '../public/revenus-calc.js';

const LRV = globalThis.LARevenusVideo;
const PROJET = 'impacteur-communaute';

function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), 'loop-agent-rev-'));
  const db = openDb(dataDir);
  const tools = Object.fromEntries(createAgentTools({ db, dataDir }).map((t) => [t.name, t]));
  const project = () => JSON.parse(db.getDoc('project:' + PROJET)?.value || '{}');
  return { tools, project, done: () => (db.close(), rmSync(dataDir, { recursive: true, force: true })) };
}

test('revenus vidéo : semaine ramenée au lundi', () => {
  assert.equal(LRV.weekStart('2026-03-04'), '2026-03-02'); // mercredi → lundi
  assert.equal(LRV.weekStart('2026-03-08'), '2026-03-02'); // dimanche → lundi
  assert.equal(LRV.weekStart('2026-03-02'), '2026-03-02');
  assert.equal(LRV.weekEnd('2026-03-02'), '2026-03-08');
});

test('revenus vidéo : total complet, total lu, total partiel, inconnu', () => {
  assert.deepEqual(LRV.total({ tiktok: 1.1, facebook: 2.2, youtube: 0.3, total: null }), { value: 3.6, partial: false });
  assert.deepEqual(LRV.total({ tiktok: null, facebook: null, youtube: null, total: 5 }), { value: 5, partial: false });
  assert.deepEqual(LRV.total({ tiktok: 1, facebook: 2, youtube: null, total: null }), { value: 3, partial: true });
  assert.deepEqual(LRV.total({ tiktok: null, facebook: null, youtube: null, total: null }), { value: null, partial: false });
  assert.deepEqual(LRV.cumul([{ tiktok: 1, facebook: 1, youtube: 1 }, { total: 2 }, { tiktok: 1 }]), { value: 6, partial: 1 });
});

// Chiffres fictifs (le dépôt est public).
test('revenus vidéo : une ligne par semaine, mise à jour sans doublon, vue lire_projet', async () => {
  const s = setup();
  try {
    const msg = await s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: '2026-03-04', tiktok_eur: 10, facebook_eur: 5.555, d_ou: 'bilan fictif' });
    assert.match(msg, /semaine du 2026-03-02/);
    assert.match(msg, /partiel/);
    await s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: '2026-03-08', youtube_eur: 1, shorts: 4, videos_longues: 1, d_ou: 'bilan fictif' });
    let list = s.project().revenusVideo;
    assert.equal(list.length, 1, 'même semaine : mise à jour, pas de doublon');
    assert.equal(list[0].tiktok, 10, 'valeur non redonnée gardée');
    assert.equal(list[0].facebook, 5.56);
    assert.equal(list[0].shorts, 4);
    await s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: '2026-02-23', total_eur: 7, d_ou: 'bilan fictif' });
    const p = await s.tools.lire_projet.handler({ projet: PROJET });
    const w = p.revenus_video.semaines;
    assert.equal(w.length, 2);
    assert.equal(w[0].semaine_du, '2026-03-02');
    assert.equal(w[0].total_eur, 16.56);
    assert.equal(w[1].tiktok_eur, 'indisponible', 'donnée absente = indisponible, jamais 0');
    assert.equal(w[1].total_eur, 7);
  } finally {
    s.done();
  }
});

test('revenus vidéo : entrées invalides refusées', async () => {
  const s = setup();
  try {
    await assert.rejects(s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: 'lundi', tiktok_eur: 1, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: '2026-03-02', tiktok_eur: -1, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: '2026-03-02', shorts: 1.5, d_ou: 'x' }));
    await assert.rejects(s.tools.enregistrer_revenus_video.handler({ projet: PROJET, semaine: '2026-03-02', d_ou: 'x' }));
  } finally {
    s.done();
  }
});
