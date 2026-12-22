// puzzles.js — what every clickable thing in the room does.
// Rules of the chain: a selected inventory item is "used on" the clicked object;
// clicking with nothing selected searches or operates the object itself.
// Every success moves the objective ladder; every refusal says why, in-fiction.

import { ITEMS, give, has, locksOpen } from "./state.js";
import { sfx } from "./audio.js";

export const KEYPAD_CODE = "4729";
export const DIAL_ANSWER = [0, 1, 2];           // SUN, MOON, STAR — painted above the door
export const DIAL_SYMBOLS = ["SUN", "MOON", "STAR", "LEAF"];

function say(state, text) { state.message = text; state.messageAt = performance.now(); }
function progress(state, text, sound) {
  say(state, text);
  state.lastProgressAt = performance.now();
  state.stallHint = false;
  state.score += 60;
  if (sound) sound(state);
}
function refuse(state, text) { say(state, text); state.shake = 6; sfx.denied(state); }
function examine(state, title, lines) {
  state.panel = "examine"; state.examine = { title, lines }; sfx.click(state);
}
export function sparkle(state, x, y, colour = "#ffd977", n = 22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 2.2;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      life: 1, decay: 0.012 + Math.random() * 0.02, colour, size: 2 + Math.random() * 3 });
  }
}

// Hotspot rectangles in canvas coordinates (1280x720). Order is click priority.
export const HOTSPOTS = [
  { id: "keypad",    label: "Keypad lock",        x: 1052, y: 300, w: 96,  h: 150 },
  { id: "chain",     label: "Chained padlock",    x: 852,  y: 330, w: 86,  h: 120 },
  { id: "dial",      label: "Symbol dial",        x: 928,  y: 300, w: 112, h: 140 },
  { id: "door",      label: "Glasshouse door",    x: 884,  y: 140, w: 160, h: 420 },
  { id: "clock",     label: "Grandfather clock",  x: 66,   y: 120, w: 118, h: 440 },
  { id: "painting",  label: "Painting: Sun Moon Star", x: 286, y: 138, w: 196, h: 150 },
  { id: "desk",      label: "Writing desk drawer", x: 224, y: 428, w: 214, h: 132 },
  { id: "cabinet",   label: "Seed cabinet",       x: 452,  y: 356, w: 112, h: 204 },
  { id: "vent",      label: "Wall vent",          x: 452,  y: 238, w: 112, h: 92 },
  { id: "fountain",  label: "Fountain basin",     x: 584,  y: 448, w: 196, h: 122 },
  { id: "valve",     label: "Valve wheel",        x: 756,  y: 470, w: 66,  h: 66 },
  { id: "telescope", label: "Telescope stand",    x: 812,  y: 356, w: 84,  h: 150 },
  { id: "generator", label: "Generator",          x: 1162, y: 392, w: 104, h: 168 },
  { id: "rug",       label: "Curled rug corner",  x: 470,  y: 566, w: 300, h: 54 },
  { id: "plants",    label: "Night-blooming plants", x: 120, y: 470, w: 96, h: 96 },
  { id: "window",    label: "Stained-glass rose", x: 596,  y: 120, w: 168, h: 168 },
];

export function useHotspot(state, id) {
  const f = state.flags, sel = state.selected;
  state.moves++;
  switch (id) {
    case "desk":
      if (!f.drawer) {
        f.drawer = true; give(state, "screwdriver"); give(state, "note");
        sparkle(state, 330, 470);
        progress(state, "Drawer: a screwdriver and the keeper's note — \"When the hands kiss nine…\"", sfx.pickup);
      } else examine(state, "Writing desk", ["Seed packets, twine, a stub of pencil.", "Nothing else the door would respect."]);
      break;

    case "rug":
      if (!f.rug) {
        f.rug = true; give(state, "brassKey"); sparkle(state, 620, 588);
        progress(state, "Under the rug's curled corner: a small brass key, hidden in plain sight.", sfx.pickup);
      } else say(state, "Just dust and a pressed fern under the rug now.");
      break;

    case "cabinet":
      if (f.cabinet) { examine(state, "Seed cabinet", ["Empty seed drawers, labelled in fading ink:", "MOONFLOWER · NIGHT PHLOX · GLASS FERN"]); break; }
      if (sel === "brassKey" || has(state, "brassKey")) {
        f.cabinet = true; give(state, "fuse"); give(state, "oil"); state.selected = null;
        sparkle(state, 508, 450);
        progress(state, "Brass key turns. Inside: a glass fuse and a can of machine oil.", sfx.unlock);
      } else refuse(state, "Locked. A small brass keyhole — the key is somewhere in this room.");
      break;

    case "vent":
      if (f.vent) { say(state, "The vent hangs open. Nothing left behind the grille."); break; }
      if (sel === "screwdriver" || has(state, "screwdriver")) {
        f.vent = true; give(state, "crank"); state.selected = null;
        sparkle(state, 508, 284);
        progress(state, "Four screws out. Behind the vent: an iron crank, hidden by the keeper.", sfx.clink);
      } else refuse(state, "Screwed shut with four flat-head screws. You need a screwdriver.");
      break;

    case "valve":
      if (f.drained) { say(state, "The valve spins freely now. The fountain is dry."); break; }
      if (!f.oiled) {
        if (sel === "oil" || has(state, "oil")) {
          f.oiled = true; state.selected = null;
          progress(state, "Oil worked into the rust. The valve wheel gives a grudging quarter-turn…", sfx.clink);
        } else refuse(state, "Rusted solid. It wants oil before it wants strength.");
      } else {
        f.drained = true; sfx.water(state);
        progress(state, "The valve turns! Fountain water spirals away — something iron glints in the basin.", null);
      }
      break;

    case "fountain":
      if (!f.drained) examine(state, "Fountain", ["Black water, lily pads, a drowned moon.", "Something heavy rests under the surface, out of reach."]);
      else if (!f.fountainLoot) {
        f.fountainLoot = true; give(state, "ironKey"); give(state, "gear");
        sparkle(state, 682, 520, "#9fe8ff");
        progress(state, "In the drained basin: a heavy iron key and a brass gear stamped with a sun.", sfx.pickup);
      } else say(state, "Wet leaves and one brave snail. The basin has given up its secrets.");
      break;

    case "generator":
      if (f.power) { say(state, "The generator hums. String lights, keypad and lamp all drink from it."); break; }
      if (!f.fuseIn) {
        if (sel === "fuse" || has(state, "fuse")) {
          f.fuseIn = true; state.selected = null;
          progress(state, "Fuse seated with a soft click. Now the crank shaft wants turning.", sfx.clink);
        } else refuse(state, "Dead. An empty fuse socket stares at you, and a square crank shaft beside it.");
      } else if (sel === "crank" || has(state, "crank")) {
        f.power = true; state.selected = null; state.flash = 1;
        sfx.crank(state); sfx.startHum(state);
        sparkle(state, 1214, 440, "#ffe9a3", 34);
        progress(state, "Crank, cough, ROAR — power! String lights bloom and the keypad wakes.", null);
      } else refuse(state, "Fused but still. It needs a crank on the square shaft.");
      break;

    case "clock":
      state.panel = "clock"; sfx.wood(state);
      break;

    case "painting":
      if (f.clockNine && !f.prism) {
        f.prism = true; give(state, "prism"); sparkle(state, 384, 210, "#c9b8ff");
        progress(state, "The painting swung open at the ninth bell. Inside its frame: a glass prism.", sfx.pickup);
      } else examine(state, "Painting — \"The Keeper's Order\"", [
        "A sun, a moon and a star, painted over the glasshouse door.",
        "Underneath, in gold leaf: FIRST THE SUN · THEN THE MOON · LAST THE STAR",
        f.clockNine ? "The frame hangs open, its secret taken." : "The frame is flush to the wall. Something must release it.",
      ]);
      break;

    case "telescope":
      if (f.codeSeen) { say(state, "The prism still throws 4 · 7 · 2 · 9 across the floor tiles."); break; }
      if (sel === "prism" || has(state, "prism")) {
        if (!f.power) { refuse(state, "Prism mounted — but the lamp is dead. No light, no rainbow, no code."); break; }
        f.prismPlaced = true; f.codeSeen = true; state.selected = null; state.flash = 0.7;
        sparkle(state, 700, 470, "#ffb3e2", 36); sfx.chime(state);
        progress(state, "Lamplight splits through the prism and writes on the tiles: 4 · 7 · 2 · 9", null);
      } else examine(state, "Telescope stand", ["A brass telescope aimed at the stained-glass rose.", "Its side mount is shaped to hold a prism, not an eyepiece."]);
      break;

    case "window":
      examine(state, "Stained-glass rose", [
        "Petals of amber, violet and bottle-green.",
        f.codeSeen ? "Four petals burn brighter than the rest: 4 · 7 · 2 · 9." : "Some petals look newer than others, as if replaced on purpose.",
      ]);
      break;

    case "plants":
      examine(state, "Night-blooming plants", ["Moonflowers open as you watch, pale as paper lanterns.", "A label reads: \"They open for whoever is patient.\""]);
      break;

    case "chain":
      if (f.lockChain) { say(state, "The chain hangs slack. One lock down."); break; }
      if (sel === "ironKey" || has(state, "ironKey")) {
        f.lockChain = true; state.selected = null;
        sparkle(state, 895, 390, "#ffd977", 30);
        progress(state, `Iron key, deep clunk — CHAIN LOCK OPEN (${locksOpen(state)} of 3).`, sfx.unlock);
      } else refuse(state, "A chained padlock, iron and serious. Its key is heavy, cold and wet somewhere.");
      break;

    case "keypad":
      if (f.lockKeypad) { say(state, "Keypad glows green: KEYPAD LOCK OPEN."); break; }
      if (!f.power) { refuse(state, "The keypad is dark. No power, no numbers, no mercy."); break; }
      state.panel = "keypad"; state.keypadEntry = ""; sfx.beep(state, 3);
      break;

    case "dial":
      if (f.lockDial) { say(state, "The symbol dial rests at SUN · MOON · STAR. Open."); break; }
      if (!f.gearIn) {
        if (sel === "gear" || has(state, "gear")) {
          f.gearIn = true; state.selected = null;
          progress(state, "Brass gear seats into the dial with a satisfying mesh. The rings can turn now.", sfx.clink);
          state.panel = "dial";
        } else refuse(state, "Three symbol rings, but the dial's heart is missing a gear. It cannot turn.");
      } else state.panel = "dial";
      break;

    case "door":
      if (locksOpen(state) < 3) {
        refuse(state, `The door holds. ${locksOpen(state)} of 3 locks open — chain, keypad and symbol dial.`);
      } else {
        f.doorOpen = true; state.screen = "escaped";
        state.finishedAt = performance.now();
        state.score += Math.max(0, 600 - Math.floor(state.elapsed));
        sfx.escape(state);
      }
      break;
  }
}

export function pressKeypad(state, digit) {
  if (digit === "C") { state.keypadEntry = ""; sfx.beep(state, 1); return; }
  if (digit === "E") {
    if (state.keypadEntry === KEYPAD_CODE) {
      state.flags.lockKeypad = true; state.panel = null;
      sparkle(state, 1100, 370, "#8dffb0", 32);
      progress(state, `4-7-2-9 accepted — KEYPAD LOCK OPEN (${locksOpen(state)} of 3).`, sfx.unlock);
    } else {
      state.keypadEntry = ""; refuse(state, "Wrong code. The keypad buzzes, unimpressed. The room itself knows the numbers.");
    }
    return;
  }
  if (state.keypadEntry.length < 4) { state.keypadEntry += digit; sfx.beep(state, Number(digit)); }
}

export function turnClock(state, delta) {
  state.clockHour = ((state.clockHour - 1 + delta + 12) % 12) + 1;
  sfx.wood(state);
  if (state.clockHour === 9 && !state.flags.clockNine) {
    state.flags.clockNine = true; state.panel = null; state.flash = 0.8;
    sfx.bell(state); sparkle(state, 384, 210, "#ffd977", 30);
    progress(state, "NINE. The bell tolls and, across the room, the painting clicks open…", null);
  } else if (state.clockHour === 9) say(state, "Nine again. The painting already gave up its secret.");
}

export function turnDialRing(state, ring) {
  state.dialRings[ring] = (state.dialRings[ring] + 1) % DIAL_SYMBOLS.length;
  sfx.clink(state);
  const names = state.dialRings.map(i => DIAL_SYMBOLS[i]).join(" · ");
  if (state.dialRings.every((v, i) => v === DIAL_ANSWER[i])) {
    state.flags.lockDial = true; state.panel = null;
    sparkle(state, 984, 370, "#ffd977", 34);
    progress(state, `${names} — the dial surrenders. SYMBOL LOCK OPEN (${locksOpen(state)} of 3).`, sfx.unlock);
  } else say(state, `Dial reads ${names}. The painting remembers the true order.`);
}

export function itemBlurb(id) { return ITEMS[id] ? `${ITEMS[id].name} — ${ITEMS[id].blurb}` : ""; }
