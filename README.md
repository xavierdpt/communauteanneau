# Communauté de l'Anneau : arbitre de jeu de plis

Outil d'aide pour un jeu de plis coopératif à 2 joueurs, en 18 chapitres. Il applique les cartes
jouées, vérifie que les règles sont respectées, résout les plis et garde un journal de toutes les
actions.

## État d'avancement

Pour le moment, seul le **chapitre 1** est fait : ses personnages (Frodon, Bilbon, Gandalf,
Pippin), leurs objectifs et ses pions. Les chapitres 2 à 18 restent à compléter.

## Utilisation

Aucune installation : ouvrir `index.html` dans un navigateur.

- L'interface est en français ou en anglais, selon la langue du navigateur. Le sélecteur FR / EN
  de la barre du haut permet de changer à tout moment (le choix est gardé). Les règles du jeu
  sont en français : c'est le français qui fait foi.
- Le bouton « Règles » de la barre du haut affiche les règles du jeu, en français ou en anglais.

- Au chargement, une manche du chapitre 1 est distribuée au hasard.
- Les deux joueurs jouent sur le même écran, avec le joueur fictif (la pyramide) contrôlé par
  l'un d'eux. Chaque main est cachée : on clique sur « Voir la main » à son tour.
- Le bandeau en haut de la table dit ce qu'il faut faire : choisir un personnage, échanger une
  carte, jouer.
- On clique sur une carte pour la donner ou la jouer. Une action refusée affiche son motif ; tout
  est inscrit dans le journal.
- À la fin de la manche, « Nouvelle manche » permet de choisir le chapitre et de distribuer au
  hasard, ou de saisir une vraie donne.

## Fichiers

- `index.html` : la page.
- `script.js` : l'état de la partie, les règles et l'affichage.
- `style.css` : le thème et la mise en page.
- `i18n.js` : les textes de l'interface, en français et en anglais.
- `CLAUDE.md` : les règles du jeu appliquées et les conventions du code.
