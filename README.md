# Lecteur d'histoires

Application Android (français, arabe, anglais) qui lit une histoire à voix haute avec la synthèse vocale d'Android.

## Utilisation

Collez une histoire, une réplique par ligne :

    Narrateur : Il était une fois un vieux pêcheur.
    Vieux : La mer est calme ce matin.
    Femme : Sois prudent !
    Enfant : Je peux venir ?

Touchez **Lire**. Toucher une ligne fait lire à partir de cette ligne. Après **Pause**, la ligne en cours est relue depuis son début.

## Construire l'APK

GitHub Actions construit l'APK à chaque envoi et le publie dans la version `histoires-latest` de la page Releases.

Tests : `node --test`
