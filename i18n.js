'use strict';

// ---------- Languages ----------
// The game's rules and terms are French: French is the reference text, English is a translation.
// The language comes from the player's own choice (saved in localStorage), or else from the
// browser's preferred languages; French when neither French nor English is found.
const LANGS = ['fr', 'en'];
const LANG_KEY = 'communauteanneau.lang';

function detectLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch (e) { /* storage unavailable: use the browser languages */ }
  for (const l of navigator.languages || [navigator.language]) {
    const base = String(l || '').slice(0, 2).toLowerCase();
    if (LANGS.includes(base)) return base;
  }
  return 'fr';
}

let lang = detectLang();

function setLang(l) {
  if (!LANGS.includes(l)) return;
  lang = l;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* not saved, still applied */ }
}

// A message: a key and raw parameters (seat indexes, character keys, card codes…), translated only
// when displayed. The log and the rules keep messages, so switching language translates them too.
// It is a plain JSON object, like the rest of the state.
const msg = (key, params = {}) => ({ key, params });

const dict = () => I18N[lang];
const lookup = (table, k) => (dict()[table] || {})[k] ?? I18N.fr[table][k];

// t(message) or t(key, params): the text in the current language (French if not translated).
function t(key, params = {}) {
  if (key && typeof key === 'object') ({ key, params } = key);
  const m = dict().text[key] ?? I18N.fr.text[key];
  if (m === undefined) return key;
  return typeof m === 'function' ? m(params) : m;
}

// Names, in the current language. Identifiers stay French (Frodon, C3…): the display translates them.
const seatName = p => p === undefined || p === null ? '-' : lookup('seats', p);
const playerName = seatName;
const charName = n => lookup('characters', n) ?? n;
const charList = list => list.map(charName).join(', ');
const suitName = s => lookup('suits', s);
const cardCode = c => c ? (lookup('letters', suitOf(c)) ?? suitOf(c)) + rankOf(c) : '';
const cardList = list => list.map(cardCode).join(', ');
const lengthName = l => lookup('lengths', l) ?? l;
const ringSide = side => lookup('ringSides', side);

// Cards typed in the setup form: the suit letter of either language is accepted.
const LETTER_TO_SUIT = {};
function parseCard(text) {
  if (!Object.keys(LETTER_TO_SUIT).length)
    for (const l of LANGS) for (const [s, letter] of Object.entries(I18N[l].letters)) LETTER_TO_SUIT[letter] = s;
  const c = text.toUpperCase();
  return (LETTER_TO_SUIT[c[0]] ?? c[0]) + c.slice(1);
}

// Plural helper for English counts.
const n_ = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const I18N = {
  // ---------- Français (texte de référence) ----------
  fr: {
    seats: ['Joueur 1', 'Joueur 2', 'Joueur fictif'],
    characters: { Frodon: 'Frodon', Bilbon: 'Bilbon', Gandalf: 'Gandalf', Pippin: 'Pippin', Sam: 'Sam', Merry: 'Merry' },
    suits: { C: 'Colline', M: 'Montagne', F: 'Forêt', O: 'Ombre', A: 'Anneau' },
    letters: { C: 'C', M: 'M', F: 'F', O: 'O', A: 'A' },
    lengths: { short: 'court', long: 'long', '?': '?' },
    ringSides: { closed: 'ouverture impossible', open: 'ouverture possible' },
    // Les règles (fenêtre « Règles »). p.suits : la liste des couleurs ; p.chapters : les chapitres
    // et leurs personnages, construits à partir de la configuration.
    rules: p => `
      <p class="note">Les règles et les termes du jeu sont en français : ce texte fait foi.</p>

      <h3>Le jeu</h3>
      <p>Un jeu de plis coopératif pour 2 joueurs, en 18 chapitres. Chaque chapitre propose des
      personnages, chacun avec un objectif. Les joueurs gagnent ensemble si tous les personnages
      choisis atteignent leur objectif à la fin de la manche.</p>
      <p>Chaque donne du paquet est une <b>manche</b>, jouée en une série de <b>plis</b>. Lors d'un pli,
      chacun joue une carte.</p>

      <h3>Le paquet</h3>
      <p>37 cartes en 5 couleurs :</p>
      ${p.suits}
      <p>Le 1 d'Anneau est l'<b>Anneau unique</b>, la carte la plus puissante du jeu.</p>

      <h3>Mise en place</h3>
      <ul>
        <li>On choisit un chapitre et on pose ses personnages face visible au centre de la table.</li>
        <li>On mélange le paquet et on pioche la première carte, posée face visible : c'est la
        <b>carte perdue</b>. Si c'est le 1 d'Anneau, on pioche une autre carte et on remélange le 1
        d'Anneau dans le paquet.</li>
        <li>On distribue 12 cartes à chaque joueur. Chacun regarde ses cartes sans les montrer.</li>
        <li>Les 12 cartes restantes sont jouées par un troisième joueur, le <b>joueur fictif</b>.</li>
      </ul>

      <h3>Le joueur fictif</h3>
      <ul>
        <li>Sa main est posée ouverte en <b>pyramide</b> : 5 cartes en bas, 4 au milieu, 3 en haut. Les
        4 cartes du milieu et celle du milieu de la rangée du haut sont face cachée.</li>
        <li>Chaque carte est recouverte par les 2 cartes de la rangée du dessous. Une carte cachée est
        retournée quand ces 2 cartes sont parties.</li>
        <li>Il ne joue que des cartes non recouvertes (au début, la rangée du bas), et suit à la couleur
        s'il le peut avec ces cartes.</li>
        <li>Il est contrôlé par le joueur qui a reçu le 1 d'Anneau. Si c'est la pyramide qui l'a reçu,
        elle est contrôlée par le joueur à sa droite. Ce joueur choisit son personnage et joue pour
        lui à chaque pli.</li>
      </ul>

      <h3>Les personnages</h3>
      <ul>
        <li>Le joueur qui a reçu le 1 d'Anneau prend <b>Frodon</b> et le pion Anneau, côté « ouverture
        impossible ». Il garde le 1 d'Anneau, qui ne peut pas être échangé. Frodon ouvre le premier
        pli.</li>
        <li>En commençant par le joueur à gauche de Frodon, chaque joueur choisit un personnage ; celui
        du joueur fictif est choisi en dernier. Les personnages à étoile (★) doivent être
        choisis.</li>
        <li>Puis, dans le même ordre, chaque personnage qui a une action de mise en place l'effectue :
          <ul>
            <li><b>Gandalf</b> prend la carte perdue, puis échange avec Frodon.</li>
            <li><b>Pippin</b> échange avec Frodon, Sam ou Merry (au choix s'il y en a plusieurs).</li>
          </ul>
        </li>
        <li><b>Échanger</b> : le joueur actif donne une carte face cachée à l'autre joueur, qui la
        regarde, l'ajoute à sa main, puis lui rend une carte face cachée (ce peut être la même). La
        pyramide ne donne que des cartes libres de sa rangée du bas ; les cartes qu'elle reçoit sont
        posées à côté, libres. Un échange entre deux personnages du même joueur est sans effet.</li>
      </ul>

      <h3>Un pli</h3>
      <ul>
        <li>Le premier joueur pose une carte : il <b>ouvre</b> le pli, et sa couleur devient la couleur
        d'ouverture.</li>
        <li>Les autres jouent chacun leur tour dans le sens horaire. Chacun doit <b>suivre à la
        couleur</b> s'il le peut ; sinon, il joue la carte de son choix.</li>
        <li>La carte la plus haute de la couleur d'ouverture remporte le pli. Le gagnant pose les
        cartes face cachée devant lui et ouvre le pli suivant.</li>
        <li>On peut mettre de côté, face visible, les cartes gagnées qui comptent pour l'objectif de son
        personnage (par exemple les cartes Anneau pour Frodon).</li>
      </ul>

      <h3>L'Anneau</h3>
      <ul>
        <li>On ne peut pas ouvrir à Anneau tant que personne n'a joué d'Anneau faute de pouvoir suivre.
        Ensuite, le pion Anneau est retourné côté « ouverture possible ».</li>
        <li>Exception : un joueur qui n'a que des cartes Anneau peut ouvrir à Anneau. Cela compte
        comme un Anneau joué.</li>
        <li>Qui joue le 1 d'Anneau décide aussitôt s'il remporte le pli avec : il le gagne alors quelles
        que soient les autres cartes. Sinon, la carte ne vaut que le 1 d'Anneau.</li>
      </ul>

      <h3>Objectifs et fin de manche</h3>
      <ul>
        <li>Dès qu'un objectif est atteint, on pose un pion Étoile sur le personnage. Certains objectifs
        (Pippin) ne sont jugés qu'à la fin de la manche.</li>
        <li>La manche se termine quand un joueur n'a plus de carte à la fin d'un pli. Si Gandalf a pris
        la carte perdue, elle dure 12 plis et il reste une carte non jouée.</li>
        <li>Victoire si tous les personnages choisis ont atteint leur objectif.</li>
      </ul>

      <h3>Les chapitres</h3>
      ${p.chapters}
      <p class="muted">Les autres chapitres restent à compléter.</p>

      <h3>Points à confirmer</h3>
      <p class="muted">Choix provisoires de l'outil, en attendant le livret :</p>
      <ul class="muted">
        <li>Il n'y a pas d'atout : une carte Anneau ne gagne que si l'Anneau est la couleur
        d'ouverture.</li>
        <li>La pyramide peut redonner une carte qu'elle vient de recevoir.</li>
        <li>Le joueur fictif compte pour l'objectif de Pippin.</li>
      </ul>`,
    text: {
      // Page
      'page.title': "Communauté de l'Anneau : arbitre",
      'page.h1': "Communauté de l'Anneau",
      'page.tagline': 'Arbitre du jeu de plis',
      'page.characters': 'Personnages',
      'page.log': 'Journal',
      'page.newRound': 'Nouvelle manche',
      'page.newRoundLocked': 'Disponible à la fin de la manche (ou rechargez la page pour une nouvelle donne)',
      'page.lang': 'Langue',
      'page.rules': 'Règles',
      'rules.title': 'Règles du jeu',
      'rules.colon': ' : ',
      'form.title': 'Nouvelle manche',
      'form.close': 'Fermer',
      'form.chapter': 'Chapitre',
      'form.random': 'Distribuer au hasard et commencer',
      'form.manual': 'Saisir une donne à la main',
      'form.hand0': 'Main joueur 1',
      'form.hand1': 'Main joueur 2',
      'form.hand0.placeholder': 'C1 C2 M5 …',
      'form.hand1.placeholder': 'F3 O8 A2 …',
      'form.pyramid': 'Pyramide',
      'form.pyramid.hint': 'bas 5, milieu 4, haut 3',
      'form.lost': 'Carte perdue',
      'form.start': 'Commencer avec ces mains',
      'form.chapterOption': p => `Chapitre ${p.number}${p.length ? ` (${lengthName(p.length)})` : ' : à compléter'}`,
      'form.ringBearer': "Joueur qui reçoit l'Anneau unique",
      'form.pickedLater': 'Choisi après la donne',
      'form.objectiveTodo': 'Objectif à compléter',
      'form.charactersTodo': 'Personnages à compléter pour ce chapitre.',
      'form.refused': p => 'Mise en place refusée : ' + p.errors.join(' '),

      // Setup errors
      'setup.unknown': p => `Cartes inconnues : ${cardList(p.cards)}.`,
      'setup.doubles': p => `Cartes en double : ${cardList(p.cards)}.`,
      'setup.handSize': p => `${seatName(p.seat)} doit recevoir ${p.n} cartes (${p.got} saisies).`,
      'setup.missing': p => `Cartes manquantes (elles vont au joueur fictif) : ${cardList(p.cards)}.`,
      'setup.noLost': 'Il faut une carte perdue.',
      'setup.lostIsRing': p => `La carte perdue ne peut pas être le 1 d'Anneau (${cardCode(p.card)}).`,
      'setup.undefined': p => `${charName(p.character)} est obligatoire mais pas encore défini.`,
      'setup.noRing': p => `${charName(p.character)} est obligatoire, mais personne n'a reçu l'Anneau unique (${cardCode(p.card)}).`,

      // Log
      'log.ringDealt': p => `${seatName(p.seat)} a l'Anneau unique (${cardCode(p.card)}) : il prend ${charName(p.character)} et le pion Anneau, côté « ${ringSide(p.side)} »`,
      'log.controller': p => `${playerName(p.player)} contrôle le joueur fictif (pyramide)`,
      'log.takesLost': p => `${seatName(p.seat)} (${charName(p.character)}) prend la carte perdue ${cardCode(p.card)}`,
      'log.sameOwner': p => `Échange ${charName(p.from)} ↔ ${charName(p.to)} sans effet : même joueur`,
      'log.leadsFirst': p => `${seatName(p.seat)}${p.character ? ` (${charName(p.character)})` : ''} ouvre le premier pli`,
      'log.plays': p => `${seatName(p.seat)} joue ${cardCode(p.card)}`,
      'log.opens': p => `${seatName(p.seat)} ouvre le pli à ${suitName(p.suit)} avec ${cardCode(p.card)}`,
      'log.choosesCard': p => `${seatName(p.seat)} choisit ${cardCode(p.card)}`,
      'log.choosesPartner': p => `${p.from ? charName(p.from) : '-'} choisit d'échanger avec ${charName(p.partner)}`,
      'log.picks': p => `${seatName(p.seat)} choisit ${charName(p.character)}`,
      'log.gives': p => `Échange ${charName(p.from)} ↔ ${charName(p.to)} : ${seatName(p.seat)} donne ${p.card ? cardCode(p.card) : 'une carte face cachée'} à ${seatName(p.receiver)}`,
      'log.ringPlayed': p => `${seatName(p.seat)} a joué un Anneau : ouverture à Anneau possible` +
        (p.side ? `, le pion Anneau est retourné côté « ${ringSide(p.side)} »` : ''),
      'log.ringClaim': p => `${seatName(p.seat)} décide de remporter le pli avec le 1 d'Anneau`,
      'log.ringNoClaim': p => `${seatName(p.seat)} décide de ne pas remporter le pli : le 1 d'Anneau ne vaut que 1 d'Anneau`,
      'log.trickWon': p => `${seatName(p.seat)} remporte le pli (${cardList(p.cards)}) et le pose face cachée sur sa pile`,
      'log.star': p => `Objectif de ${charName(p.character)} atteint : ${seatName(p.seat)} pose un pion Étoile sur ${charName(p.character)}`,
      'log.trick': p => `P${p.n}`,
      'log.refused': p => `Refusé : ${p.errors.join(' ')}`,

      // Rule errors
      'err.charactersChosen': 'Les personnages sont déjà choisis.',
      'err.notYourPick': p => `C'est à ${seatName(p.seat)} de choisir un personnage.`,
      'err.notAvailable': p => `${charName(p.character)} n'est pas disponible.`,
      'err.requiredLeft': p => `Il faut encore choisir ${charList(p.characters)} (personnage(s) à étoile).`,
      'err.notYourGive': p => `C'est à ${seatName(p.seat)} de donner une carte.`,
      'err.oneRingExchange': "Frodon ne peut pas échanger le 1 d'Anneau.",
      'err.pyramidExchange': 'La pyramide n\'échange que les cartes non recouvertes de la rangée du bas.',
      'err.notInHand': p => `${cardCode(p.card)} n'est pas dans la main.`,
      'err.ringChoiceFirst': p => `${seatName(p.seat)} doit d'abord décider s'il remporte le pli avec le 1 d'Anneau.`,
      'err.ringLead': "Ouverture à Anneau impossible : personne n'a encore joué d'Anneau faute de pouvoir suivre.",
      'err.roundOver': 'La manche est terminée.',
      'err.notYourTurn': p => `C'est à ${seatName(p.seat)} de jouer.`,
      'err.blocked': p => `${cardCode(p.card)} est bloquée dans la pyramide.`,
      'err.followSuit': p => `Il faut suivre à la couleur (${suitName(p.suit)}).`,
      'err.draftFirst': "Il faut d'abord choisir les personnages.",
      'err.partnerFirst': p => `Il faut d'abord choisir avec qui ${charName(p.character)} échange.`,
      'err.noPartnerChoice': "Il n'y a pas de partenaire d'échange à choisir.",
      'err.badPartner': p => `${charName(p.character)} ne peut pas échanger avec ${charName(p.partner)}.`,

      // Objectives and their progress
      'obj.Frodon': 'Remporter au moins 4 cartes Anneau',
      'obj.Bilbon': 'Remporter au moins 3 plis',
      'obj.Gandalf': 'Remporter au moins 1 pli',
      'obj.Pippin': 'Être le joueur qui remporte le moins de plis (égalité acceptée)',
      'count.ringCards': p => `${p.n} carte(s) Anneau`,
      'count.tricks': p => `${p.n} pli(s)`,
      'count.tricksAll': p => `${p.counts.join(' / ')} pli(s)`,

      // Table
      'phase.draft': 'Choix des personnages',
      'phase.setup': 'Mise en place',
      'phase.over': 'Fin de manche',
      'phase.trick': p => `Pli ${p.n}`,
      'verdict.win': 'Victoire',
      'verdict.lose': 'Défaite',
      'btn.claim': 'Remporter le pli',
      'btn.noClaim': 'Ne pas remporter',
      'status.dummyPicks': p => `${playerName(p.player)} choisit le personnage du joueur fictif`,
      'status.picks': p => `${seatName(p.seat)} choisit un personnage`,
      'status.choosesPartner': p => `${seatName(p.seat)} (${charName(p.character)}) choisit avec qui échanger`,
      'status.exchange': p => `Échange ${charName(p.from)} ↔ ${charName(p.to)} : ${p.back ? 'on rend une carte (ce peut être la même). ' : ''}` +
        (p.giver === DUMMY ? `${playerName(p.controller)} choisit une carte libre de la pyramide` : `${seatName(p.giver)} affiche sa main et choisit une carte`) +
        `, à donner à ${p.receiver === DUMMY ? 'la pyramide' : seatName(p.receiver)} (${charName(p.receiverCharacter)})`,
      'status.over': p => `Manche terminée : ${p.verdict}`,
      'status.ringChoice': p => `${p.seat === DUMMY ? `${playerName(p.controller)} (pour le joueur fictif)` : seatName(p.seat)} a joué l'Anneau unique : remporter le pli avec ?`,
      'status.dummyPlays': p => `${playerName(p.player)} joue une carte de la pyramide`,
      'status.plays': p => `${seatName(p.seat)} joue`,
      'hud.chapter': 'Chapitre',
      'hud.lost': 'Carte perdue',
      'hud.ringToken': 'Pion Anneau',
      'hud.ringTokenTitle': p => `Pion Anneau, chez ${seatName(p.seat)}`,
      'hud.stars': 'Étoiles',
      'hud.starsTitle': p => `${p.n} pion(s) Étoile posé(s) sur ${p.total}`,
      'card.back': 'Carte face cachée',
      'card.title': p => `${p.rank} de ${suitName(p.suit)}`,
      'card.oneRing': " : l'Anneau unique",
      'card.blocked': ' (recouverte)',
      'card.claim': ' (remporte le pli)',
      'trick.led': 'Couleur demandée',
      'trick.waiting': "En attente de l'ouverture",
      'trick.leads': 'ouvre',
      'trick.over': 'Manche terminée',
      'trick.first': 'Le premier pli',
      'trick.played': p => `${p.n} plis joués.`,
      'trick.firstHint': p => `Il commence après le choix des personnages et les échanges. ${charName(p.character)} ouvre.`,
      'trick.previous': 'précédent',
      'trick.wonBy': 'Remporté par',
      'pyramid.added': 'Ajoutées',
      'verb.pick': 'choisit',
      'verb.give': 'donne',
      'verb.play': 'joue',
      'seat.yourTurn': p => `À toi : ${t('verb.' + p.verb)}`,
      'seat.controllerTurn': p => `${playerName(p.player)} ${t('verb.' + p.verb)}`,
      'seat.emptyHand': 'Main vide',
      'seat.hide': 'Cacher la main',
      'seat.show': 'Voir la main',
      'seat.controlledBy': p => `contrôlé par ${playerName(p.player)}`,
      'seat.noCharacter': 'Pas encore de personnage',
      'seat.tricks': 'pli(s)',
      'seat.pileTitle': 'Cartes gagnées, face cachée',
      'seat.pile': 'en pile',
      'seat.aside': 'Mises de côté',
      'char.required': '★ obligatoire',
      'char.requiredTitle': 'Personnage à étoile : à choisir obligatoirement',
      'char.pickFor': p => `Choisir pour ${p.seat === DUMMY ? 'le joueur fictif' : seatName(p.seat)}`,
      'char.notChosen': 'Non choisi',
      'char.met': 'Atteint',
      'char.failed': 'Échoué',
      'char.endOnly': 'Jugé en fin de manche',
      'char.ongoing': 'En cours',
    },
  },

  // ---------- English (translation) ----------
  en: {
    seats: ['Player 1', 'Player 2', 'Dummy'],
    characters: { Frodon: 'Frodo', Bilbon: 'Bilbo', Gandalf: 'Gandalf', Pippin: 'Pippin', Sam: 'Sam', Merry: 'Merry' },
    suits: { C: 'Hills', M: 'Mountains', F: 'Forests', O: 'Shadows', A: 'Rings' },
    letters: { C: 'H', M: 'M', F: 'F', O: 'S', A: 'R' },
    lengths: { short: 'short', long: 'long', '?': '?' },
    ringSides: { closed: 'cannot lead Rings', open: 'can lead Rings' },
    // The rules (Rules dialog). p.suits: the suit list; p.chapters: the chapters and their
    // characters, built from the configuration.
    rules: p => `
      <p class="note">This is a translation. The game's rules and terms are French: the French text
      prevails.</p>

      <h3>The game</h3>
      <p>A cooperative trick-taking game for 2 players, in 18 chapters. Each chapter offers
      characters, each with an objective. The players win together if every chosen character meets
      its objective by the end of the round.</p>
      <p>Each deal of the deck is a <b>round</b>, played as a series of <b>tricks</b>. In a trick,
      everyone plays one card.</p>

      <h3>The deck</h3>
      <p>37 cards in 5 suits:</p>
      ${p.suits}
      <p>The 1 of Rings is the <b>One Ring</b>, the most powerful card in the game.</p>

      <h3>Setup</h3>
      <ul>
        <li>Choose a chapter and lay its characters face up in the middle of the table.</li>
        <li>Shuffle the deck and draw the top card, face up: this is the <b>lost card</b>. If it is the
        1 of Rings, draw another card and shuffle the 1 of Rings back into the deck.</li>
        <li>Deal 12 cards to each player. Look at your cards but do not show them.</li>
        <li>The 12 remaining cards are played by a third player, the <b>dummy</b>.</li>
      </ul>

      <h3>The dummy</h3>
      <ul>
        <li>Its hand is laid out face up as a <b>pyramid</b>: 5 cards at the bottom, 4 in the middle, 3
        at the top. The 4 middle cards and the middle card of the top row are face down.</li>
        <li>Each card is covered by the 2 cards of the row below. A face-down card is turned over once
        both are gone.</li>
        <li>It plays only uncovered cards (at first, the bottom row), and follows suit if it can with
        those cards.</li>
        <li>It is controlled by the player who received the 1 of Rings. If the pyramid received it, the
        player on its right controls it. That player picks its character and plays for it each
        trick.</li>
      </ul>

      <h3>Characters</h3>
      <ul>
        <li>The player who received the 1 of Rings takes <b>Frodo</b> and the Ring token, “cannot lead
        Rings” side up. They keep the 1 of Rings, which cannot be exchanged. Frodo leads the first
        trick.</li>
        <li>Starting with the player to Frodo's left, each player picks a character; the dummy's is
        picked last. Star characters (★) must be picked.</li>
        <li>Then, in the same order, each character with a setup action performs it:
          <ul>
            <li><b>Gandalf</b> takes the lost card, then exchanges with Frodo.</li>
            <li><b>Pippin</b> exchanges with Frodo, Sam or Merry (their choice if several are in play).</li>
          </ul>
        </li>
        <li><b>Exchanging</b>: the active player gives a card face down to the other player, who looks
        at it, adds it to their hand, then gives a card back face down (it may be the same one). The
        pyramid only gives free cards of its bottom row; cards it receives are laid beside it, free. An
        exchange between two characters of the same player has no effect.</li>
      </ul>

      <h3>A trick</h3>
      <ul>
        <li>The first player lays a card: they <b>lead</b> the trick, and its suit becomes the led
        suit.</li>
        <li>The others play in turn, clockwise. Each must <b>follow suit</b> if they can; otherwise they
        play any card.</li>
        <li>The highest card of the led suit wins the trick. The winner puts the cards face down in front
        of them and leads the next trick.</li>
        <li>Won cards that count for your character's objective may be set aside face up (for example
        Ring cards for Frodo).</li>
      </ul>

      <h3>The Ring</h3>
      <ul>
        <li>Rings cannot be led until someone has played a Ring because they could not follow suit. The
        Ring token is then flipped to “can lead Rings”.</li>
        <li>Exception: a player holding only Ring cards may lead Rings. This counts as a Ring played.</li>
        <li>Whoever plays the 1 of Rings decides at once whether to win the trick with it: if so, they
        win it whatever the other cards. Otherwise, it is only worth 1 of Rings.</li>
      </ul>

      <h3>Objectives and end of round</h3>
      <ul>
        <li>As soon as an objective is met, put a Star token on the character. Some objectives (Pippin)
        are judged only at the end of the round.</li>
        <li>The round ends when a player has no card left at the end of a trick. If Gandalf took the lost
        card, it lasts 12 tricks and one card is left unplayed.</li>
        <li>Victory if every chosen character has met its objective.</li>
      </ul>

      <h3>Chapters</h3>
      ${p.chapters}
      <p class="muted">The other chapters are still to be added.</p>

      <h3>To be confirmed</h3>
      <p class="muted">Provisional choices of this tool, pending the rulebook:</p>
      <ul class="muted">
        <li>There is no trump: a Ring card wins only when Rings is the led suit.</li>
        <li>The pyramid may give back a card it has just received.</li>
        <li>The dummy counts for Pippin's objective.</li>
      </ul>`,
    text: {
      // Page
      'page.title': 'Fellowship of the Ring: referee',
      'page.h1': 'Fellowship of the Ring',
      'page.tagline': 'Trick-taking game referee',
      'page.characters': 'Characters',
      'page.log': 'Log',
      'page.newRound': 'New round',
      'page.newRoundLocked': 'Available at the end of the round (or reload the page for a new deal)',
      'page.lang': 'Language',
      'page.rules': 'Rules',
      'rules.title': 'Game rules',
      'rules.colon': ': ',
      'form.title': 'New round',
      'form.close': 'Close',
      'form.chapter': 'Chapter',
      'form.random': 'Deal at random and start',
      'form.manual': 'Enter a deal by hand',
      'form.hand0': 'Player 1 hand',
      'form.hand1': 'Player 2 hand',
      'form.hand0.placeholder': 'H1 H2 M5 …',
      'form.hand1.placeholder': 'F3 S8 R2 …',
      'form.pyramid': 'Pyramid',
      'form.pyramid.hint': 'bottom 5, middle 4, top 3',
      'form.lost': 'Lost card',
      'form.start': 'Start with these hands',
      'form.chapterOption': p => `Chapter ${p.number}${p.length ? ` (${lengthName(p.length)})` : ': to be completed'}`,
      'form.ringBearer': 'Player who receives the One Ring',
      'form.pickedLater': 'Picked after the deal',
      'form.objectiveTodo': 'Objective to be completed',
      'form.charactersTodo': 'Characters still to be added for this chapter.',
      'form.refused': p => 'Setup refused: ' + p.errors.join(' '),

      // Setup errors
      'setup.unknown': p => `Unknown cards: ${cardList(p.cards)}.`,
      'setup.doubles': p => `Duplicate cards: ${cardList(p.cards)}.`,
      'setup.handSize': p => `${seatName(p.seat)} must receive ${p.n} cards (${p.got} entered).`,
      'setup.missing': p => `Missing cards (they go to the dummy): ${cardList(p.cards)}.`,
      'setup.noLost': 'A lost card is required.',
      'setup.lostIsRing': p => `The lost card cannot be the 1 of Rings (${cardCode(p.card)}).`,
      'setup.undefined': p => `${charName(p.character)} is required but not defined yet.`,
      'setup.noRing': p => `${charName(p.character)} is required, but nobody received the One Ring (${cardCode(p.card)}).`,

      // Log
      'log.ringDealt': p => `${seatName(p.seat)} has the One Ring (${cardCode(p.card)}): takes ${charName(p.character)} and the Ring token, “${ringSide(p.side)}” side up`,
      'log.controller': p => `${playerName(p.player)} controls the dummy (pyramid)`,
      'log.takesLost': p => `${seatName(p.seat)} (${charName(p.character)}) takes the lost card ${cardCode(p.card)}`,
      'log.sameOwner': p => `Exchange ${charName(p.from)} ↔ ${charName(p.to)} has no effect: same player`,
      'log.leadsFirst': p => `${seatName(p.seat)}${p.character ? ` (${charName(p.character)})` : ''} leads the first trick`,
      'log.plays': p => `${seatName(p.seat)} plays ${cardCode(p.card)}`,
      'log.opens': p => `${seatName(p.seat)} leads ${suitName(p.suit)} with ${cardCode(p.card)}`,
      'log.choosesCard': p => `${seatName(p.seat)} chooses ${cardCode(p.card)}`,
      'log.choosesPartner': p => `${p.from ? charName(p.from) : '-'} chooses to exchange with ${charName(p.partner)}`,
      'log.picks': p => `${seatName(p.seat)} picks ${charName(p.character)}`,
      'log.gives': p => `Exchange ${charName(p.from)} ↔ ${charName(p.to)}: ${seatName(p.seat)} gives ${p.card ? cardCode(p.card) : 'a face-down card'} to ${seatName(p.receiver)}`,
      'log.ringPlayed': p => `${seatName(p.seat)} played a Ring: Rings may now be led` +
        (p.side ? `, the Ring token is flipped to “${ringSide(p.side)}”` : ''),
      'log.ringClaim': p => `${seatName(p.seat)} decides to win the trick with the 1 of Rings`,
      'log.ringNoClaim': p => `${seatName(p.seat)} decides not to win the trick: the 1 of Rings is only worth 1 of Rings`,
      'log.trickWon': p => `${seatName(p.seat)} wins the trick (${cardList(p.cards)}) and puts it face down on their pile`,
      'log.star': p => `${charName(p.character)}'s objective met: ${seatName(p.seat)} puts a Star token on ${charName(p.character)}`,
      'log.trick': p => `T${p.n}`,
      'log.refused': p => `Refused: ${p.errors.join(' ')}`,

      // Rule errors
      'err.charactersChosen': 'The characters are already chosen.',
      'err.notYourPick': p => `It is ${seatName(p.seat)}'s turn to pick a character.`,
      'err.notAvailable': p => `${charName(p.character)} is not available.`,
      'err.requiredLeft': p => `${charList(p.characters)} must still be picked (star character(s)).`,
      'err.notYourGive': p => `It is ${seatName(p.seat)}'s turn to give a card.`,
      'err.oneRingExchange': 'Frodo cannot exchange the 1 of Rings.',
      'err.pyramidExchange': 'The pyramid can only exchange uncovered cards of the bottom row.',
      'err.notInHand': p => `${cardCode(p.card)} is not in the hand.`,
      'err.ringChoiceFirst': p => `${seatName(p.seat)} must first decide whether to win the trick with the 1 of Rings.`,
      'err.ringLead': 'Rings cannot be led: nobody has played a Ring yet for lack of the led suit.',
      'err.roundOver': 'The round is over.',
      'err.notYourTurn': p => `It is ${seatName(p.seat)}'s turn to play.`,
      'err.blocked': p => `${cardCode(p.card)} is blocked in the pyramid.`,
      'err.followSuit': p => `You must follow suit (${suitName(p.suit)}).`,
      'err.draftFirst': 'The characters must be picked first.',
      'err.partnerFirst': p => `First choose who ${charName(p.character)} exchanges with.`,
      'err.noPartnerChoice': 'There is no exchange partner to choose.',
      'err.badPartner': p => `${charName(p.character)} cannot exchange with ${charName(p.partner)}.`,

      // Objectives and their progress
      'obj.Frodon': 'Win at least 4 Ring cards',
      'obj.Bilbon': 'Win at least 3 tricks',
      'obj.Gandalf': 'Win at least 1 trick',
      'obj.Pippin': 'Be the player who wins the fewest tricks (ties allowed)',
      'count.ringCards': p => n_(p.n, 'Ring card', 'Ring cards'),
      'count.tricks': p => n_(p.n, 'trick', 'tricks'),
      'count.tricksAll': p => `${p.counts.join(' / ')} tricks`,

      // Table
      'phase.draft': 'Character draft',
      'phase.setup': 'Setup',
      'phase.over': 'End of round',
      'phase.trick': p => `Trick ${p.n}`,
      'verdict.win': 'Victory',
      'verdict.lose': 'Defeat',
      'btn.claim': 'Win the trick',
      'btn.noClaim': 'Do not win',
      'status.dummyPicks': p => `${playerName(p.player)} picks the dummy's character`,
      'status.picks': p => `${seatName(p.seat)} picks a character`,
      'status.choosesPartner': p => `${seatName(p.seat)} (${charName(p.character)}) chooses who to exchange with`,
      'status.exchange': p => `Exchange ${charName(p.from)} ↔ ${charName(p.to)}: ${p.back ? 'a card is given back (it may be the same one). ' : ''}` +
        (p.giver === DUMMY ? `${playerName(p.controller)} chooses a free card of the pyramid` : `${seatName(p.giver)} shows their hand and chooses a card`) +
        `, to give to ${p.receiver === DUMMY ? 'the pyramid' : seatName(p.receiver)} (${charName(p.receiverCharacter)})`,
      'status.over': p => `Round over: ${p.verdict}`,
      'status.ringChoice': p => `${p.seat === DUMMY ? `${playerName(p.controller)} (for the dummy)` : seatName(p.seat)} played the One Ring: win the trick with it?`,
      'status.dummyPlays': p => `${playerName(p.player)} plays a card from the pyramid`,
      'status.plays': p => `${seatName(p.seat)} plays`,
      'hud.chapter': 'Chapter',
      'hud.lost': 'Lost card',
      'hud.ringToken': 'Ring token',
      'hud.ringTokenTitle': p => `Ring token, held by ${seatName(p.seat)}`,
      'hud.stars': 'Stars',
      'hud.starsTitle': p => `${p.n} of ${p.total} Star tokens placed`,
      'card.back': 'Face-down card',
      'card.title': p => `${p.rank} of ${suitName(p.suit)}`,
      'card.oneRing': ': the One Ring',
      'card.blocked': ' (covered)',
      'card.claim': ' (wins the trick)',
      'trick.led': 'Led suit',
      'trick.waiting': 'Waiting for the lead',
      'trick.leads': 'leads',
      'trick.over': 'Round over',
      'trick.first': 'The first trick',
      'trick.played': p => `${n_(p.n, 'trick', 'tricks')} played.`,
      'trick.firstHint': p => `It starts after the character draft and the exchanges. ${charName(p.character)} leads.`,
      'trick.previous': 'previous',
      'trick.wonBy': 'Won by',
      'pyramid.added': 'Added',
      'verb.pick': 'picks',
      'verb.give': 'gives',
      'verb.play': 'plays',
      'seat.yourTurn': p => `Your turn: ${{ pick: 'pick', give: 'give', play: 'play' }[p.verb]}`,
      'seat.controllerTurn': p => `${playerName(p.player)} ${t('verb.' + p.verb)}`,
      'seat.emptyHand': 'Empty hand',
      'seat.hide': 'Hide hand',
      'seat.show': 'Show hand',
      'seat.controlledBy': p => `controlled by ${playerName(p.player)}`,
      'seat.noCharacter': 'No character yet',
      'seat.tricks': 'trick(s)',
      'seat.pileTitle': 'Cards won, face down',
      'seat.pile': 'in pile',
      'seat.aside': 'Set aside',
      'char.required': '★ required',
      'char.requiredTitle': 'Star character: must be picked',
      'char.pickFor': p => `Pick for ${p.seat === DUMMY ? 'the dummy' : seatName(p.seat)}`,
      'char.notChosen': 'Not picked',
      'char.met': 'Met',
      'char.failed': 'Failed',
      'char.endOnly': 'Judged at end of round',
      'char.ongoing': 'In progress',
    },
  },
};
