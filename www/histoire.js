// Découpage de l'histoire : fonctions sans accès à l'écran, testées par test/histoire.test.js.
(function (racine) {
  // Réglages quand une vraie voix d'homme ou de femme existe ; « secours » sert quand on ne connaît pas les voix.
  const VOIX = {
    Narrateur: { genre: 'homme', hauteur: 1.0, vitesse: 1.0, secours: { hauteur: 1.0, vitesse: 1.0 } },
    Vieux:     { genre: 'homme', hauteur: 0.75, vitesse: 0.85, secours: { hauteur: 0.5, vitesse: 0.75 } },
    Homme:     { genre: 'homme', hauteur: 1.15, vitesse: 1.05, secours: { hauteur: 0.8, vitesse: 1.0 } },
    Femme:     { genre: 'femme', hauteur: 1.05, vitesse: 1.0, secours: { hauteur: 1.4, vitesse: 1.05 } },
    Enfant:    { genre: 'femme', hauteur: 1.6, vitesse: 1.1, secours: { hauteur: 2.0, vitesse: 1.2 } },
  };

  // Noms acceptés au début d'une ligne, dans les trois langues.
  const MOTS = {
    Narrateur: 'narrateur, narratrice, narrator, voix off, présentateur, الراوي, راوي',
    Vieux: 'vieux, le vieux, vieil homme, vieillard, grand-père, grand père, papi, old man, grandfather, الشيخ, شيخ, العجوز, الجد, جد',
    Homme: 'homme, un homme, jeune homme, père, papa, oncle, mari, frère, monsieur, chef, man, father, الرجل, رجل, الأب, أب',
    Femme: 'femme, une femme, jeune femme, vieille femme, mère, maman, tante, épouse, sœur, soeur, madame, grand-mère, grand mère, mamie, woman, mother, grandmother, المرأة, امرأة, الأم, أم, الجدة',
    Enfant: 'enfant, un enfant, garçon, petit garçon, fille, petite fille, fils, bébé, child, boy, girl, son, daughter, الطفل, طفل, الطفلة, الولد, البنت',
  };
  // Prénoms courants : le prénom reste affiché et le personnage reçoit une voix d'homme ou de femme.
  const PRENOMS = {
    Homme: 'ibrahim, ibrahima, moussa, mamadou, amadou, mohamed, mohammed, muhammad, alpha, abdoulaye, ousmane, oumar, boubacar, souleymane, thierno, sékou, alhassane, saliou, tahirou, lamine, cheikh, ali, omar, hassan, ahmed, joseph, jean, paul, pierre, إبراهيم, موسى, محمد, أحمد, علي, عمر',
    Femme: 'mariam, mariama, aïcha, aicha, fatou, fatoumata, aminata, aïssatou, aissatou, kadiatou, hawa, binta, oumou, djénabou, ramatoulaye, haoulatou, khadija, safiatou, marie, awa, مريم, عائشة, فاطمة, خديجة',
  };
  const versTable = (listes) => {
    const table = Object.create(null);
    for (const role of Object.keys(listes)) for (const mot of listes[role].split(',')) table[mot.trim()] = role;
    return table;
  };
  const NOMS = versTable(MOTS);
  const PERSONNES = versTable(PRENOMS);

  // Voix Google d'Android : le code de trois lettres dit si c'est un homme ou une femme.
  // Source : https://github.com/readium/speech
  const HOMMES = ['frb', 'frd', 'cab', 'cad', 'ard', 'are', 'iol', 'iom', 'tpd', 'gbb', 'gbd', 'rjs', 'aub', 'aud', 'end', 'ene'];
  const FEMMES = ['fra', 'frc', 'vlf', 'caa', 'cac', 'arc', 'arz', 'iob', 'iog', 'sfg', 'tpc', 'tpf', 'gba', 'gbc', 'gbg', 'aua', 'auc', 'ena', 'enc'];
  const codeVoix = (v) => ((/-x-([a-z]{3})(?:-|$)/i.exec(v.voiceURI) || [])[1] || '').toLowerCase();
  function genreVoix(v) {
    const code = codeVoix(v);
    return HOMMES.includes(code) ? 'homme' : FEMMES.includes(code) ? 'femme' : '';
  }

  // Choisit la voix d'un personnage. « rang » : 0 pour le premier homme de l'histoire, 1 pour le deuxième...
  function choisirVoix(voix, role, langue, rang = 0) {
    const region = langue.toLowerCase();
    const triees = voix
      .filter((v) => v.lang.toLowerCase().startsWith(region.slice(0, 2)))
      .sort((a, b) => Number(b.localService) - Number(a.localService)
        || Number(b.lang.toLowerCase() === region) - Number(a.lang.toLowerCase() === region));
    const vues = new Set();
    const possibles = triees.filter((v) => {
      if (genreVoix(v) !== VOIX[role].genre || vues.has(codeVoix(v))) return false;
      vues.add(codeVoix(v));   // la même voix existe avec et sans internet
      return true;
    });
    const memeGenre = Object.keys(VOIX).filter((r) => VOIX[r].genre === VOIX[role].genre);
    if (possibles.length) return { voix: possibles[(memeGenre.indexOf(role) + rang) % possibles.length], sure: true };
    if (triees.length) return { voix: triees[(Object.keys(VOIX).indexOf(role) + rang) % triees.length], sure: false };
    return { voix: undefined, sure: false };
  }

  // « Vieux : texte », « **Vieux :** texte », « Vieux - texte », « الشيخ: نص »
  const PREFIXE = /^[*_\s]*((?:[^:：*_–—-]|(?<=\S)-(?=\S)){2,30}?)[*_\s]*(?::|：|[-–—](?=\s))[*_]*\s*/;
  // Signes arabes à ignorer dans le nom : voyelles (tashkil), allongement, marques de sens.
  const SIGNES = /[\u064B-\u065F\u0670\u0640\u200E\u200F]/g;

  // Film : « (Il entre) », « [Musique] » et « Scène 2 : le marché » sont montrés, pas lus.
  const INDICATION = /^(?:\([^)]*\)|\[[^\]]*\]|(?:scène|scene|acte|act|المشهد|مشهد)(?=[\s:\d]|$).*)$/i;

  // mode : 'histoire' | 'film' | 'pub'
  function analyser(texte, mode = 'histoire') {
    const lignes = [];
    for (const brute of texte.split(/\r?\n/)) {
      let reste = brute.trim();
      if (!reste) continue;
      if (mode === 'film' && INDICATION.test(reste)) {
        lignes.push({ nom: 'Narrateur', texte: reste.replace(/^[([]|[)\]]$/g, '').trim(), muet: true });
        continue;
      }
      let nom = 'Narrateur';
      const trouve = reste.match(PREFIXE);
      const ecrit = trouve ? trouve[1].replace(SIGNES, '').replace(/\s+/g, ' ').trim() : '';
      const cle = ecrit.toLowerCase();
      const role = NOMS[cle] || PERSONNES[cle];
      if (role) {
        nom = role;
        reste = reste.slice(trouve[0].length).trim();
      }
      if (mode === 'film') reste = reste.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!reste) continue;
      // Publicité : une seule voix, et une phrase par écran.
      if (mode === 'pub') {
        for (const phrase of reste.split(/(?<=[.!?…؟])\s+(?=[^\s.!?…؟])/)) lignes.push({ nom: 'Narrateur', texte: phrase });
        continue;
      }
      const l = { nom, texte: reste };
      if (PERSONNES[cle]) l.affiche = ecrit;
      lignes.push(l);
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

  const api = { VOIX, analyser, morceaux, genreVoix, choisirVoix };
  if (typeof module !== 'undefined') module.exports = api;
  else racine.Histoire = api;
})(this);
