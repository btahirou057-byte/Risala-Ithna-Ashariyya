const test = require('node:test');
const assert = require('node:assert');
const { analyser, morceaux, VOIX, genreVoix, choisirVoix } = require('../www/histoire.js');

test('le nom du personnage n’est pas dans le texte lu', () => {
  const r = analyser('Narrateur : Il était une fois.\r\n\nvieux: Bonjour\nFEMME - Viens !\n**Enfant :** Oui : moi');
  assert.deepStrictEqual(r, [
    { nom: 'Narrateur', texte: 'Il était une fois.' },
    { nom: 'Vieux', texte: 'Bonjour' },
    { nom: 'Femme', texte: 'Viens !' },
    { nom: 'Enfant', texte: 'Oui : moi' },
  ]);
});

test('une ligne sans nom est lue par le narrateur, en entier', () => {
  assert.deepStrictEqual(analyser('Enfant, il aimait la mer.'), [{ nom: 'Narrateur', texte: 'Enfant, il aimait la mer.' }]);
});

test('les cinq voix sont différentes', () => {
  assert.strictEqual(new Set(Object.values(VOIX).map((v) => v.hauteur + '/' + v.vitesse)).size, 5);
});

test('les longues lignes sont coupées sans perdre de texte', () => {
  const long = 'Une phrase. '.repeat(1000).trim();
  const p = morceaux(long);
  assert.ok(p.length > 1 && p.every((m) => m.length <= 3000));
  assert.strictEqual(p.join(' '), long);
});

test('les noms arabes et anglais sont reconnus, même avec le tashkil', () => {
  const r = analyser('الرَّاوِي: كان\nالشيخ: البحر\nالمرأة : كن حذرا\nالطفل: هل\nOld man: Hello\nChild: Hi');
  assert.deepStrictEqual(r.map((l) => l.nom), ['Narrateur', 'Vieux', 'Femme', 'Enfant', 'Vieux', 'Enfant']);
  assert.strictEqual(r[0].texte, 'كان');
});

// Liste dans l'ordre que donne Android : les voix « language » d'abord, sans homme ni femme connu.
const voix = (noms) => noms.map((n, indice) => ({
  voiceURI: n, indice, lang: n.slice(0, 2).toLowerCase() + '-' + n.slice(3, 5).toUpperCase(), localService: !n.endsWith('network'),
}));
const FR = voix(['fr-CA-language', 'fr-FR-language', 'fr-ca-x-caa-local', 'fr-ca-x-cab-local', 'fr-fr-x-fra-local', 'fr-fr-x-fra-network',
  'fr-fr-x-frb-local', 'fr-fr-x-frb-network', 'fr-fr-x-frc-local', 'fr-fr-x-frd-local', 'fr-fr-x-vlf-local']);

test('chaque personnage reçoit une voix du bon genre, de France, et différente', () => {
  const choix = Object.keys(VOIX).map((role) => [role, choisirVoix(FR, role, 'fr-FR')]);
  for (const [role, c] of choix) {
    assert.ok(c.sure);
    assert.strictEqual(genreVoix(c.voix), VOIX[role].genre, role);
  }
  const nom = Object.fromEntries(choix.map(([r, c]) => [r, c.voix.voiceURI]));
  assert.deepStrictEqual(nom, {
    Narrateur: 'fr-fr-x-frb-local', Vieux: 'fr-fr-x-frd-local', Homme: 'fr-ca-x-cab-local',
    Femme: 'fr-fr-x-fra-local', Enfant: 'fr-fr-x-frc-local',
  });
});

test('deux hommes de la même histoire n’ont pas la même voix', () => {
  assert.notStrictEqual(choisirVoix(FR, 'Homme', 'fr-FR', 0).voix, choisirVoix(FR, 'Homme', 'fr-FR', 1).voix);
});

test('voix inconnues ou absentes : pas d’erreur', () => {
  const c = choisirVoix(voix(['fr-FR-language']), 'Vieux', 'fr-FR');
  assert.strictEqual(c.sure, false);
  assert.strictEqual(c.voix.indice, 0);
  assert.strictEqual(choisirVoix([], 'Femme', 'fr-FR').voix, undefined);
});

test('famille et prénoms sont reconnus', () => {
  const r = analyser('Grand-père : Bonjour\nMaman : Viens\nIbrahim : Je travaille\nMariam: Merci\nPère - Oui\nAttention : le vent');
  assert.deepStrictEqual(r.map((l) => [l.nom, l.affiche]), [
    ['Vieux', undefined], ['Femme', undefined], ['Homme', 'Ibrahim'], ['Femme', 'Mariam'], ['Homme', undefined], ['Narrateur', undefined]]);
  assert.strictEqual(r[5].texte, 'Attention : le vent');
});

test('film : les indications sont montrées sans être lues', () => {
  const r = analyser('Scène 1 : le marché\nIbrahim : (triste) Je pars.\n(Il sort)\nMariam : Reste !', 'film');
  assert.deepStrictEqual(r, [
    { nom: 'Narrateur', texte: 'Scène 1 : le marché', muet: true },
    { nom: 'Homme', texte: 'Je pars.', affiche: 'Ibrahim' },
    { nom: 'Narrateur', texte: 'Il sort', muet: true },
    { nom: 'Femme', texte: 'Reste !', affiche: 'Mariam' },
  ]);
});

test('publicité : une seule voix, une phrase par écran, sans les noms', () => {
  const r = analyser('Enfant : C’est gratuit ? Oui !\nTélécharge MonStore 2.0 maintenant...', 'pub');
  assert.deepStrictEqual(r.map((l) => l.texte), ['C’est gratuit ?', 'Oui !', 'Télécharge MonStore 2.0 maintenant...']);
  assert.ok(r.every((l) => l.nom === 'Narrateur' && !l.affiche));
});

test('les trois langues ont les textes des trois choix', () => {
  global.window = {};
  require('../www/langues.js');
  for (const [code, T] of Object.entries(global.window.Langues)) {
    for (const m of ['histoire', 'film', 'pub']) {
      for (const cle of ['nom', 'titre', 'aide', 'modele', 'modifier', 'vide', 'remplacer']) assert.ok(T.modes[m][cle], code + m + cle);
    }
    assert.deepStrictEqual(analyser(T.modes.film.modele, 'film').map((l) => l.muet ? '-' : l.nom), ['-', 'Homme', 'Femme', '-', 'Homme'], code);
  }
});
