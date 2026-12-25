const test = require('node:test');
const assert = require('node:assert');
const { analyser, morceaux, VOIX } = require('../www/histoire.js');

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

test('les quatre voix sont différentes', () => {
  assert.strictEqual(new Set(Object.values(VOIX).map((v) => v.hauteur + '/' + v.vitesse)).size, 4);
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
