// state.js — game state, item catalogue, objective chain and staged hints.
// The whole escape is one chain of causes: every object found answers a lock,
// a machine or a clue somewhere else in the room, so nothing is decoration only.

export const ITEMS = {
  screwdriver: { name: "Screwdriver", icon: "driver", blurb: "Flat-head, warm from the desk drawer." },
  note:        { name: "Keeper's Note", icon: "note", blurb: "\"When the hands kiss nine, the painting keeps no secret.\"" },
  brassKey:    { name: "Brass Key", icon: "key", blurb: "Small, green at the teeth. Fits a cabinet, not a door." },
  fuse:        { name: "Glass Fuse", icon: "fuse", blurb: "Unbroken filament. The generator is missing exactly this." },
  oil:         { name: "Oil Can", icon: "oil", blurb: "Machine oil, still half full." },
  crank:       { name: "Iron Crank", icon: "crank", blurb: "Square socket. Something in here wants turning." },
  ironKey:     { name: "Iron Key", icon: "key", blurb: "Heavy and cold from the fountain basin. A padlock key." },
  gear:        { name: "Brass Gear", icon: "gear", blurb: "Twelve teeth, one stamped with a tiny sun." },
  prism:       { name: "Glass Prism", icon: "prism", blurb: "It splits lamplight into a patient rainbow." },
};

export function freshState() {
  return {
    screen: "title",            // title | room | escaped
    panel: null,                // null | keypad | clock | dial | examine
    examine: null,              // {title, lines:[...]}
    inventory: [],              // item ids, in pickup order
    selected: null,             // selected inventory item id
    flags: {
      drawer: false, rug: false, cabinet: false, vent: false,
      oiled: false, drained: false, fountainLoot: false,
      fuseIn: false, power: false, clockNine: false, prism: false,
      prismPlaced: false, codeSeen: false,
      lockChain: false, lockKeypad: false, gearIn: false, lockDial: false,
      doorOpen: false,
    },
    clockHour: 4,               // grandfather clock starts at four
    keypadEntry: "",
    dialRings: [1, 2, 0],       // symbol indices; answer is SUN MOON STAR = 0,1,2
    message: "The glasshouse door has three locks. Search the room.",
    messageAt: 0,
    startedAt: 0, elapsed: 0, finishedAt: 0,
    moves: 0, hintsUsed: 0, score: 1000,
    lastProgressAt: 0, stallHint: false,
    hover: null, shake: 0, flash: 0, muted: false,
    particles: [],
  };
}

// The objective ladder, in the order a first-time player can work it out.
// `done` reads flags; `hint` is the staged nudge shown only when asked or stalled.
export const OBJECTIVES = [
  { id: "drawer",  text: "Search the desk drawer",            done: f => f.drawer,
    hint: "The writing desk, lower left. Its drawer is not locked — click it." },
  { id: "rug",     text: "Something glints under the rug",    done: f => f.rug,
    hint: "A brass glint under the rug's curled corner, bottom centre. Lift it." },
  { id: "cabinet", text: "Open the seed cabinet",             done: f => f.cabinet,
    hint: "The brass key fits the green seed cabinet beside the desk." },
  { id: "vent",    text: "Unscrew the wall vent",             done: f => f.vent,
    hint: "Four screws on the vent above the cabinet. You carry a screwdriver." },
  { id: "drain",   text: "Oil and turn the fountain valve",   done: f => f.drained,
    hint: "Oil the rusted valve wheel on the fountain, then turn it. The basin hides things." },
  { id: "power",   text: "Wake the generator",                done: f => f.power,
    hint: "Fuse into the generator at far right, crank onto its shaft, then turn the crank." },
  { id: "clock",   text: "Make the clock strike nine",        done: f => f.clockNine,
    hint: "The keeper's note: hands kiss nine. Open the clock face and set the hour to 9." },
  { id: "prism",   text: "Split the lamplight",               done: f => f.codeSeen,
    hint: "Mount the prism on the telescope stand. Powered lamplight will write the code." },
  { id: "locks",   text: "Open the three door locks",         done: f => f.lockChain && f.lockKeypad && f.lockDial,
    hint: "Iron key for the chain, the projected code for the keypad, gear + SUN MOON STAR for the dial." },
  { id: "escape",  text: "Walk out into the dawn",            done: f => f.doorOpen,
    hint: "All three locks are open. Click the door." },
];

export function currentObjective(state) {
  return OBJECTIVES.find(o => !o.done(state.flags)) || OBJECTIVES[OBJECTIVES.length - 1];
}
export function locksOpen(state) {
  const f = state.flags;
  return (f.lockChain ? 1 : 0) + (f.lockKeypad ? 1 : 0) + (f.lockDial ? 1 : 0);
}
export function has(state, item) { return state.inventory.includes(item); }
export function give(state, item) { if (!has(state, item)) state.inventory.push(item); }
