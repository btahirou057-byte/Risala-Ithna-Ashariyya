// Découpage de l'histoire : fonctions sans accès à l'écran, testées par test/histoire.test.js.
(function (racine) {
  const VOIX = {
    Narrateur: { hauteur: 1.0, vitesse: 1.0 },
    Vieux:     { hauteur: 0.5, vitesse: 0.75 },
    Femme:     { hauteur: 1.4, vitesse: 1.05 },
    Enfant:    { hauteur: 2.0, vitesse: 1.2 },
  };

  // Noms acceptés au début d'une ligne, dans les trois langues.
  const NOMS = {
    narrateur: 'Narrateur', narrator: 'Narrateur', 'الراوي': 'Narrateur', 'راوي': 'Narrateur',
    vieux: 'Vieux', 'old man': 'Vieux', 'الشيخ': 'Vieux', 'شيخ': 'Vieux', 'العجوز': 'Vieux',
    femme: 'Femme', woman: 'Femme', 'المرأة': 'Femme', 'امرأة': 'Femme',
    enfant: 'Enfant', child: 'Enfant', 'الطفل': 'Enfant', 'طفل': 'Enfant',
  };

  // « Vieux : texte », « **Vieux :** texte », « Vieux - texte », « الشيخ: نص »
  const PREFIXE = /^[*_\s]*([^:：*_–—-]{2,30}?)[*_\s]*(?::|：|[-–—](?=\s))[*_]*\s*/;
  // Signes arabes à ignorer dans le nom : voyelles (tashkil), allongement, marques de sens.
  const SIGNES = /[\u064B-\u065F\u0670\u0640\u200E\u200F]/g;

  function analyser(texte) {
    const lignes = [];
    for (const brute of texte.split(/\r?\n/)) {
      let reste = brute.trim();
      if (!reste) continue;
      let nom = 'Narrateur';
      const trouve = reste.match(PREFIXE);
      const role = trouve && NOMS[trouve[1].replace(SIGNES, '').replace(/\s+/g, ' ').trim().toLowerCase()];
      if (role) {
        nom = role;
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
      let coupe = Math.max(...['. ', '! ', '? ', '… ', '؟ '].map((s) => debut.lastIndexOf(s))) + 1;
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
