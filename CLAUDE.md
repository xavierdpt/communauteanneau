# Communauté de l'Anneau : arbitre de jeu de cartes

Outil d'aide technique pour un jeu de plis coopératif à 2 joueurs, en 18 chapitres. L'outil
applique les cartes jouées, vérifie que les règles sont respectées, résout les plis et garde un
journal de toutes les actions.

## Fichiers
- `index.html` : la page, sans framework ni build. On l'ouvre directement dans un navigateur.
- `script.js` : l'état de la partie, les règles, l'application des actions et le rendu.
- `style.css` : le thème et la mise en page (variables CSS en tête de fichier).
- `i18n.js` : les textes de l'interface en français et en anglais (chargé avant `script.js`).

## Langues
- Le jeu, ses règles et ses termes sont en français : le français est le texte de référence,
  l'anglais une traduction. En cas de doute, c'est le français qui fait foi.
- La langue vient du choix du joueur (sélecteur FR / EN de la barre du haut, gardé dans
  `localStorage`), sinon des langues préférées du navigateur (`navigator.languages`) ; français si
  ni le français ni l'anglais n'y sont.
- Tous les textes affichés sont dans `I18N` (`i18n.js`) : `text` (clé → texte, ou fonction des
  paramètres), et les noms `seats`, `characters`, `suits`, `letters`, `lengths`, `ringSides`.
  Une clé manquante en anglais retombe sur le français. Toute nouvelle clé s'ajoute dans les deux
  langues.
- Les identifiants restent français (`Frodon`, `C3`) ; l'affichage les traduit (`charName`,
  `cardCode`, `suitName`, `seatName`). En anglais, les cartes s'écrivent avec les lettres H, M, F,
  S, R (Hills, Mountains, Forests, Shadows, Rings) ; la saisie accepte les lettres des deux langues.
- Un message est `msg(clé, paramètres)`, un objet JSON simple. Les paramètres sont des données
  brutes (indice de place, clé de personnage, code de carte), jamais du texte déjà traduit. Le
  journal et les règles gardent des messages, traduits par `t()` au rendu : changer de langue
  retraduit tout, y compris le journal.
- Règles : le bouton « Règles » de la barre du haut ouvre une fenêtre (`<dialog>`) avec les règles
  du jeu, dans la langue choisie (`rules` de chaque langue dans `I18N`, avec son propre sélecteur
  FR / EN). La liste des couleurs et les personnages des chapitres viennent de la configuration
  (`renderRules`). Toute règle ajoutée au jeu s'ajoute aussi à ce texte, en français et en anglais,
  et les « Points à confirmer » y suivent ceux de ce fichier.
- Les textes fixes de `index.html` portent `data-i18n` (texte), `data-i18n-placeholder`,
  `data-i18n-aria-label` ou `data-i18n-title`, appliqués par `renderStaticText()`.

## Style visuel
- Une table de jeu : fond sombre, tapis vert au centre, accents or (couleur de l'Anneau). Titres
  en police à empattements (Palatino ou équivalent), texte en police système. Pas de police ni
  d'image externe : tout est en CSS et en SVG dans le code.
- Les cartes ressemblent à de vraies cartes : fond parchemin, rang dans les coins, symbole de
  couleur au centre (`SUIT_ICONS`). Chaque couleur a sa teinte (`.s-C`, `.s-M`…). Le 1 d'Anneau
  brille. Dos de carte vert et or pour les cartes cachées.
- Mise en page : barre du haut (chapitre, carte perdue, pion Anneau, pions Étoile, boutons
  « Règles » et « Nouvelle manche », sélecteur de langue), bandeau de consigne (ce qu'il faut faire maintenant et les boutons de choix), puis la
  pyramide, le pli, et les deux joueurs. À droite : Personnages et Journal.
- Guider sans contraindre : la place dont c'est le tour est encadrée d'or ; les cartes qui seraient
  refusées sont assombries (`legal`, calculé avec les règles) mais restent cliquables. Une action
  refusée affiche son motif dans une notification (toast), et le journal la garde.
- Téléphones (≤ 600 px, fin de `style.css`) : cartes plus petites, barre du haut compacte qui défile
  avec la page (titre et langue, puis les boutons, puis les pastilles), mains ouvertes en rangées
  sans chevauchement pour pouvoir toucher chaque carte. Rien ne doit dépasser le bord de l'écran.
  Les effets de survol sont réservés aux appareils qui en ont (`@media (hover: hover)`).
- Les boutons principaux sont dorés, les autres discrets. Coins arrondis, ombres légères,
  animations courtes (carte posée, consigne qui attend un choix).

## Architecture (`script.js`)
- Configuration :
  - `SUITS` : les couleurs du paquet et le nombre de rangs de chacune.
  - `CHARACTERS` : les personnages, indexés par leur nom français. Leur objectif est le texte
    `obj.<nom>` de `i18n.js`. Chacun a une fonction `value(state, player)` qui renvoie la progression
    (un message), une fonction `check(state, player)` qui dit si l'objectif est atteint
    et, si besoin, `setAside(card)` : les cartes gagnées à mettre de côté face visible.
    Propriétés de mise en place : `ringBearer` (joué par qui reçoit l'Anneau unique, ouvre le premier
    pli), `takesLostCard` (prend la carte perdue), `exchangeWith` (personnages avec qui il peut
    échanger une carte ; s'il y en a plusieurs en jeu, son joueur choisit, avec `choosePartner`).
  - `ONE_RING` : la carte Anneau unique, le 1 d'Anneau (`A1`).
  - `CHAPTERS` : les 18 chapitres, chacun avec sa longueur (`short` ou `long`), ses personnages, ceux qui
    ont une étoile (`required`, à choisir obligatoirement) et ses pions.
  - Une carte s'écrit lettre de couleur + rang, par exemple `C3` ou `A1`.
- `state` : l'état d'une manche (phase, chapitre, personnages, ordre de choix, échanges, mains, pli
  en cours, ouvreur du pli (`leader`), plis terminés, journal). La phase vaut `draft`, puis `setup` (actions de mise en place des
  personnages, file `state.setup`), puis `play`.
  C'est un objet JSON simple et sérialisable.
- `DRAFT_RULES`, `EXCHANGE_RULES` et `PLAY_RULES` : les règles du choix des personnages, des
  échanges et du jeu. Chaque règle est une fonction
  `(state, action) => null | msg(...)`. Elle renvoie un message d'erreur si l'action viole la règle.
- `newRound` : la mise en place. Le joueur qui a l'Anneau unique prend Frodon, puis on prépare le
  choix des personnages. `pick(character)` attribue un personnage au joueur dont c'est le tour.
  `finishDraft` prépare la file des actions de mise en place ; `advanceSetup` exécute celles qui
  ne demandent aucun choix (prendre la carte perdue, échange sans effet) jusqu'au prochain échange.
- `exchange(player, card)` : le joueur actif donne une carte, puis celui qui l'a reçue en rend une
  (`exchangeGiver` dit qui doit donner, `moveCard` déplace la carte). Une fois toutes les actions de
  mise en place faites, Frodon ouvre le premier pli.
- `play(player, card)` : vérifie toutes les règles, puis joue la carte si elle est valide. Quand
  toutes les cartes du pli sont posées, `trickWinner` désigne le gagnant, qui mène le pli suivant.
  Accepté ou refusé, le coup est inscrit dans le journal.
- Zone « Pli » : le pli en cours dans l'ordre de jeu (qui a joué quoi, qui doit encore jouer), la
  couleur demandée, et le pli précédent avec son gagnant, pour voir le pli complet une fois ramassé.
- `render()` : redessine toute la page à partir de `state`. Le DOM n'est jamais la source de vérité.

## Déroulement d'une manche
- Vocabulaire : chaque donne du paquet est une manche, jouée en une série de plis. Lors d'un pli,
  chaque joueur joue une carte de sa main (le joueur fictif, une carte de sa pyramide).
- Mise en place, étape 1 : on prend une carte de chapitre et on place ses personnages face visible
  au centre de la table. Dans l'outil, on choisit le chapitre ; ses personnages sont affichés, et
  ils sont choisis après la donne.
- Mise en place, étape 2 : on mélange le paquet principal et on pioche la première carte, posée
  face visible près de la carte chapitre : c'est la carte perdue. Si c'est le 1 d'Anneau, on pioche
  une autre carte et on remélange le 1 d'Anneau dans le paquet. La carte perdue n'est donc jamais
  l'Anneau unique.
- Mise en place, étape 3 : on distribue le reste du paquet principal selon le nombre de joueurs
  (`HAND_SIZE`). À 2 joueurs : 12 cartes chacun. Les joueurs peuvent regarder leurs cartes mais ne
  doivent pas les montrer aux autres.
- À 2 joueurs, les 12 cartes non distribuées sont jouées par un troisième joueur fictif. Dans le
  code, `SEATS` liste tous ceux qui ont une main et jouent aux plis (les 2 joueurs, puis le joueur
  fictif, d'indice `DUMMY`). Un pli compte donc 3 cartes, joué dans l'ordre des places à partir de
  celui qui ouvre.
- Le joueur fictif est contrôlé par l'un des deux joueurs : celui qui a reçu le 1 d'Anneau
  (`state.controller`). Si c'est la pyramide qui a reçu le 1 d'Anneau (elle joue alors Frodon),
  elle est contrôlée par le joueur à sa droite (la place précédente dans le sens horaire). Il choisit le personnage du joueur fictif et joue une carte de la pyramide
  à chaque pli.
- La main du joueur fictif est posée ouverte en pyramide de 5/4/3 cartes (`state.pyramid`,
  `buildPyramid`) : 5 en bas, 4 au milieu, 3 en haut. Les 4 cartes du milieu et la carte du milieu
  de la rangée du haut sont face cachée. Chaque carte d'une rangée est bloquée par les 2 cartes de
  la rangée du dessous qui la recouvrent ; une carte cachée est révélée quand ces 2 cartes sont
  parties. Le joueur fictif ne peut jouer que des cartes qui ne sont pas recouvertes (`playable`) :
  au début, seulement la rangée du bas. Il suit à la couleur s'il le peut avec ses
  cartes libres.
- La pyramide ne peut échanger que les cartes non recouvertes de la rangée du bas (`exchangeable`).
  La carte donnée quitte sa place, ce qui peut découvrir des cartes.
- Les cartes ajoutées à la pyramide (carte reçue en échange, carte perdue si elle joue Gandalf)
  sont ajoutées sans recouvrir d'autres cartes : elles sont libres (`row: -1`, « Ajoutée »).
- Saisie à la main : la pyramide s'écrit dans l'ordre rangée du bas (5), du milieu (4), du haut (3),
  chaque rangée de gauche à droite.
- Dans l'outil :
  - « Distribuer au hasard et commencer » fait les étapes 2 et 3 et démarre la manche. Les mains
    ne sont pas écrites dans le formulaire.
  - Le formulaire « Nouvelle manche » est une fenêtre (`<dialog>`) ouverte par le bouton de la barre
    du haut, ou par celui du bandeau de fin de manche. Pendant une manche, ce bouton et tout le
    formulaire sont désactivés (chapitre, boutons, champs) ; ils redeviennent interactifs à la fin
    de la manche. Recharger la page lance une nouvelle donne au hasard. Les champs de saisie de la
    donne ne s'affichent et ne sont interactifs qu'après « Saisir une donne à la main ».
  - « Commencer avec ces mains » utilise les mains et la carte perdue saisies (pour suivre une
    vraie donne). Toutes les cartes doivent y être : les 37 cartes sont en jeu.
  - Les mains sont cachées à l'écran (dos de cartes). Chaque joueur clique sur « Voir la main »
    pour afficher la sienne. Une seule main est affichée à la fois, et elle se cache dès que son
    joueur a joué ou donné une carte. Cet affichage (`visible`) ne fait pas partie de l'état de la
    partie.
  - La mise en place est refusée si une carte est inconnue ou en double, si une main n'a pas
    12 cartes, s'il manque une carte, si la carte perdue est le 1 d'Anneau, ou si personne n'a reçu
    l'Anneau unique.
- Mise en place des personnages :
  - Le joueur qui a reçu le 1 d'Anneau prend la carte Frodon et le pion Anneau, qu'il pose côté
    « ouverture impossible » visible (`state.ringToken`). Il garde le 1 d'Anneau dans sa main :
    l'Anneau unique ne peut pas être échangé.
  - Choix des personnages (phase `draft`) : en commençant par le joueur assis à gauche de Frodon,
    chaque joueur choisit une carte personnage. Le joueur de Frodon a déjà son personnage et ne
    choisit pas. Les personnages à étoile (`required`, ★) doivent
    être choisis, mais pas forcément en premier : un choix est refusé s'il ne reste plus assez de
    choix pour les personnages à étoile encore libres. À 2 joueurs, le personnage du joueur fictif
    est choisi en dernier (`draftOrder`). « À gauche » = la place suivante dans le sens horaire.
  - Dans l'outil, on clique sur « Choisir pour … » dans le panneau Personnages : le personnage va au
    joueur dont c'est le tour.
  - Actions de mise en place : en commençant par le joueur assis à gauche de Frodon, chaque joueur
    dont le personnage présente une action de mise en place effectue cette action. Le joueur fictif
    agit à sa place dans cet ordre.
    - Frodon : le joueur qui reçoit l'Anneau unique joue Frodon ; l'Anneau unique ne peut pas être
      échangé ; Frodon ouvre le premier pli. (Déjà fait à la donne.)
    - Gandalf : prend la carte perdue, puis échange avec Frodon.
    - Pippin : échange avec Frodon, Sam ou Merry. S'il y en a plusieurs en jeu, le joueur de Pippin
      choisit avec lequel (boutons dans le bandeau de consigne).
    - Échanger : le joueur actif donne une de ses cartes face cachée au joueur de l'un des
      personnages indiqués. Celui-ci la regarde, l'ajoute à sa main, puis donne à son tour une de
      ses cartes face cachée au joueur actif ; il peut renvoyer la même carte. Frodon ne peut pas
      échanger le 1 d'Anneau. Le journal n'affiche pas les cartes données face cachée (seules celles
      de la pyramide, qui sont ouvertes).
    - Un échange entre deux personnages du même joueur est sans effet.
- On fait les échanges en cliquant sur la carte à donner, d'abord le joueur actif, puis l'autre, puis on joue en cliquant sur les
  cartes. Frodon ouvre le premier pli.
- La manche se termine quand un joueur n'a plus de carte à la fin d'un pli. Avec 13 cartes contre
  12 (Gandalf a pris la carte perdue), la manche dure 12 plis et il reste une carte non jouée.

## Conventions
- Code et identifiants en anglais, sauf les noms de personnages et les codes de carte (français).
  Textes de l'interface et messages d'erreur dans `i18n.js`, en français et en anglais : aucun
  texte affiché écrit en dur dans `script.js` ou `index.html` sans clé `data-i18n`.
- JavaScript natif, sans dépendance.
- Une règle = une fonction, avec un commentaire qui cite la règle du livret qu'elle applique.
- Une action refusée ne modifie jamais l'état.

## Règles du jeu
Règles déjà appliquées :
- Le premier joueur d'un pli pose une carte de sa main au centre : il ouvre le pli, à une couleur
  (Colline, Montagne, Forêt, Ombre ou Anneau) qui devient la couleur d'ouverture. Les autres jouent
  ensuite chacun leur tour.
- La carte jouée doit être dans la main du joueur.
- Les autres joueurs, dans le sens horaire à partir du premier, jouent l'un après l'autre une carte
  de leur main qui, si possible, est de la couleur d'ouverture : c'est suivre à la couleur. Un
  joueur qui ne peut pas suivre joue la carte de son choix. Les places (`SEATS`) sont rangées dans
  le sens horaire : la place suivante est le joueur de gauche, la précédente celui de droite.
- Ouverture à Anneau : on n'a pas le droit d'ouvrir à Anneau tant qu'aucun joueur n'a joué un
  Anneau lors d'un pli parce qu'il ne pouvait pas suivre à la couleur. Au début de la manche, le
  pion Anneau est côté « ouverture impossible ». Une fois qu'un Anneau a été joué, on peut ouvrir
  les plis suivants à Anneau, et le pion est retourné côté « ouverture possible »
  (`state.ringsOpen`). Exception : si le joueur qui ouvre n'a que des cartes Anneau en main, il
  peut ouvrir à Anneau même si personne n'a encore joué d'Anneau (pour la pyramide, on regarde ses
  cartes non recouvertes). Cette ouverture compte comme un Anneau joué : le pion est retourné.
- Le 1 d'Anneau est la carte la plus puissante du jeu. Le joueur qui le joue décide aussitôt s'il
  remporte le pli avec (`state.ringChoice`, puis `chooseRing`) : boutons « Remporter le pli » /
  « Ne pas remporter » dans le bandeau de consigne ; aucune carte ne peut être jouée avant ce choix. S'il
  le remporte, il gagne le pli quelles que soient les cartes jouées avant ou après lui (`claim`).
  Sinon, la carte ne vaut que le 1 de sa couleur et les règles normales de l'Anneau s'appliquent.
  Pour la pyramide, c'est son contrôleur qui décide.
- Le joueur qui a joué la carte la plus haute dans la couleur d'ouverture remporte le pli. Il prend
  toutes les cartes du pli, les retourne face cachée et les pose devant lui en une pile
  (`state.won`). Le gagnant ouvre le pli suivant. À l'écran, la pile n'affiche que son nombre de
  cartes.
- À tout moment, les joueurs peuvent rappeler à chacun leur objectif et son avancement : c'est le
  panneau Personnages. Les joueurs peuvent mettre de côté, face visible, les cartes gagnées qui
  correspondent à l'objectif de leur personnage (`setAside` dans `CHARACTERS`, par exemple les
  cartes Anneau pour Frodon). La place du joueur les montre dans « Mises de côté ».
- Une fois l'objectif d'un personnage atteint, les joueurs posent un pion Étoile sur ce personnage
  (`state.stars`, `updateStars`, vérifié à la fin de chaque pli). Certains objectifs ne peuvent être
  jugés atteints qu'à la fin de la manche (`endOnly` dans `CHARACTERS`, par exemple Pippin) : leur
  pion n'est posé qu'à ce moment-là.

À compléter :
- Paquet : Colline (C), Montagne (M), Forêt (F), Ombre (O) de 1 à 8, Anneau (A) de 1 à 5,
  soit 37 cartes. À confirmer : pas d'atout ; une carte Anneau ne gagne que si l'Anneau est la
  couleur d'ouverture.
- À confirmer, joueur fictif :
  - si les cartes ajoutées à la pyramide peuvent être données à leur tour. Pour l'instant oui : elles
    ne recouvrent rien, on les compte comme la rangée du bas (la pyramide peut donc renvoyer la carte
    qu'elle vient de recevoir) ;
  - s'il compte pour l'objectif de Pippin. Pour l'instant oui : on compare les plis des 3 places.
  - (réglé) le joueur de Frodon ne choisit pas d'autre personnage.
- À confirmer : la fin de manche quand un joueur a une carte de plus que l'autre.
- Chapitre 1 (court) : personnages Frodon, Bilbon, Gandalf, Pippin. Frodon et Bilbon ont une
  étoile, Gandalf et Pippin non. Victoire si tous les
  personnages choisis atteignent leur objectif.
  - Frodon : remporter au moins 4 cartes Anneau.
  - Bilbon : remporter au moins 3 plis.
  - Gandalf : remporter au moins 1 pli.
  - Pippin : être le joueur qui remporte le moins de plis (égalité acceptée).
- Les chapitres 2 à 18 (longueur, personnages, pions), et la condition de victoire d'un chapitre long.
- Les pions des chapitres 2 à 18 (chapitre 1 : 1 pion Anneau, 4 pions Étoile), et leur rôle.
- L'objectif de chacun des 18 chapitres, et sa vérification en fin de manche.
- Les règles propres au jeu à 2 joueurs, s'il y en a.
