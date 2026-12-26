(function () {
  const { VOIX, analyser, morceaux, genreVoix, choisirVoix } = window.Histoire;
  const tts = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech;
  const $ = (id) => document.getElementById(id);

  let T = window.Langues[lire('langue')] || window.Langues.fr;
  let mode = ['film', 'pub'].includes(lire('mode')) ? lire('mode') : 'histoire';
  let etat = 'arret';   // 'arret' | 'lecture' | 'pause'
  let lignes = [];
  let ligne = 0;
  let morceau = 0;
  let tour = 0;         // change à chaque pause ou arrêt : les anciennes lectures sont ignorées
  let voixTel = [];     // voix installées sur le téléphone ; « indice » est ce qu'attend le module

  $('histoire').value = lire(cleTexte()) || '';
  $('vitesse').value = lire('vitesse') || '1';
  appliquerLangue();
  afficherVitesse();
  chargerVoix();

  function lire(cle) { try { return localStorage.getItem(cle); } catch (e) { return null; } }
  function garder(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch (e) { /* stockage indisponible */ } }

  // Chaque choix (histoire, film, publicité) garde son propre texte.
  function cleTexte() { return mode === 'histoire' ? 'histoire' : 'texte-' + mode; }
  function mots() { return T.modes[mode]; }

  function afficherVitesse() {
    $('valeur').textContent = '×' + Number($('vitesse').value).toFixed(1).replace('.', ',');
  }

  function appliquerLangue() {
    const code = Object.keys(window.Langues).find((c) => window.Langues[c] === T);
    $('langue').value = code;
    document.documentElement.lang = code;
    document.documentElement.dir = T.sens;
    document.querySelectorAll('[data-texte]').forEach((el) => { el.textContent = T[el.dataset.texte]; });
    document.querySelectorAll('[data-mot]').forEach((el) => { el.textContent = mots()[el.dataset.mot]; });
    document.querySelectorAll('[data-mode]').forEach((el) => {
      el.textContent = T.modes[el.dataset.mode].nom;
      el.setAttribute('aria-pressed', String(el.dataset.mode === mode));
    });
    $('histoire').placeholder = mots().modele;
    sensTexte();
  }

  // Case vide : sens de la langue choisie, sinon l'exemple arabe a ses points du mauvais côté.
  function sensTexte() { $('histoire').dir = $('histoire').value ? 'auto' : T.sens; }

  // La synthèse met parfois quelques secondes à démarrer : on réessaie.
  async function chargerVoix(essai = 0) {
    if (!tts) return;
    try {
      const { voices } = await tts.getSupportedVoices();
      voixTel = voices.map((v, indice) => ({ ...v, indice }));
    } catch (e) { voixTel = []; }
    if (!voixTel.length && essai < 5) setTimeout(() => chargerVoix(essai + 1), 1000);
    afficherVoix();
  }

  const codeLangue = () => T.voix.slice(0, 2);

  // Les voix de la langue choisie, celles qui marchent sans internet d'abord.
  function voixDeLaLangue() {
    return voixTel
      .filter((v) => v.lang.toLowerCase().startsWith(codeLangue()))
      .sort((a, b) => Number(b.localService) - Number(a.localService));
  }

  // La publicité a sa propre voix : la changer ne change pas le narrateur des histoires.
  const cleVoix = (role) => `voix-${codeLangue()}-${mode === 'pub' ? 'pub' : role}`;

  // La voix choisie à la main pour un personnage, sinon une voix d'homme ou de femme selon le personnage.
  function voixDe(role, rang = 0) {
    const choisie = lire(cleVoix(role));
    const manuelle = voixDeLaLangue().find((v) => v.voiceURI === choisie);
    if (manuelle) return { voix: manuelle, sure: genreVoix(manuelle) === VOIX[role].genre };
    return choisirVoix(voixTel, role, T.voix, rang);
  }

  function afficherVoix() {
    const dispo = voixDeLaLangue();
    $('compte').textContent = T.trouvees + dispo.length;
    $('liste').textContent = '';
    for (const role of mode === 'pub' ? ['Narrateur'] : Object.keys(VOIX)) {
      const rang = document.createElement('div');
      rang.className = 'role';
      const nom = document.createElement('label');
      nom.textContent = T.noms[role];
      const choix = document.createElement('select');
      dispo.forEach((v, i) => choix.add(new Option(T.voixNo + (i + 1) + (T[genreVoix(v)] || '') + (v.localService ? '' : T.internet), v.voiceURI)));
      if (dispo.length) choix.value = voixDe(role).voix.voiceURI;
      choix.onchange = () => { garder(cleVoix(role), choix.value); essayer(role); };
      const ecoute = document.createElement('button');
      ecoute.textContent = '▶\uFE0E';
      ecoute.setAttribute('aria-label', T.lire + ' ' + T.noms[role]);
      ecoute.onclick = () => essayer(role);
      rang.append(nom, choix, ecoute);
      $('liste').append(rang);
    }
  }

  // Fait entendre la phrase d'exemple du personnage.
  async function essayer(role) {
    arreter();
    await taire();
    dire('');
    const exemples = analyser(T.modes[mode === 'pub' ? 'pub' : 'histoire'].modele);
    const exemple = exemples.find((l) => l.nom === role) || exemples[0];
    const monTour = tour;
    try { await parler(exemple.texte, role); } catch (e) { if (monTour === tour) dire(T.echec); }
  }

  function dire(message) {
    $('message').textContent = message || '';
    $('message').hidden = !message;
  }

  function parler(texte, role, rang = 0) {
    const choix = tts ? voixDe(role, rang) : { sure: false };
    const voix = choix.sure ? VOIX[role] : VOIX[role].secours;
    const rate = voix.vitesse * Number($('vitesse').value);
    if (tts) {
      const demande = { text: texte, lang: T.voix, rate, pitch: voix.hauteur, volume: 1.0 };
      if (choix.voix) demande.voice = choix.voix.indice;
      return tts.speak(demande);
    }
    // Hors Android (essai dans un navigateur)
    return new Promise((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(texte);
      u.lang = T.voix; u.rate = rate; u.pitch = voix.hauteur;
      u.onend = resolve; u.onerror = reject;
      speechSynthesis.speak(u);
    });
  }

  function taire() {
    tour++;
    if (tts) return tts.stop().catch(() => {});
    if (window.speechSynthesis) speechSynthesis.cancel();
    return Promise.resolve();
  }

  function attendre(ms) { return new Promise((fini) => setTimeout(fini, ms)); }

  // Film et publicité : montre la phrase en grand, plus petite quand elle est longue.
  function montrerScene() {
    const l = lignes[ligne];
    const scene = $('scene');
    scene.className = mode + (l.muet ? ' muet' : '');
    scene.querySelector('b').textContent = mode === 'pub' || l.muet || l.nom === 'Narrateur' ? '' : l.affiche || T.noms[l.nom];
    const phrase = scene.querySelector('p');
    phrase.textContent = l.texte;
    const n = l.texte.length;
    const taille = n < 40 ? 2.3 : n < 90 ? 1.9 : n < 180 ? 1.5 : n < 350 ? 1.15 : 0.9;
    phrase.style.setProperty('--taille', (mode === 'film' ? taille * 0.8 : taille) + 'em');
    void scene.offsetWidth;   // relance l'animation d'entrée
    scene.classList.add('entre');
  }

  function surligner() {
    if (mode !== 'histoire') return montrerScene();
    document.querySelectorAll('.ligne').forEach((el, i) => {
      el.classList.toggle('active', i === ligne);
      if (i === ligne) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  function boutons() {
    $('lire').disabled = etat === 'lecture';
    $('lire').querySelector('span').textContent = etat === 'pause' ? T.reprendre : T.lire;
    $('pause').disabled = etat !== 'lecture';
    $('arreter').disabled = etat === 'arret';
    document.body.classList.toggle('filme', mode !== 'histoire' && etat === 'lecture');
  }

  function montrerLecture(oui) {
    $('saisie').hidden = oui;
    $('lecture').hidden = !oui || mode !== 'histoire';
    $('scene').hidden = !oui || mode === 'histoire';
    $('modifier').hidden = !oui;
  }

  function preparer() {
    lignes = analyser($('histoire').value, mode);
    // Deux personnages du même genre (Ibrahim et Moussa) reçoivent deux voix différentes.
    const connus = {};
    for (const l of lignes) {
      const liste = connus[l.nom] = connus[l.nom] || [];
      const qui = l.affiche || '';
      if (!liste.includes(qui)) liste.push(qui);
      l.rang = liste.indexOf(qui);
    }
    $('lecture').textContent = '';
    lignes.forEach((l, i) => {
      const div = document.createElement('div');
      div.className = 'ligne';
      const nom = document.createElement('b');
      nom.textContent = l.affiche || T.noms[l.nom];
      const phrase = document.createElement('div');
      phrase.dir = 'auto';
      phrase.textContent = l.texte;
      div.append(nom, phrase);
      div.onclick = () => commencer(i);   // toucher une ligne : lire à partir d'ici
      $('lecture').append(div);
    });
    ligne = 0;
    morceau = 0;
  }

  async function commencer(depuis) {
    await taire();
    if (depuis !== undefined) { ligne = depuis; morceau = 0; }
    etat = 'lecture';
    dire('');
    boutons();
    const monTour = tour;
    while (ligne < lignes.length) {
      surligner();
      if (lignes[ligne].muet) {
        await attendre(2500);
        if (monTour !== tour) return;
        ligne++;
        continue;
      }
      const parties = morceaux(lignes[ligne].texte);
      while (morceau < parties.length) {
        try {
          await parler(parties[morceau], lignes[ligne].nom, lignes[ligne].rang);
        } catch (e) {
          if (monTour !== tour) return;
          etat = 'pause';
          boutons();
          dire(T.echec);
          return;
        }
        if (monTour !== tour) return;
        morceau++;
      }
      morceau = 0;
      ligne++;
    }
    if (mode !== 'histoire') {   // garde la dernière image un moment avant de remontrer les boutons
      await attendre(1500);
      if (monTour !== tour) return;
    }
    arreter();
  }

  function arreter() {
    taire();
    etat = 'arret';
    ligne = 0;
    morceau = 0;
    document.querySelectorAll('.ligne.active').forEach((el) => el.classList.remove('active'));
    boutons();
  }

  $('lire').onclick = () => {
    if (etat === 'pause') return commencer();
    preparer();
    if (!lignes.length) return dire(mots().vide);
    montrerLecture(true);
    commencer(0);
  };

  // Android ne sait pas suspendre une voix : la reprise relit la ligne en cours depuis son début.
  $('pause').onclick = () => {
    taire();
    etat = 'pause';
    boutons();
  };

  $('scene').onclick = () => { if (etat === 'lecture') $('pause').onclick(); };
  document.querySelectorAll('[data-mode]').forEach((el) => {
    el.onclick = () => {
      if (el.dataset.mode === mode) return;
      arreter();
      mode = el.dataset.mode;
      garder('mode', mode);
      $('histoire').value = lire(cleTexte()) || '';
      dire('');
      appliquerLangue();
      afficherVoix();
    };
  });

  $('arreter').onclick = arreter;
  $('regler').onclick = () => {
    $('voix').hidden = !$('voix').hidden;
    if (!$('voix').hidden) chargerVoix();
  };
  $('installer').onclick = () => { if (tts) tts.openInstall(); };
  $('langue').onchange = () => {
    arreter();
    T = window.Langues[$('langue').value];
    garder('langue', $('langue').value);
    dire('');
    appliquerLangue();
    afficherVoix();
    boutons();
  };
  $('exemple').onclick = () => {
    const zone = $('histoire');
    // Ne jamais effacer une histoire sans demander.
    if (zone.value.trim() && !confirm(mots().remplacer)) return;
    zone.value = zone.placeholder;
    zone.oninput();
  };
  $('modifier').onclick = () => { arreter(); dire(''); montrerLecture(false); };
  $('histoire').oninput = () => { sensTexte(); garder(cleTexte(), $('histoire').value); dire(''); };
  $('vitesse').oninput = () => { afficherVitesse(); garder('vitesse', $('vitesse').value); };
})();
