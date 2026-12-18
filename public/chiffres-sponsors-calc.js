// Onglet Chiffres prospection (Impacteur Sponsors, demande de Walid du 18/12/2026) : calculs et
// libellés partagés par le site et le serveur, comme prospection-calc.js.
// Les chiffres sont calculés par le serveur Impacteur Sponsors (src/chiffres.js de son dépôt) et
// arrivent chaque heure avec le relevé du serveur (etat.chiffres). Seuls des nombres et des codes
// entrent : aucun nom d'entreprise, aucune adresse, aucun texte de mail.
(function (root) {
  'use strict';

  const JOUR = /^\d{4}-\d{2}-\d{2}$/;
  const CODE = /^[a-z0-9_]{1,40}$/;
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const num = (v) => (isNum(v) ? Math.round(v) : null);

  const TOTAUX = [
    'fiches', 'pretes', 'email_a_trouver', 'ecartees', 'contactees', 'premiers_mails', 'relancees', 'relances_envoyees',
    'rejets', 'stop', 'reponses', 'positives', 'neutres', 'negatives', 'a_classer', 'rdv', 'signes',
    'sans_reponse', 'sans_reponse_en_cours', 'sans_reponse_finie', 'seulement_reponse_auto',
  ];
  const MOMENTS = [
    { key: 'premier_mail', label: 'Au premier mail' },
    { key: 'relance_1', label: 'Après la relance 1' },
    { key: 'relance_2', label: 'Après la relance 2' },
    { key: 'relance_3', label: 'Après la relance 3' },
    { key: 'relance_4_plus', label: 'Après 4 relances ou plus' },
  ];
  const GROUPE = ['contactees', 'reponses', 'positives', 'neutres', 'negatives', 'a_classer', 'stop', 'rejets', 'sans_reponse', 'rdv'];
  const SEMAINE = ['premiers_mails', 'relances', 'reponses', 'positives', 'negatives', 'stop'];
  const PAR = [
    { key: 'par_style', titre: 'Par type de mail', colonne: 'Mail' },
    { key: 'par_famille', titre: 'Par type d’entreprise', colonne: 'Secteur' },
    { key: 'par_taille', titre: 'Par taille d’entreprise', colonne: 'Taille' },
    { key: 'par_variante', titre: 'Avec ou sans prix dans le mail', colonne: 'Variante' },
  ];

  // Libellés lisibles des codes envoyés par le serveur. Un code inconnu s'affiche tel quel, lisible.
  const LABELS = {
    s1_presentation: 'S1 · Présentation',
    s2_court: 'S2 · Court (« une question rapide »)',
    s3_preuve: 'S3 · Preuve (80 000 vues)',
    s4_idee: 'S4 · Idée de campagne',
    s5_bon_contact: 'S5 · Bon contact (« qui s’occupe des partenariats ? »)',
    s6_idee_contact: 'S6 · Idée + bon contact',
    s7_idee_courte: 'S7 · Idée courte',
    mai2026: 'Campagne de mai 2026',
    entrant: 'Mail entrant',
    a_prix: 'Avec le prix (A)',
    b_sans_prix: 'Sans le prix (B)',
    m_mai2026: 'Campagne de mai 2026',
    grande: 'Grande',
    moyenne: 'Moyenne',
    petite: 'Petite',
    createurs_auteurs: 'Créateurs et auteurs',
    ecoles_formation: 'Écoles et formation',
    edition_livres: 'Édition et livres',
    transfert_paiement: 'Transfert d’argent et paiement',
    banques_assurances: 'Banques et assurances',
    telecoms_telephones: 'Télécoms et téléphones',
    aerien_voyage: 'Aérien et voyage',
    tech_vpn: 'Tech et VPN',
    beaute_mode: 'Beauté et mode',
    medias_musique: 'Médias et musique',
    logistique_transport: 'Logistique et transport',
    energie_industrie: 'Énergie et industrie',
    commerce_conso: 'Commerce et consommation',
    autre: 'Autre',
    inconnu: 'Non renseigné',
  };
  function label(code) {
    if (LABELS[code]) return LABELS[code];
    const s = String(code).replace(/_/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function pick(obj, keys) {
    const out = {};
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
    for (const k of keys) {
      const v = num(obj[k]);
      if (v !== null) out[k] = v;
    }
    return out;
  }
  function groupes(obj) {
    const out = {};
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
    for (const [k, v] of Object.entries(obj).slice(0, 60)) if (CODE.test(k)) out[k] = pick(v, GROUPE);
    return out;
  }

  // Ne garde que les clés et les nombres attendus. Renvoie null si rien d'utilisable.
  function nettoyer(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
    const totaux = pick(c.totaux, TOTAUX);
    if (!Object.keys(totaux).length) return null;
    const out = { totaux, moment_reponse: pick(c.moment_reponse, MOMENTS.map((m) => m.key)) };
    for (const p of PAR) out[p.key] = groupes(c[p.key]);
    out.semaines = {};
    if (c.semaines && typeof c.semaines === 'object' && !Array.isArray(c.semaines)) {
      for (const [d, s] of Object.entries(c.semaines).sort().slice(-26)) if (JOUR.test(d)) out.semaines[d] = pick(s, SEMAINE);
    }
    return out;
  }

  // Taux en % (une décimale) ; null si la base est absente ou nulle.
  function taux(part, base) {
    if (!isNum(part) || !isNum(base) || base <= 0) return null;
    return Math.round((part / base) * 1000) / 10;
  }

  // Lignes d'un découpage, triées par nombre d'entreprises contactées, avec les taux.
  function lignes(groupe) {
    return Object.entries(groupe || {})
      .map(([code, g]) => ({
        code,
        label: label(code),
        ...g,
        taux_reponse: taux(g.reponses, g.contactees),
        taux_positives: taux(g.positives, g.contactees),
      }))
      .sort((a, b) => (b.contactees || 0) - (a.contactees || 0) || a.label.localeCompare(b.label));
  }

  root.LAChiffresSponsors = { TOTAUX, MOMENTS, GROUPE, SEMAINE, PAR, LABELS, label, nettoyer, taux, lignes };
})(typeof window !== 'undefined' ? window : globalThis);
