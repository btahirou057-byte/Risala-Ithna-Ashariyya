(function () {
  const { VOIX, analyser, morceaux } = window.Histoire;
  const tts = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech;
  const $ = (id) => document.getElementById(id);

  let etat = 'arret';   // 'arret' | 'lecture' | 'pause'
  let lignes = [];
  let ligne = 0;
  let morceau = 0;
  let tour = 0;         // change à chaque pause ou arrêt : les anciennes lectures sont ignorées

  $('histoire').value = lire('histoire') || '';
  $('vitesse').value = lire('vitesse') || '1';
  afficherVitesse();

  function lire(cle) { try { return localStorage.getItem(cle); } catch (e) { return null; } }
  function garder(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch (e) { /* stockage indisponible */ } }

  function afficherVitesse() {
    $('valeur').textContent = '×' + Number($('vitesse').value).toFixed(1).replace('.', ',');
  }

  function dire(message) {
    $('message').textContent = message || '';
    $('message').hidden = !message;
  }

  function parler(texte, voix) {
    const rate = voix.vitesse * Number($('vitesse').value);
    if (tts) return tts.speak({ text: texte, lang: 'fr-FR', rate, pitch: voix.hauteur, volume: 1.0 });
    // Hors Android (essai dans un navigateur)
    return new Promise((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(texte);
      u.lang = 'fr-FR'; u.rate = rate; u.pitch = voix.hauteur;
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

  function surligner() {
    document.querySelectorAll('.ligne').forEach((el, i) => {
      el.classList.toggle('active', i === ligne);
      if (i === ligne) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  function boutons() {
    $('lire').disabled = etat === 'lecture';
    $('lire').querySelector('span').textContent = etat === 'pause' ? 'Reprendre' : 'Lire';
    $('pause').disabled = etat !== 'lecture';
    $('arreter').disabled = etat === 'arret';
  }

  function montrerLecture(oui) {
    $('saisie').hidden = oui;
    $('lecture').hidden = !oui;
    $('modifier').hidden = !oui;
  }

  function preparer() {
    lignes = analyser($('histoire').value);
    $('lecture').textContent = '';
    lignes.forEach((l, i) => {
      const div = document.createElement('div');
      div.className = 'ligne';
      const nom = document.createElement('b');
      nom.textContent = l.nom;
      div.append(nom, l.texte);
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
      const parties = morceaux(lignes[ligne].texte);
      while (morceau < parties.length) {
        try {
          await parler(parties[morceau], VOIX[lignes[ligne].nom]);
        } catch (e) {
          if (monTour !== tour) return;
          etat = 'pause';
          boutons();
          dire('La lecture a échoué. Vérifiez qu’une voix française est installée : Réglages Android, puis « Synthèse vocale ».');
          return;
        }
        if (monTour !== tour) return;
        morceau++;
      }
      morceau = 0;
      ligne++;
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
    if (!lignes.length) return dire('Collez d’abord une histoire.');
    montrerLecture(true);
    commencer(0);
  };

  // Android ne sait pas suspendre une voix : la reprise relit la ligne en cours depuis son début.
  $('pause').onclick = () => {
    taire();
    etat = 'pause';
    boutons();
  };

  $('arreter').onclick = arreter;
  $('exemple').onclick = () => {
    const zone = $('histoire');
    // Ne jamais effacer une histoire sans demander.
    if (zone.value.trim() && !confirm('Remplacer votre histoire par l’exemple ?')) return;
    zone.value = zone.placeholder;
    zone.oninput();
  };
  $('modifier').onclick = () => { arreter(); dire(''); montrerLecture(false); };
  $('histoire').oninput = () => { garder('histoire', $('histoire').value); dire(''); };
  $('vitesse').oninput = () => { afficherVitesse(); garder('vitesse', $('vitesse').value); };
})();
