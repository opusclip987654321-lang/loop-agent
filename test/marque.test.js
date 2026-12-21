import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { createAgentTools, MARQUE_SECTEURS } from '../server/agent-tools.js';
import { isValidDocKey } from '../server/projects.js';

function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), 'loop-agent-marque-'));
  const db = openDb(dataDir);
  const tools = Object.fromEntries(createAgentTools({ db, dataDir }).map((t) => [t.name, t]));
  return { db, tools, done: () => (db.close(), rmSync(dataDir, { recursive: true, force: true })) };
}

test('marque : les 6 secteurs, dans l’ordre où l’on avance', () => {
  assert.deepEqual(MARQUE_SECTEURS, ['etapes', 'nom', 'depot', 'emballage', 'societe', 'budget']);
  assert.equal(isValidDocKey('marque'), true);
  assert.equal(isValidDocKey('marques'), false);
});

test('marque : l’agent écrit un secteur puis le relit', async () => {
  const s = setup();
  try {
    let r = await s.tools.lire_marque.handler({});
    assert.equal(r.secteurs.length, 6);
    assert.equal(r.secteurs[0].contenu, '');
    const msg = await s.tools.ecrire_marque.handler({ secteur: 'depot', contenu: '### OAPI\n- Dépôt : 360 000 FCFA (1 classe)', d_ou: 'grille OAPI' });
    assert.match(msg, /rempli/);
    const msg2 = await s.tools.ecrire_marque.handler({ secteur: 'depot', contenu: '### OAPI\n- Dépôt : 360 000 FCFA + 75 000 par classe', d_ou: 'devis mandataire' });
    assert.match(msg2, /mis à jour/);
    r = await s.tools.lire_marque.handler({});
    const depot = r.secteurs.find((x) => x.secteur === 'depot');
    assert.match(depot.contenu, /75 000/);
    assert.equal(depot.source, 'devis mandataire');
    assert.equal(JSON.parse(s.db.getDoc('marque').value).sectors.depot.updatedBy, 'agent');
    assert.equal(s.db.getDoc('export-riz'), null);
  } finally {
    s.done();
  }
});

test('marque : secteur inconnu, texte vide ou secret refusés', async () => {
  const s = setup();
  try {
    await assert.rejects(() => s.tools.ecrire_marque.handler({ secteur: 'prix', contenu: 'x', d_ou: 'y' }));
    await assert.rejects(() => s.tools.ecrire_marque.handler({ secteur: 'nom', contenu: ' ', d_ou: 'y' }));
    await assert.rejects(() => s.tools.ecrire_marque.handler({ secteur: 'nom', contenu: 'password: abc', d_ou: 'y' }));
    assert.equal(s.db.getDoc('marque'), null);
  } finally {
    s.done();
  }
});
