import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { createAgentTools, RIZ_SECTEURS } from '../server/agent-tools.js';
import { isValidDocKey } from '../server/projects.js';

function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), 'loop-agent-riz-'));
  const db = openDb(dataDir);
  const tools = Object.fromEntries(createAgentTools({ db, dataDir }).map((t) => [t.name, t]));
  return { db, tools, done: () => (db.close(), rmSync(dataDir, { recursive: true, force: true })) };
}

test('export riz : les 5 secteurs de Walid, dans son ordre', () => {
  assert.deepEqual(RIZ_SECTEURS, ['fournisseurs', 'prix', 'produit', 'transport', 'pays']);
  assert.equal(isValidDocKey('export-riz'), true);
  assert.equal(isValidDocKey('export-ble'), false);
});

test('export riz : l’agent écrit un secteur puis le relit', async () => {
  const s = setup();
  try {
    let r = await s.tools.lire_export_riz.handler({});
    assert.equal(r.secteurs.length, 5);
    assert.equal(r.secteurs[0].contenu, '');
    const msg = await s.tools.ecrire_export_riz.handler({ secteur: 'prix', contenu: '### Vietnam\n- Blanc 5 % : 450 $/t FOB (hypothèse)', d_ou: 'dossier riz du 20/12/2026' });
    assert.match(msg, /rempli/);
    const msg2 = await s.tools.ecrire_export_riz.handler({ secteur: 'prix', contenu: '### Vietnam\n- Blanc 5 % : 455 $/t FOB', d_ou: 'devis' });
    assert.match(msg2, /mis à jour/);
    r = await s.tools.lire_export_riz.handler({});
    const prix = r.secteurs.find((x) => x.secteur === 'prix');
    assert.match(prix.contenu, /455/);
    assert.equal(prix.source, 'devis');
    assert.equal(JSON.parse(s.db.getDoc('export-riz').value).sectors.prix.updatedBy, 'agent');
  } finally {
    s.done();
  }
});

test('export riz : secteur inconnu, texte vide ou secret refusés', async () => {
  const s = setup();
  try {
    await assert.rejects(() => s.tools.ecrire_export_riz.handler({ secteur: 'divers', contenu: 'x', d_ou: 'y' }));
    await assert.rejects(() => s.tools.ecrire_export_riz.handler({ secteur: 'prix', contenu: ' ', d_ou: 'y' }));
    await assert.rejects(() => s.tools.ecrire_export_riz.handler({ secteur: 'prix', contenu: 'password: abc', d_ou: 'y' }));
    assert.equal(s.db.getDoc('export-riz'), null);
  } finally {
    s.done();
  }
});
