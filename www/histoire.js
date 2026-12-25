// Découpage de l'histoire : fonctions sans accès à l'écran, testées par test/histoire.test.js.
(function (racine) {
  const VOIX = {
    Narrateur: { hauteur: 1.0, vitesse: 1.0 },
    Vieux:     { hauteur: 0.6, vitesse: 0.8 },
    Femme:     { hauteur: 1.35, vitesse: 1.0 },
    Enfant:    { hauteur: 1.8, vitesse: 1.15 },
  };

  // « Vieux : texte », « Vieux: texte », « Vieux - texte », « **Vieux :** texte »
  const PREFIXE = /^[*_\s]*(narrateur|vieux|femme|enfant)[*_\s]*(?::|[-–—](?=\s))[*_]*\s*/i;

  function analyser(texte) {
    const lignes = [];
    for (const brute of texte.split(/\r?\n/)) {
      let reste = brute.trim();
      if (!reste) continue;
      let nom = 'Narrateur';
      const trouve = reste.match(PREFIXE);
      if (trouve) {
        nom = trouve[1][0].toUpperCase() + trouve[1].slice(1).toLowerCase();
        reste = reste.slice(trouve[0].length).trim();
      }
      if (reste) lignes.push({ nom, texte: reste });
    }
    return lignes;
  }

  // Android refuse les textes de plus de 4000 caractères : on coupe les très longues lignes.
  function morceaux(texte, max = 3000) {
    const sortie = [];
    let reste = texte;
    while (reste.length > max) {
      const debut = reste.slice(0, max);
      let coupe = Math.max(...['. ', '! ', '? ', '… '].map((s) => debut.lastIndexOf(s))) + 1;
      if (coupe <= 0) coupe = debut.lastIndexOf(' ');
      if (coupe <= 0) coupe = max;
      sortie.push(reste.slice(0, coupe).trim());
      reste = reste.slice(coupe).trim();
    }
    if (reste) sortie.push(reste);
    return sortie;
  }

  const api = { VOIX, analyser, morceaux };
  if (typeof module !== 'undefined') module.exports = api;
  else racine.Histoire = api;
})(this);
