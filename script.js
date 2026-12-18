'use strict';

// ---------- Configuration ----------
// A card is written as its suit letter followed by its rank: "C3", "A1".
// Suit names (Colline, Montagne, Forêt, Ombre, Anneau) are in i18n.js.
const SUITS = {
  C: { ranks: 8 },
  M: { ranks: 8 },
  F: { ranks: 8 },
  O: { ranks: 8 },
  A: { ranks: 5 },
};
// The One Ring is the card 1 of Anneau.
const ONE_RING = 'A1';
// The Anneau token has two sides. At the start of the round it shows "ouverture impossible": nobody
// may open a trick with an Anneau card until a player has played an Anneau card in a trick (because
// they could not follow suit). The following tricks may then be opened with Anneau, and the token
// is flipped to "ouverture possible".
// The sides are stored as 'closed' / 'open'; their names are in i18n.js.
const RING_TOKEN_START = 'closed';
const RING_TOKEN_OPEN = 'open';

const PLAYERS = 2;
// With 2 players, a third, fictitious player plays the cards that were not dealt.
// SEATS: everyone who holds a hand and plays in tricks; seat index = player index. Seat names
// (Joueur 1, Joueur 2, Joueur fictif) are in i18n.js.
const DUMMY = PLAYERS === 2 ? PLAYERS : -1;
const SEATS = Array.from({ length: DUMMY >= 0 ? PLAYERS + 1 : PLAYERS }, (_, i) => i);

// The fictitious player's hand is laid out open as a pyramid of 5/4/3 cards: row 0 is the bottom
// row (5 cards), row 2 the top row (3 cards). Each card of a higher row is blocked by the 2 cards
// of the row below that overlap it, and can be played only once both are gone. The 4 cards of the
// middle row and the middle card of the top row are face down until uncovered.
// Only cards not covered by others can be played: at the start, only the bottom row.
// Cards added to the pyramid (lost card, card received in an exchange) are added without covering
// any other card: they are free, with row -1.
const PYRAMID_ROWS = [5, 4, 3];
const PYRAMID_MASKED = (row, col) => row === 1 || (row === 2 && col === 1);

// Slots in deal order (bottom row first): { card, row, col, masked, blockers: [slot indexes] }.
function buildPyramid(cards) {
  const slots = [];
  let first = 0, prevFirst = 0;
  PYRAMID_ROWS.forEach((size, row) => {
    for (let col = 0; col < size; col++) {
      const blockers = row === 0 ? [] : [prevFirst + col, prevFirst + col + 1];
      slots.push({ card: cards[first + col], row, col, masked: PYRAMID_MASKED(row, col), blockers });
    }
    prevFirst = first;
    first += size;
  });
  return slots;
}

const slotOpen = (s, slot) => slot.card && slot.blockers.every(i => !s.pyramid[i].card);
const slotRevealed = (s, slot) => !slot.masked || slot.blockers.every(i => !s.pyramid[i].card);
// Cards a seat can play or give: the whole hand, or the open cards of the pyramid.
const addToPyramid = (s, card) => s.pyramid.push({ card, row: -1, col: 0, masked: false, blockers: [] });
// The pyramid can exchange only the uncovered cards of the bottom row.
// TO CONFIRM: cards added to the pyramid count as bottom-row cards, since they cover nothing.
const exchangeable = (s, p) => p === DUMMY
  ? s.pyramid.filter(x => x.card && x.row <= 0 && slotOpen(s, x)).map(x => x.card) : s.hands[p];
const playable = (s, p) => p === DUMMY ? s.pyramid.filter(x => slotOpen(s, x)).map(x => x.card) : s.hands[p];
// Setup step 3: cards dealt to each player, by number of players.
const HAND_SIZE = { 2: 12 };

const suitOf = c => c[0];
const rankOf = c => Number(c.slice(1));
const fullDeck = () => Object.entries(SUITS).flatMap(([s, d]) =>
  Array.from({ length: d.ranks }, (_, i) => s + (i + 1)));
const sortCards = cards => cards.slice().sort((a, b) =>
  Object.keys(SUITS).indexOf(suitOf(a)) - Object.keys(SUITS).indexOf(suitOf(b)) || rankOf(a) - rankOf(b));

const trickCount = (s, p) => s.tricks.filter(t => t.winner === p).length;

// Characters. The key is the French name; displayed names and objective texts ('obj.<key>') are in
// i18n.js.
// - value / check: the objective's progress (a message), whether it is met.
//   value and check take the state and the player who holds the character.
// - ringBearer: played by whoever receives the One Ring; leads the first trick.
// - takesLostCard: takes the lost card (the card left over by the deal).
// - endOnly: the objective can only be judged met at the end of the round.
// - setAside(card): the won cards that match the objective; they are set aside face up.
// - exchangeWith: characters it may exchange a card with during setup. When several of them are in
//   play, its player chooses which one.
const CHARACTERS = {
  Frodon: {
    ringBearer: true,
    setAside: c => suitOf(c) === 'A',
    value: (s, p) => msg('count.ringCards', { n: s.won[p].filter(c => suitOf(c) === 'A').length }),
    check: (s, p) => s.won[p].filter(c => suitOf(c) === 'A').length >= 4,
  },
  Bilbon: {
    value: (s, p) => msg('count.tricks', { n: trickCount(s, p) }),
    check: (s, p) => trickCount(s, p) >= 3,
  },
  Gandalf: {
    takesLostCard: true,
    exchangeWith: ['Frodon'],
    value: (s, p) => msg('count.tricks', { n: trickCount(s, p) }),
    check: (s, p) => trickCount(s, p) >= 1,
  },
  Pippin: {
    exchangeWith: ['Frodon', 'Sam', 'Merry'],
    endOnly: true,
    value: (s) => msg('count.tricksAll', { counts: SEATS.map((_, q) => trickCount(s, q)) }),
    check: (s, p) => SEATS.every((_, q) => trickCount(s, p) <= trickCount(s, q)),
  },
};

// TO FILL IN: chapters 2 to 18.
// length: 'short' (court) or 'long'. A short chapter is won when every chosen character meets its objective.
// required: characters that must be chosen; the others may be left out.
const CHAPTERS = Array.from({ length: 18 }, (_, i) => ({ number: i + 1, length: '?', characters: [], required: [], tokens: {} }));
Object.assign(CHAPTERS[0], {
  length: 'short',
  characters: ['Frodon', 'Bilbon', 'Gandalf', 'Pippin'],
  required: ['Frodon', 'Bilbon'],
  tokens: { ring: 1, star: 4 },
});

// ---------- State ----------

let state = null;

// text and errors are messages (msg): translated when displayed.
const log = (s, text, errors = []) => s.log.push({ trick: s.tricks.length + 1, text, errors });

// Setup order:
// 1. The player who received the 1 of Anneau takes Frodon and the Anneau token.
// 2. Draft: each seat picks a character (see draftOrder).
// 3. Setup actions of the characters (see finishDraft).
function newRound(chapter, hands, lostCard) {
  const s = {
    chapter,
    lostCard,
    ringToken: null,    // { holder, side }: the Anneau token, taken with Frodon
    ringsOpen: false,   // true once an Anneau card was played
    stars: [],          // characters with an Étoile token on them (objective met)
    phase: 'draft',     // 'draft', then 'setup' (character setup actions), then 'play'
    owners: {},         // { characterName: seat } for the chosen characters
    draft: [],          // seats that still have to pick a character, in order
    setup: [],          // setup actions left, in order: { type: 'lost', character }
                        // or { type: 'exchange', from, to, candidates, given: [cards given so far] }
    leader: 0,          // player who opens the current trick (lays its first card)
    trick: [],          // [{ player, card, claim }] cards of the current trick, in order;
                        // claim: true if the 1 of Anneau was played to win the trick
    ringChoice: null,   // seat that just played the 1 of Anneau and must decide whether to win
    hands: hands.map(sortCards),
    pyramid: DUMMY >= 0 ? buildPyramid(hands[DUMMY]) : [],  // the fictitious player's cards, laid out
    controller: null,   // the player who controls the fictitious player
    won: SEATS.map(() => []),  // cards won by each seat
    tricks: [],         // finished tricks: { number, cards, winner, plays }
    log: [],
  };
  state = s;

  // The player who received the 1 of Anneau takes the Frodon card and the Anneau token,
  // placed "ouverture impossible" side up. They keep the 1 of Anneau in their hand.
  const bearer = chapterCharacters(s).find(n => CHARACTERS[n].ringBearer);
  const ringHolder = s.hands.findIndex(h => h.includes(ONE_RING));
  if (bearer && ringHolder >= 0) {
    s.owners[bearer] = ringHolder;
    s.ringToken = { holder: ringHolder, side: RING_TOKEN_START };
    log(s, msg('log.ringDealt', { seat: ringHolder, card: ONE_RING, character: bearer, side: RING_TOKEN_START }));
  }

  // The player who received the 1 of Anneau controls the pyramid: picks the fictitious player's
  // character and plays a card of the pyramid at each trick.
  // If the pyramid received the 1 of Anneau (it plays Frodon), it is controlled by the player on
  // its right: the previous seat in play order.
  if (DUMMY >= 0) {
    s.controller = ringHolder >= 0 && ringHolder !== DUMMY ? ringHolder : (DUMMY - 1 + SEATS.length) % SEATS.length;
    log(s, msg('log.controller', { player: s.controller }));
  }

  s.draft = draftOrder(s.owners[bearer] ?? 0, bearer in s.owners);
  if (available(s).length === 0) finishDraft();
}

// Starting with the player seated to the left of Frodon (the next seat in play order), each player
// picks a character. Frodon's player already has one, so does not pick. With 2 players, the
// fictitious player's character is picked last.
function draftOrder(bearerSeat, hasBearer) {
  const order = SEATS.map((_, i) => (bearerSeat + 1 + i) % SEATS.length)
    .filter(p => !(hasBearer && p === bearerSeat));
  return [...order.filter(p => p !== DUMMY), ...order.filter(p => p === DUMMY)];
}

const chapterCharacters = s => CHAPTERS[s.chapter - 1].characters.filter(n => CHARACTERS[n]);
const available = s => chapterCharacters(s).filter(n => !(n in s.owners));
const missingRequired = s => CHAPTERS[s.chapter - 1].required.filter(n => !(n in s.owners));

// Starting with the player seated to the left of Frodon, each player whose character has a setup
// action performs it: Gandalf takes the lost card, then exchanges with Frodon; Pippin exchanges with
// Frodon, Sam or Merry. Frodon's own setup action (taking the One Ring) is already done at the deal.
function finishDraft() {
  const s = state;
  s.draft = [];
  const bearer = chosen(s).find(n => CHARACTERS[n].ringBearer);
  const start = bearer ? s.owners[bearer] : 0;
  const seats = SEATS.map((_, i) => (start + 1 + i) % SEATS.length);
  for (const p of seats) {
    for (const n of chapterCharacters(s).filter(n => s.owners[n] === p)) {
      const c = CHARACTERS[n];
      if (c.takesLostCard && s.lostCard) s.setup.push({ type: 'lost', character: n });
      // to: null while the player has to choose between several partners (candidates).
      const candidates = (c.exchangeWith || []).filter(o => o in s.owners);
      if (candidates.length)
        s.setup.push({ type: 'exchange', from: n, to: candidates.length === 1 ? candidates[0] : null, candidates, given: [] });
    }
  }
  s.phase = 'setup';
  advanceSetup();
}

// Performs the setup actions that need no choice, up to the next exchange or the first trick.
function advanceSetup() {
  const s = state;
  while (s.setup.length) {
    const a = s.setup[0];
    if (a.type === 'lost') {
      const p = s.owners[a.character];
      s.hands[p] = sortCards([...s.hands[p], s.lostCard]);
      if (p === DUMMY) addToPyramid(s, s.lostCard);
      log(s, msg('log.takesLost', { seat: p, character: a.character, card: s.lostCard }));
    } else if (a.to === null) {
      return;  // waiting for the partner choice
    } else if (s.owners[a.from] === s.owners[a.to]) {
      log(s, msg('log.sameOwner', { from: a.from, to: a.to }));
    } else return;
    s.setup.shift();
  }
  startPlay();
}

function startPlay() {
  const s = state;
  s.phase = 'play';
  const bearer = Object.keys(s.owners).find(n => CHARACTERS[n].ringBearer);
  s.leader = bearer ? s.owners[bearer] : 0;
  log(s, msg('log.leadsFirst', { seat: s.leader, character: bearer }));
}

// Seats are in clockwise order: the next seat is the player on the left, the previous one on the right.
const toPlay = s => (s.leader + s.trick.length) % SEATS.length;
const isOver = s => s.phase === 'play' && s.trick.length === 0 && s.hands.some(h => h.length === 0);
const chosen = s => Object.keys(s.owners);
const currentExchange = s => s.phase === 'setup' ? s.setup[0] : undefined;
const exchangePlayers = (s, e) => [s.owners[e.from], s.owners[e.to]];
// The seat that must give a card now: the active player, then the one who received the card.
const exchangeGiver = (s, e) => exchangePlayers(s, e)[e.given.length];

// ---------- Rules ----------
// Each rule returns null if the action is allowed, or an error message (msg, texts in i18n.js).

const DRAFT_RULES = [
  (s) => s.phase !== 'draft' ? msg('err.charactersChosen') : null,

  // Players pick in turn, starting to the left of Frodon.
  (s, a) => a.player !== s.draft[0] ? msg('err.notYourPick', { seat: s.draft[0] }) : null,

  // The character must be in the chapter and not already taken.
  (s, a) => !available(s).includes(a.character) ? msg('err.notAvailable', { character: a.character }) : null,

  // Characters with a star must be chosen, but not necessarily first: refuse an optional character
  // if the picks left would not be enough for the required characters still free.
  (s, a) => {
    const required = missingRequired(s).filter(n => n !== a.character);
    const picksLeft = Math.min(s.draft.length - 1, available(s).length - 1);
    return required.length > picksLeft
      ? msg('err.requiredLeft', { characters: required }) : null;
  },
];

const EXCHANGE_RULES = [
  // The active player gives a card first; then the player who received it gives one back.
  (s, a) => {
    const giver = exchangeGiver(s, currentExchange(s));
    return a.player !== giver ? msg('err.notYourGive', { seat: giver }) : null;
  },
  // Frodon cannot exchange the 1 of Anneau.
  (s, a) => a.card === ONE_RING ? msg('err.oneRingExchange') : null,

  // The card must be in the hand. The pyramid gives only an uncovered card of the bottom row.
  (s, a) => !exchangeable(s, a.player).includes(a.card)
    ? (a.player === DUMMY ? msg('err.pyramidExchange') : msg('err.notInHand', { card: a.card })) : null,
];

const PLAY_RULES = [
  // Whoever plays the 1 of Anneau decides at once whether to win the trick with it.
  (s) => s.ringChoice !== null
    ? msg('err.ringChoiceFirst', { seat: s.ringChoice }) : null,

  // Opening with Anneau: not allowed until a player has played an Anneau card in a trick because
  // they could not follow suit.
  // Exception: a player who has only Anneau cards in hand may open with Anneau anyway.
  // For the pyramid, only its uncovered cards count.
  (s, a) => {
    if (s.trick.length > 0 || s.ringsOpen || suitOf(a.card) !== 'A') return null;
    if (playable(s, a.player).every(c => suitOf(c) === 'A')) return null;
    return msg('err.ringLead');
  },

  // The round is over once a player has no card left.
  (s) => isOver(s) ? msg('err.roundOver') : null,

  // Players play in turn, starting with the player who opens the trick.
  (s, a) => a.player !== toPlay(s) ? msg('err.notYourTurn', { seat: toPlay(s) }) : null,

  // The card must be in the player's hand. The fictitious player plays a card of the pyramid that
  // is not blocked by cards of the row below.
  (s, a) => !playable(s, a.player).includes(a.card)
    ? msg(a.player === DUMMY ? 'err.blocked' : 'err.notInHand', { card: a.card }) : null,

  // Following suit: the other players, clockwise from the first, must play a card of the opening
  // suit if they can (the fictitious player: with its uncovered cards). Otherwise, any card.
  (s, a) => {
    if (s.trick.length === 0) return null;
    const led = suitOf(s.trick[0].card);
    const canFollow = playable(s, a.player).some(c => suitOf(c) === led);
    return canFollow && suitOf(a.card) !== led
      ? msg('err.followSuit', { suit: led }) : null;
  },
];

// The player who played the highest card of the opening suit wins the trick.
// The 1 of Anneau is the most powerful card: whoever plays it may decide to win the trick, whatever
// the cards played before or after. Otherwise it is only worth 1 in the Anneau suit.
// TO CONFIRM: no trump suit; an Anneau card wins only when Anneau is the opening suit.
function trickWinner(trick) {
  const claimed = trick.find(t => t.claim);
  if (claimed) return claimed.player;
  const led = suitOf(trick[0].card);
  return trick.filter(t => suitOf(t.card) === led).sort((x, y) => rankOf(y.card) - rankOf(x.card))[0].player;
}

// A click on a card: give it in the current exchange, or play it.
function clickCard(player, card) {
  if (state.phase === 'draft') log(state, msg('log.plays', { seat: player, card }), [msg('err.draftFirst')]);
  else if (state.phase === 'setup' && currentExchange(state).to === null)
    log(state, msg('log.choosesCard', { seat: player, card }), [msg('err.partnerFirst', { character: currentExchange(state).from })]);
  else if (state.phase === 'setup') exchange(player, card);
  else play(player, card);
  render();
}

// A character with several possible exchange partners: its player chooses one.
function choosePartner(partner) {
  const s = state, e = currentExchange(s);
  const error = !e || e.to !== null ? msg('err.noPartnerChoice')
    : !e.candidates.includes(partner) ? msg('err.badPartner', { character: e.from, partner }) : null;
  log(s, msg('log.choosesPartner', { from: e ? e.from : null, partner }), error ? [error] : []);
  if (!error) {
    e.to = partner;
    advanceSetup();
  }
  render();
}

// The seat whose turn it is picks a character.
function pick(character) {
  const s = state, player = s.draft[0];
  // Stop at the first broken rule: the later ones assume the earlier ones hold.
  let error = null;
  for (const r of DRAFT_RULES) if ((error = r(s, { player, character }))) break;
  const errors = error ? [error] : [];
  log(s, msg('log.picks', { seat: player, character }), errors);
  if (errors.length === 0) {
    s.owners[character] = player;
    s.draft.shift();
    if (s.draft.length === 0 || available(s).length === 0) finishDraft();
  }
  render();
}

// Exchanging: the active player gives one of their cards face down to the player of the other
// character. That player looks at it, adds it to their hand, then gives one of their cards face down
// back to the active player. They may give back the same card.
function exchange(player, card) {
  const s = state, e = currentExchange(s);
  const errors = EXCHANGE_RULES.map(r => r(s, { player, card })).filter(Boolean);
  const [p, q] = exchangePlayers(s, e);
  const to = player === p ? q : p;
  // A card given by the pyramid is open; a card from a hand is given face down (card: null).
  const shown = player === DUMMY || errors.length ? card : null;
  log(s, msg('log.gives', { from: e.from, to: e.to, seat: player, card: shown, receiver: to }), errors);
  if (errors.length) return;
  moveCard(s, player, to, card);
  e.given.push(card);
  if (e.given.length < 2) return;
  s.setup.shift();
  advanceSetup();
}

// Moves a card from one seat to another. A card leaving the pyramid frees its place (which may
// uncover cards); a card entering the pyramid is added without covering any other card.
function moveCard(s, from, to, card) {
  if (from === DUMMY) s.pyramid.find(x => x.card === card).card = null;
  s.hands[from] = s.hands[from].filter(c => c !== card);
  if (to === DUMMY) addToPyramid(s, card);
  s.hands[to] = sortCards([...s.hands[to], card]);
}

function play(player, card) {
  const s = state, action = { player, card };
  const errors = PLAY_RULES.map(r => r(s, action)).filter(Boolean);
  const opens = s.trick.length === 0 && !errors.length;
  log(s, opens ? msg('log.opens', { seat: player, suit: suitOf(card), card }) : msg('log.plays', { seat: player, card }), errors);
  if (errors.length) return;
  s.hands[player].splice(s.hands[player].indexOf(card), 1);
  if (player === DUMMY) s.pyramid.find(x => x.card === card).card = null;
  s.trick.push(action);
  // Once someone has played an Anneau card (without following suit, or opening with Anneau because
  // they had only Anneau cards), the following tricks may be opened with Anneau.
  if (!s.ringsOpen && suitOf(card) === 'A') {
    s.ringsOpen = true;
    if (s.ringToken) s.ringToken.side = RING_TOKEN_OPEN;
    log(s, msg('log.ringPlayed', { seat: player, side: s.ringToken ? RING_TOKEN_OPEN : null }));
  }
  if (card === ONE_RING) {
    s.ringChoice = player;
    return;
  }
  endTrickIfComplete();
}

// The player who played the 1 of Anneau decides whether it wins the trick.
function chooseRing(claim) {
  const s = state;
  if (s.ringChoice === null) return;
  const ring = s.trick.find(x => x.card === ONE_RING);
  ring.claim = claim;
  s.ringChoice = null;
  log(s, msg(claim ? 'log.ringClaim' : 'log.ringNoClaim', { seat: ring.player }));
  endTrickIfComplete();
  render();
}

function endTrickIfComplete() {
  const s = state;
  if (s.trick.length < SEATS.length) return;
  const winner = trickWinner(s.trick);
  const cards = s.trick.map(t => t.card);
  log(s, msg('log.trickWon', { seat: winner, cards }));
  s.tricks.push({ number: s.tricks.length + 1, cards, winner, plays: s.trick.map(x => ({ ...x })) });
  s.won[winner].push(...cards);
  s.trick = [];
  s.leader = winner;
  updateStars(s);
}

// Once a character's objective is met, its player puts an Étoile token on it. Objectives marked
// endOnly are judged only at the end of the round.
function updateStars(s) {
  for (const n of chosen(s)) {
    const c = CHARACTERS[n];
    if (s.stars.includes(n) || (c.endOnly && !isOver(s)) || !c.check(s, s.owners[n])) continue;
    s.stars.push(n);
    log(s, msg('log.star', { character: n, seat: s.owners[n] }));
  }
}

// ---------- Setup ----------

function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Setup step 2: shuffle the main deck and draw the first card face up: the lost card.
// If it is the 1 of Anneau, draw another card and shuffle the 1 of Anneau back into the deck.
// Setup step 3: deal the rest of the main deck according to the number of players (HAND_SIZE).
function randomDeal() {
  let deck = shuffle(fullDeck());
  let lost = deck.shift();
  if (lost === ONE_RING) {
    lost = deck.shift();
    deck = shuffle([...deck, ONE_RING]);
  }
  // With 2 players, the cards not dealt make the hand of the fictitious player.
  const n = HAND_SIZE[PLAYERS];
  const hands = Array.from({ length: PLAYERS }, (_, p) => deck.slice(p * n, (p + 1) * n));
  if (DUMMY >= 0) hands.push(deck.slice(PLAYERS * n));
  return { hands, lost };
}

// The suit letters of either language are accepted (C3 or H3 for the 3 of Colline).
const parseHand = text => text.split(/[\s,]+/).filter(Boolean).map(parseCard);

// ---------- Rendering ----------
// Every text on screen goes through t() (i18n.js): the page is redrawn in the current language.

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Translated, then escaped for HTML.
const tx = (key, params) => esc(t(key, params));

const victory = s => chosen(s).every(n => CHARACTERS[n].check(s, s.owners[n]));
const verdict = s => t(victory(s) ? 'verdict.win' : 'verdict.lose');

// Suit symbols (24×24 SVG paths, drawn with the suit colour).
const SUIT_ICONS = {
  C: '<path d="M1 20c2.5-6 5.5-8.5 9-6.5C12.5 8 17 6.5 23 20z"/>',
  M: '<path d="M1 21 9 5.5l4 7.5 3-4.5 7 12.5z"/>',
  F: '<path d="M12 1 5 11h4l-5 7h7v5h2v-5h7l-5-7h4z"/>',
  O: '<path d="M14.5 2.5a9.5 9.5 0 1 0 7 15.5 8 8 0 0 1-7-15.5z"/>',
  A: '<path fill-rule="evenodd" d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17zm0 3.3a5.2 5.2 0 1 1 0 10.4 5.2 5.2 0 1 1 0-10.4z"/>',
};
const suitIcon = suit => `<svg class="suit" viewBox="0 0 24 24" aria-hidden="true">${SUIT_ICONS[suit]}</svg>`;
const suitTag = suit => `<span class="suit-tag s-${suit}">${suitIcon(suit)}${esc(suitName(suit))}</span>`;

// A card. o.player makes it a button (click = give or play it); o.dim: the click would be refused;
// o.blocked: covered in the pyramid; o.claim: the 1 of Anneau played to win the trick.
function cardHTML(c, o = {}) {
  if (o.back) return `<span class="card back${o.small ? ' small' : ''}" title="${tx('card.back')}"></span>`;
  const suit = suitOf(c), rank = rankOf(c);
  const cls = ['card', 's-' + suit, o.small && 'small', o.dim && 'dim', o.blocked && 'blocked',
    c === ONE_RING && 'one-ring', o.claim && 'claim', o.fresh && 'fresh'].filter(Boolean).join(' ');
  const title = t('card.title', { rank, suit }) + (c === ONE_RING ? t('card.oneRing') : '') +
    (o.blocked ? t('card.blocked') : '') + (o.claim ? t('card.claim') : '');
  const inner = `<span class="rank">${rank}</span>${suitIcon(suit)}<span class="rank rank-b">${rank}</span>`;
  return o.player !== undefined
    ? `<button type="button" class="${cls}" data-p="${o.player}" data-c="${c}" title="${esc(title)}">${inner}</button>`
    : `<span class="${cls}" title="${esc(title)}">${inner}</span>`;
}

// Whether a click on this card would be accepted now. Only a hint for the display: the click is
// always handled (and refused if needed) by the rules.
function legal(s, player, card) {
  if (s.phase === 'play') return PLAY_RULES.every(r => !r(s, { player, card }));
  if (s.phase === 'setup') {
    const e = currentExchange(s);
    return e.to !== null && EXCHANGE_RULES.every(r => !r(s, { player, card }));
  }
  return false;
}

// The seat that must act now (for the pyramid, its controller acts for it).
function activeSeat(s) {
  if (s.phase === 'draft') return s.draft[0];
  if (s.phase === 'setup') {
    const e = currentExchange(s);
    return e.to === null ? s.owners[e.from] : exchangeGiver(s, e);
  }
  if (isOver(s)) return null;
  return s.ringChoice ?? toPlay(s);
}

const phaseLabel = s => s.phase === 'draft' ? t('phase.draft')
  : s.phase === 'setup' ? t('phase.setup')
  : isOver(s) ? t('phase.over') : t('phase.trick', { n: s.tricks.length + 1 });

// Buttons for the choice the current action needs: exchange partner, or winning with the 1 of Anneau.
function choiceButtons(s) {
  if (s.ringChoice !== null)
    return `<button class="btn primary" data-ring="1">${tx('btn.claim')}</button>` +
      `<button class="btn" data-ring="0">${tx('btn.noClaim')}</button>`;
  const e = currentExchange(s);
  return e && e.to === null
    ? e.candidates.map(n => `<button class="btn primary" data-partner="${n}">${esc(charName(n))}</button>`).join('') : '';
}

function statusText(s) {
  if (s.phase === 'draft') {
    if (s.draft[0] === DUMMY) return t('status.dummyPicks', { player: s.controller });
    return t('status.picks', { seat: s.draft[0] });
  }
  if (s.phase === 'setup') {
    const e = currentExchange(s);
    if (e.to === null) return t('status.choosesPartner', { seat: s.owners[e.from], character: e.from });
    const giver = exchangeGiver(s, e);
    const [p, q] = exchangePlayers(s, e);
    const receiver = giver === p ? q : p;
    return t('status.exchange', {
      from: e.from, to: e.to, back: e.given.length > 0, giver, receiver,
      receiverCharacter: receiver === p ? e.from : e.to, controller: s.controller,
    });
  }
  if (isOver(s)) return t('status.over', { verdict: verdict(s) });
  if (s.ringChoice !== null) return t('status.ringChoice', { seat: s.ringChoice, controller: s.controller });
  return toPlay(s) === DUMMY
    ? t('status.dummyPlays', { player: s.controller }) : t('status.plays', { seat: toPlay(s) });
}

function renderHud(s) {
  const ch = CHAPTERS[s.chapter - 1];
  const stars = ch.tokens.star || 0;
  const token = s.ringToken
    ? `<div class="chip ring-token${s.ringsOpen ? ' open' : ''}" title="${tx('hud.ringTokenTitle', { seat: s.ringToken.holder })}">
        <span class="k">${tx('hud.ringToken')}</span>${suitIcon('A')}<b>${esc(ringSide(s.ringToken.side))}</b></div>` : '';
  $('hud').innerHTML =
    `<div class="chip"><span class="k">${tx('hud.chapter')}</span><b>${ch.number}</b><span class="muted">${esc(lengthName(ch.length))}</span></div>` +
    `<div class="chip"><span class="k">${tx('hud.lost')}</span>${cardHTML(s.lostCard, { small: true })}</div>` +
    token +
    (stars ? `<div class="chip" title="${tx('hud.starsTitle', { n: s.stars.length, total: stars })}"><span class="k">${tx('hud.stars')}</span>` +
      `<span class="stars">${'<i class="on">★</i>'.repeat(s.stars.length)}${'<i>★</i>'.repeat(Math.max(0, stars - s.stars.length))}</span></div>` : '');
}

function renderPrompt(s) {
  const el = $('prompt');
  if (isOver(s)) {
    el.className = 'prompt result ' + (victory(s) ? 'win' : 'lose');
    el.innerHTML = `<div class="phase">${tx('phase.over')}</div>
      <div class="big">${esc(verdict(s))}</div>
      <div class="sub">${chosen(s).map(n => {
        const ok = CHARACTERS[n].check(s, s.owners[n]);
        return `<span class="pill ${ok ? 'ok' : 'ko'}">${ok ? '✓' : '✗'} ${esc(charName(n))}</span>`;
      }).join('')}</div>
      <div class="choices"><button class="btn primary" data-action="new">${tx('page.newRound')}</button></div>`;
    return;
  }
  el.className = 'prompt' + (s.ringChoice !== null || (currentExchange(s) && currentExchange(s).to === null) ? ' choice' : '');
  el.innerHTML = `<div class="phase">${esc(phaseLabel(s))}</div>
    <div class="msg">${esc(statusText(s))}</div>
    <div class="choices">${choiceButtons(s)}</div>`;
}

// Animates only the card just played, not every card at each redraw.
let seenTrick = '';

function renderTrick(s) {
  const over = isOver(s);
  const playing = s.phase === 'play' && !over;
  const key = `${s.tricks.length}/${s.trick.length}`;
  const fresh = key !== seenTrick;
  seenTrick = key;
  const order = SEATS.map((_, i) => (s.leader + i) % SEATS.length);
  const bearer = chapterCharacters(s).find(n => CHARACTERS[n].ringBearer) || 'Frodon';
  const current = playing
    ? `<div class="trick-head"><h3>${tx('phase.trick', { n: s.tricks.length + 1 })}</h3>` +
      (s.trick.length ? `<span class="muted">${tx('trick.led')}</span> ${suitTag(suitOf(s.trick[0].card))}` : `<span class="muted">${tx('trick.waiting')}</span>`) +
      `</div><div class="slots">${order.map((p, i) => {
        const play = s.trick[i];
        const turn = !play && toPlay(s) === p && s.ringChoice === null;
        return `<div class="slot${turn ? ' turn' : ''}">
          ${play ? cardHTML(play.card, { claim: play.claim, fresh: fresh && i === s.trick.length - 1 }) : '<span class="card placeholder"></span>'}
          <div class="slot-name">${i === 0 ? `<span class="lead">${tx('trick.leads')}</span>` : ''}${esc(seatName(p))}</div></div>`;
      }).join('')}</div>`
    : `<div class="trick-head"><h3>${tx(over ? 'trick.over' : 'trick.first')}</h3></div>
       <p class="muted center">${over ? tx('trick.played', { n: s.tricks.length }) : tx('trick.firstHint', { character: bearer })}</p>`;
  const last = s.tricks[s.tricks.length - 1];
  const previous = last
    ? `<div class="last"><div class="trick-head"><h3>${tx('phase.trick', { n: last.number })}</h3><span class="muted">${tx('trick.previous')}</span></div>
        <div class="slots small">${last.plays.map(x => `<div class="slot${x.player === last.winner ? ' winner' : ''}">
          ${cardHTML(x.card, { small: true, claim: x.claim })}<div class="slot-name">${esc(seatName(x.player))}</div></div>`).join('')}</div>
        <div class="won-by">${tx('trick.wonBy')} <b>${esc(seatName(last.winner))}</b></div></div>` : '';
  $('trick').innerHTML = `<div class="current">${current}</div>${previous}`;
}

// The pyramid, top row first: lower rows overlap the rows above, as on the table.
function pyramidHTML(s, isLegal) {
  const rows = PYRAMID_ROWS.map((size, row) => `<div class="prow">${s.pyramid.filter(x => x.row === row).map(x => {
    if (!x.card) return '<span class="card empty"></span>';
    if (!slotRevealed(s, x)) return cardHTML(null, { back: true });
    if (slotOpen(s, x)) return cardHTML(x.card, { player: DUMMY, dim: !isLegal(x.card) });
    return cardHTML(x.card, { blocked: true });
  }).join('')}</div>`).reverse().join('');
  const added = s.pyramid.filter(x => x.row === -1 && x.card)
    .map(x => cardHTML(x.card, { player: DUMMY, dim: !isLegal(x.card) })).join('');
  return `<div class="pyramid-wrap"><div class="pyramid">${rows}</div>` +
    (added ? `<div class="added"><span class="k">${tx('pyramid.added')}</span><div class="hand">${added}</div></div>` : '') + '</div>';
}

// Which hands are shown on screen. Not part of the game state: players must not show their cards.
// Only one hand is shown at a time, and it is hidden again once its player has acted.
const visible = SEATS.map(() => false);  // the pyramid is always open

function seatHTML(s, p) {
  const active = activeSeat(s) === p;
  const chars = chosen(s).filter(n => s.owners[n] === p);
  // Won cards that match the objective of one of this seat's characters are set aside face up.
  const mine = chars.filter(n => CHARACTERS[n].setAside);
  const shown = s.won[p].filter(c => mine.some(n => CHARACTERS[n].setAside(c)));
  const isLegal = c => legal(s, p, c);
  const verb = s.phase === 'draft' ? 'pick' : s.phase === 'setup' ? (currentExchange(s).to === null ? 'pick' : 'give') : 'play';
  const badge = active
    ? `<span class="turn-badge">${p === DUMMY ? tx('seat.controllerTurn', { player: s.controller, verb }) : tx('seat.yourTurn', { verb })}</span>` : '';

  let hand;
  if (p === DUMMY) hand = pyramidHTML(s, isLegal);
  else if (s.hands[p].length === 0) hand = `<span class="muted">${tx('seat.emptyHand')}</span>`;
  else if (visible[p]) hand = `<div class="hand open">${s.hands[p].map(c => cardHTML(c, { player: p, dim: !isLegal(c) })).join('')}</div>` +
    `<button type="button" class="btn ghost" data-toggle="${p}">${tx('seat.hide')}</button>`;
  else hand = `<div class="hand hidden-hand">${s.hands[p].map(() => cardHTML(null, { back: true })).join('')}</div>` +
    `<button type="button" class="btn${active ? ' primary' : ''}" data-toggle="${p}">${tx('seat.show')}</button>`;

  return `<div class="seat${active ? ' active' : ''}${p === DUMMY ? ' dummy' : ''}">
    <div class="seat-head">
      <div class="seat-title"><h3>${esc(seatName(p))}</h3>${p === DUMMY ? `<span class="muted">${tx('seat.controlledBy', { player: s.controller })}</span>` : ''}${badge}</div>
      <div class="seat-chars">${chars.map(n => `<span class="char-chip${s.stars.includes(n) ? ' starred' : ''}">${s.stars.includes(n) ? '★ ' : ''}${esc(charName(n))}</span>`).join('') || `<span class="muted">${tx('seat.noCharacter')}</span>`}</div>
    </div>
    <div class="seat-body">${hand}</div>
    <div class="seat-foot">
      <span class="stat"><b>${trickCount(s, p)}</b> ${tx('seat.tricks')}</span>
      <span class="stat" title="${tx('seat.pileTitle')}"><span class="pile">${s.won[p].length - shown.length}</span> ${tx('seat.pile')}</span>
      ${shown.length ? `<span class="stat aside"><span class="k">${tx('seat.aside')}</span>${sortCards(shown).map(c => cardHTML(c, { small: true })).join('')}</span>` : ''}
    </div>
  </div>`;
}

function renderCharacters(s) {
  const ch = CHAPTERS[s.chapter - 1];
  const over = isOver(s);
  $('characters').innerHTML = chapterCharacters(s).map(n => {
    const c = CHARACTERS[n], p = s.owners[n], req = ch.required.includes(n);
    const head = `<div class="char-head"><h3>${esc(charName(n))}</h3>${req ? `<span class="req" title="${tx('char.requiredTitle')}">${tx('char.required')}</span>` : ''}</div>`;
    const objective = `<p class="objective">${tx('obj.' + n)}</p>`;
    if (p === undefined) {
      const ok = s.phase === 'draft' && DRAFT_RULES.every(r => !r(s, { player: s.draft[0], character: n }));
      const action = s.phase === 'draft'
        ? `<button class="btn small${ok ? ' primary' : ''}" data-pick="${n}">${tx('char.pickFor', { seat: s.draft[0] })}</button>`
        : `<span class="muted">${tx('char.notChosen')}</span>`;
      return `<div class="char free">${head}${objective}<div class="char-foot">${action}</div></div>`;
    }
    const ok = c.check(s, p);
    const status = over ? (ok ? ['ok', 'char.met'] : ['ko', 'char.failed'])
      : c.endOnly ? ['wait', 'char.endOnly'] : (ok ? ['ok', 'char.met'] : ['wait', 'char.ongoing']);
    return `<div class="char${s.stars.includes(n) ? ' starred' : ''}">${head}${objective}
      <div class="char-foot"><span class="owner">${esc(seatName(p))}</span><span class="value">${esc(t(c.value(s, p)))}</span>
      <span class="pill ${status[0]}">${s.stars.includes(n) ? '★ ' : ''}${tx(status[1])}</span></div></div>`;
  }).join('');
}

function renderLog(s) {
  $('log').innerHTML = s.log.map(e =>
    `<li${e.errors.length ? ' class="refused"' : ''}><span class="t">${tx('log.trick', { n: e.trick })}</span><div>${esc(t(e.text))}` +
    `${e.errors.length ? `<div class="err">${tx('log.refused', { errors: e.errors.map(m => t(m)) })}</div>` : ''}</div></li>`).reverse().join('');
}

// A refused action shows its reason in a toast for a moment.
let seenState = null, seenLog = 0, toastTimer = 0;
function toastRefusals(s) {
  if (s !== seenState) { seenState = s; seenLog = s.log.length; return; }
  const refused = s.log.slice(seenLog).filter(e => e.errors.length).pop();
  seenLog = s.log.length;
  if (!refused) return;
  const el = $('toast');
  el.textContent = refused.errors.map(m => t(m)).join(' ');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

function render() {
  const s = state;
  renderHud(s);
  renderPrompt(s);
  renderTrick(s);
  SEATS.forEach((_, p) => { $('seat-' + p).innerHTML = seatHTML(s, p); });
  renderCharacters(s);
  renderLog(s);
  toastRefusals(s);
  updateSetupForm();
}

// ---------- Language ----------

// The fixed texts of index.html carry data-i18n (text), data-i18n-placeholder, data-i18n-aria-label
// or data-i18n-title attributes, whose value is a key of i18n.js.
function renderStaticText() {
  document.documentElement.lang = lang;
  document.title = t('page.title');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  for (const attr of ['placeholder', 'aria-label', 'title']) {
    const data = 'i18n' + attr.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
    document.querySelectorAll(`[data-i18n-${attr}]`).forEach(el => el.setAttribute(attr, t(el.dataset[data])));
  }
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  const chapter = $('f-chapter').value;
  $('f-chapter').innerHTML = CHAPTERS.map(c =>
    `<option value="${c.number}">${tx('form.chapterOption', { number: c.number, length: c.characters.length ? c.length : null })}</option>`).join('');
  if (chapter) $('f-chapter').value = chapter;
  renderSetupCharacters();
  renderSetupErrors();
  renderRules();
}

// The rules dialog, in the current language. The suits and the characters of each chapter come
// from the configuration, so the text follows the code.
function renderRules() {
  const suits = Object.entries(SUITS).map(([k, d]) => `<li>${suitTag(k)} 1–${d.ranks}</li>`).join('');
  const chapters = CHAPTERS.filter(c => c.characters.length).map(c => `<h4>${tx('form.chapterOption', { number: c.number, length: c.length })}</h4>
    <ul>${c.characters.map(n => `<li><b>${esc(charName(n))}</b>${c.required.includes(n) ? ' ★' : ''}${tx('rules.colon')}${tx(CHARACTERS[n] ? 'obj.' + n : 'form.objectiveTodo')}</li>`).join('')}</ul>`).join('');
  $('rules').innerHTML = (dict().rules || I18N.fr.rules)({ suits: `<ul class="suit-list">${suits}</ul>`, chapters });
}

function switchLang(l) {
  setLang(l);
  renderStaticText();
  render();
}

// ---------- Setup form ----------

// Setup form: the characters of the chosen chapter. They are picked once the cards are dealt.
function renderSetupCharacters() {
  const ch = CHAPTERS[Number($('f-chapter').value) - 1];
  $('f-characters').innerHTML = ch.characters.length
    ? ch.characters.map(n => {
        const c = CHARACTERS[n];
        const who = tx(c && c.ringBearer ? 'form.ringBearer' : 'form.pickedLater');
        return `<div class="char"><div class="char-head"><h3>${esc(charName(n))}</h3>${ch.required.includes(n) ? `<span class="req">${tx('char.required')}</span>` : ''}</div>` +
          `<p class="objective">${tx(c ? 'obj.' + n : 'form.objectiveTodo')}</p><div class="char-foot"><span class="muted">${who}</span></div></div>`;
      }).join('')
    : `<p class="muted">${tx('form.charactersTodo')}</p>`;
}

// Returns the reasons why the round cannot start with this setup (messages).
function setupErrors(chapter, hands, lostCard) {
  const ch = CHAPTERS[chapter - 1];
  const errors = [];

  // The cards entered must come from the deck, each card once.
  const all = [...hands.flat(), lostCard].filter(Boolean);
  const deck = fullDeck();
  const unknown = all.filter(c => !deck.includes(c));
  const doubles = all.filter((c, i) => all.indexOf(c) !== i);
  if (unknown.length) errors.push(msg('setup.unknown', { cards: unknown }));
  if (doubles.length) errors.push(msg('setup.doubles', { cards: doubles }));

  // Step 3: each player receives HAND_SIZE cards.
  const n = HAND_SIZE[PLAYERS];
  hands.slice(0, PLAYERS).forEach((h, p) => {
    if (h.length !== n) errors.push(msg('setup.handSize', { seat: p, n, got: h.length }));
  });
  // The fictitious player gets every card left: the whole deck is in play.
  if (DUMMY >= 0) {
    const missing = deck.filter(c => !all.includes(c));
    if (missing.length) errors.push(msg('setup.missing', { cards: missing }));
  }

  // Step 2: there is a lost card, and it is never the 1 of Anneau.
  if (!lostCard) errors.push(msg('setup.noLost'));
  if (lostCard === ONE_RING) errors.push(msg('setup.lostIsRing', { card: ONE_RING }));

  // Characters with a star must all be defined; the ring bearer needs someone holding the One Ring.
  for (const name of ch.required) {
    const c = CHARACTERS[name];
    if (!c) errors.push(msg('setup.undefined', { character: name }));
    else if (c.ringBearer && !hands.some(h => h.includes(ONE_RING)))
      errors.push(msg('setup.noRing', { character: name, card: ONE_RING }));
  }
  return errors;
}

// The reasons why the last setup was refused, shown in the form (kept as messages, so they follow
// a change of language).
let setupMessages = [];
function renderSetupErrors() {
  $('setup-errors').textContent = setupMessages.length ? t('form.refused', { errors: setupMessages.map(m => t(m)) }) : '';
}

// Starts a round if the setup is valid; otherwise shows why. Returns whether it started.
function start(hands, lostCard) {
  const chapter = Number($('f-chapter').value);
  setupMessages = setupErrors(chapter, hands, lostCard);
  renderSetupErrors();
  if (setupMessages.length) return false;
  newRound(chapter, hands, lostCard);
  visible.fill(false);
  if ($('setup-dialog').open) $('setup-dialog').close();
  render();
  return true;
}

// Hands entered by hand, for instance to follow a real deal.
const startFromForm = () =>
  start(SEATS.map((_, p) => parseHand($('f-hand' + p).value)), parseHand($('f-lost').value)[0] || '');

// Random deal: nothing is written in the form (the hands must stay hidden, and the form fields are
// only for entering a real deal). The lost card is shown in the top bar.
function startRandom() {
  const d = randomDeal();
  SEATS.forEach((_, p) => { $('f-hand' + p).value = ''; });
  $('f-lost').value = '';
  manualEntry = false;
  return start(d.hands, d.lost);
}

// The setup form is interactive only when no round is being played (before the first one, or once
// the round is over). The fields to enter a real deal also need « Saisir une donne à la main ».
let manualEntry = false;
function updateSetupForm() {
  const playing = state !== null && !isOver(state);
  $('open-setup').disabled = playing;
  $('open-setup').title = playing ? t('page.newRoundLocked') : '';
  ['f-chapter', 'f-random'].forEach(id => { $(id).disabled = playing; });
  $('f-manual').disabled = playing || manualEntry;
  $('f-manual-fields').hidden = !manualEntry;
  ['f-lost', 'f-start', ...SEATS.map((_, p) => 'f-hand' + p)].forEach(id => { $(id).disabled = playing || !manualEntry; });
}

function openSetup() {
  if (state !== null && !isOver(state)) return;
  setupMessages = [];
  renderSetupErrors();
  $('setup-dialog').showModal();
}

// A card click by a player hides their hand once the action is accepted (the next player takes over).
function onCardClick(player, card) {
  const before = state.log.length;
  clickCard(player, card);
  const accepted = state.log.slice(before).some(e => !e.errors.length);
  if (accepted && player !== DUMMY) {
    visible[player] = false;
    render();
  }
}

function init() {
  renderStaticText();
  $('f-chapter').addEventListener('change', renderSetupCharacters);
  $('f-random').addEventListener('click', startRandom);
  $('f-manual').addEventListener('click', () => { manualEntry = true; updateSetupForm(); $('f-hand0').focus(); });
  $('setup-form').addEventListener('submit', ev => { ev.preventDefault(); startFromForm(); });
  $('open-setup').addEventListener('click', openSetup);
  $('open-rules').addEventListener('click', () => $('rules-dialog').showModal());
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.toggle !== undefined) {
      const show = !visible[d.toggle];
      visible.fill(false);  // one hand at a time
      visible[d.toggle] = show;
      render();
    } else if (d.c !== undefined) onCardClick(Number(d.p), d.c);
    else if (d.partner) choosePartner(d.partner);
    else if (d.ring) chooseRing(d.ring === '1');
    else if (d.pick) pick(d.pick);
    else if (d.lang) switchLang(d.lang);
    else if (d.action === 'new') openSetup();
    else if (d.action === 'close') b.closest('dialog').close();
  });
  startRandom();
}

init();
