import { world, system, ItemStack } from "@minecraft/server";
import "./scripts/main.js";
import * as actions from "./scripts/actions.js";
import { tickFurnace, dropContents, FURNACE_ID } from "./scripts/logic.js";
import { loadState } from "./scripts/state.js";

let failures = 0;
function check(name, cond, detail = "") {
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures++;
    console.log(`FAIL  ${name} ${detail}`);
  }
}

class Dimension {
  constructor() {
    this.items = [];
    this.sounds = [];
    this.particles = [];
  }
  spawnItem(stack, loc) { this.items.push(stack); }
  playSound(id, loc, opts) { this.sounds.push(id); }
  spawnParticle(id, loc) { this.particles.push(id); }
  getBlock() { return null; }
}

class Container {
  constructor(slots) { this.slots = slots; this.size = slots.length; }
  getItem(i) {
    const s = this.slots[i];
    return s ? new ItemStack(s.typeId, s.amount) : undefined;
  }
  setItem(i, stack) { this.slots[i] = stack ? { typeId: stack.typeId, amount: stack.amount } : undefined; }
  get emptySlotsCount() { return this.slots.filter((s) => !s).length; }
}

class Player {
  constructor(slots) {
    this.container = new Container(slots);
    this.messages = [];
  }
  getComponent(id) {
    if (id === "minecraft:inventory") return { container: this.container };
    return undefined;
  }
  get onScreenDisplay() {
    const self = this;
    return { setActionBar(m) { self.messages.push(m); } };
  }
}

class Block {
  constructor(x, y, z) {
    this.typeId = FURNACE_ID;
    this.location = { x, y, z };
    this.dimension = new Dimension();
    this.isValid = true;
    this.props = new Map();
  }
  getDynamicProperty(k) { return this.props.get(k); }
  setDynamicProperty(k, v) {
    if (v === undefined) this.props.delete(k);
    else this.props.set(k, v);
  }
  setParameter(name, value) {
    if (name === "rust:lit") this.props.set("__litParam", value);
  }
  getParameter(name) {
    if (name === "minecraft:cardinal_direction") return "north";
    return undefined;
  }
}

function runTicks(block, n) {
  for (let i = 0; i < n; i++) {
    system.currentTick++;
    tickFurnace(block);
  }
}

function invOf(block) { return loadState(block).inv; }
function countType(block, typeId) {
  return invOf(block).filter((s) => s && s.i === typeId).reduce((a, s) => a + s.n, 0);
}

// register component the way main.js does
let comp = null;
globalThis.__worldLoadCb({ blockComponentRegistry: { registerCustomComponent(n, c) { comp = c; } } });
check("component registered", comp !== null);

// ---- Scenario 1: full smelt run ----
{
  const block = new Block(10, 64, 10);
  const player = new Player(new Array(36).fill(undefined));
  player.container.slots[0] = { typeId: "minecraft:iron_ore", amount: 64 };
  player.container.slots[1] = { typeId: "minecraft:oak_log", amount: 64 };

  actions.depositOres(player, block);
  actions.depositFuel(player, block);
  let st = loadState(block);
  check("ore deposited", st.inv[1] && st.inv[1].i === "minecraft:iron_ore" && st.inv[1].n === 64);
  check("fuel deposited", st.inv[0] && st.inv[0].i === "minecraft:oak_log" && st.inv[0].n === 64);

  actions.toggleLit(player, block);
  st = loadState(block);
  check("lit after ignite", st.lit === true && block.props.get("__litParam") === true);

  // wood fuel = 1200 ticks; smelt 3 ore per 200 ticks
  runTicks(block, 1000);
  st = loadState(block);
  const ingots = countType(block, "minecraft:iron_ingot");
  const charcoal = countType(block, "minecraft:charcoal");
  const oreLeft = st.inv[1] ? st.inv[1].n : 0;
  check("smelted 15 ingots in 1000 ticks", ingots === 15, `got ${ingots}`);
  check("no duplication: ore conserved", 64 - oreLeft === ingots, `consumed ${64 - oreLeft}, produced ${ingots}`);
  check("charcoal accumulator tracking wood", loadState(block).cc === 1, `cc ${loadState(block).cc}`);
  check("fuel burning", st.fuel > 0 || st.inv[0] !== null);
  check("smoke particles spawned", block.dimension.particles.length > 0);

  // run until ore exhausted (64 ore / 3 per 200 ticks = ~4267 ticks)
  runTicks(block, 4400);
  const ingots2 = countType(block, "minecraft:iron_ingot");
  check("all 64 ore smelted", ingots2 === 64, `got ${ingots2}`);
  const cc2 = countType(block, "minecraft:charcoal");
  check("charcoal batch produced (3 per 4 wood)", cc2 === 3, `got ${cc2}`);
  check("output slots hold everything", JSON.stringify(invOf(block).slice(2, 7).filter(Boolean).map((s) => `${s.i}:${s.n}`)) === JSON.stringify(["minecraft:iron_ingot:64", "minecraft:charcoal:3"]), JSON.stringify(invOf(block)));
}

// ---- Scenario 2: stall when output full (no item loss, no duplication) ----
{
  const block = new Block(0, 64, 0);
  const player = new Player(new Array(36).fill(undefined));
  player.container.slots[0] = { typeId: "minecraft:iron_ore", amount: 64 };
  player.container.slots[1] = { typeId: "minecraft:oak_log", amount: 64 };
  actions.depositOres(player, block);
  actions.depositFuel(player, block);
  // pre-fill outputs with 320 iron ingots (full)
  const st0 = loadState(block);
  st0.inv[2] = { i: "minecraft:iron_ingot", n: 64 };
  st0.inv[3] = { i: "minecraft:iron_ingot", n: 64 };
  st0.inv[4] = { i: "minecraft:iron_ingot", n: 64 };
  st0.inv[5] = { i: "minecraft:iron_ingot", n: 64 };
  st0.inv[6] = { i: "minecraft:iron_ingot", n: 64 };
  block.setDynamicProperty("rf:inv", JSON.stringify(st0.inv));
  actions.toggleLit(player, block);
  const fuelBefore = loadState(block).inv[0]?.n ?? 0;
  runTicks(block, 600);
  const st = loadState(block);
  const totalIngots = countType(block, "minecraft:iron_ingot");
  check("stalled: no extra ingots beyond capacity", totalIngots === 320, `got ${totalIngots}`);
  check("stalled: ore not consumed", (st.inv[1]?.n ?? 0) === 64, `input ${st.inv[1]?.n}`);
  check("stalled: fuel not consumed (no charcoal space)", (st.inv[0]?.n ?? 0) === fuelBefore, `fuel ${st.inv[0]?.n} vs ${fuelBefore}`);

  // free space -> resumes
  actions.takeAllOutputs(player, block);
  const taken = player.container.slots.filter(Boolean).reduce((a, s) => a + (s.typeId === "minecraft:iron_ingot" ? s.amount : 0), 0);
  check("collect all took 320 ingots", taken === 320, `took ${taken}`);
  runTicks(block, 700);
  const produced = countType(block, "minecraft:iron_ingot") + player.container.slots.filter(Boolean).reduce((a, s) => a + (s.typeId === "minecraft:iron_ingot" ? s.amount : 0), 0);
  check("resumed smelting after space freed", produced >= 3, `total ${produced}`);
}

// ---- Scenario 3: sulfur smelts faster ----
{
  const block = new Block(5, 64, 5);
  const player = new Player(new Array(36).fill(undefined));
  player.container.slots[0] = { typeId: "rust:sulfur_ore", amount: 30 };
  player.container.slots[1] = { typeId: "minecraft:coal", amount: 2 };
  actions.depositOres(player, block);
  actions.depositFuel(player, block);
  actions.toggleLit(player, block);
  runTicks(block, 1000); // 30 ore / 3 per 100 ticks = 1000 ticks exactly
  const sulfur = countType(block, "rust:sulfur");
  const oreLeft = invOf(block)[1]?.n ?? 0;
  check("sulfur: 30 ore -> 30 sulfur in 1000 ticks", sulfur === 30 && oreLeft === 0, `sulfur ${sulfur}, left ${oreLeft}`);
  check("coal not converted to charcoal", countType(block, "minecraft:charcoal") === 0);
}

// ---- Scenario 4: persistence across world reload ----
{
  const block = new Block(7, 64, 7);
  const player = new Player(new Array(36).fill(undefined));
  player.container.slots[0] = { typeId: "minecraft:gold_ore", amount: 12 };
  player.container.slots[1] = { typeId: "minecraft:oak_log", amount: 10 };
  actions.depositOres(player, block);
  actions.depositFuel(player, block);
  actions.toggleLit(player, block);
  runTicks(block, 300);
  const saved = new Map(block.props);
  // world reload: fresh block object, same saved properties
  const block2 = new Block(7, 64, 7);
  block2.props = saved;
  const st2 = loadState(block2);
  check("state persists (lit)", st2.lit === true);
  check("state persists (ore)", (st2.inv[1]?.n ?? 0) < 12, `input ${st2.inv[1]?.n}`);
  runTicks(block2, 500);
  const gold = countType(block2, "minecraft:gold_ingot");
  check("smelting resumed after reload", gold > 0, `gold ${gold}`);
}

// ---- Scenario 5: break drops everything, no loss ----
{
  const block = new Block(3, 64, 3);
  const player = new Player(new Array(36).fill(undefined));
  player.container.slots[0] = { typeId: "minecraft:iron_ore", amount: 40 };
  player.container.slots[1] = { typeId: "minecraft:oak_log", amount: 5 };
  actions.depositOres(player, block);
  actions.depositFuel(player, block);
  actions.toggleLit(player, block);
  runTicks(block, 250);
  const before = JSON.stringify(loadState(block).inv);
  comp.onPlayerBreak({ block });
  const dropped = block.dimension.items;
  const droppedCounts = {};
  for (const it of dropped) droppedCounts[it.typeId] = (droppedCounts[it.typeId] ?? 0) + it.amount;
  const stBefore = JSON.parse(before);
  const expected = {};
  for (const s of stBefore) if (s) expected[s.i] = (expected[s.i] ?? 0) + s.n;
  check("break drops all stored items", JSON.stringify(droppedCounts) === JSON.stringify(expected), `${JSON.stringify(droppedCounts)} vs ${JSON.stringify(expected)}`);
  const after = loadState(block);
  check("state cleared after break", after.inv.every((s) => s === null) && !after.lit);
}

// ---- Scenario 6: ignite requires fuel ----
{
  const block = new Block(1, 64, 1);
  const player = new Player(new Array(36).fill(undefined));
  actions.toggleLit(player, block);
  check("cannot ignite without fuel", loadState(block).lit === false && player.messages.some((m) => m.includes("No fuel")));
}

// ---- Scenario 7: half take preserves counts exactly ----
{
  const block = new Block(2, 64, 2);
  const player = new Player(new Array(36).fill(undefined));
  const st = loadState(block);
  st.inv[2] = { i: "minecraft:iron_ingot", n: 33 };
  block.setDynamicProperty("rf:inv", JSON.stringify(st.inv));
  actions.takeFromSlot(player, block, 2, "half");
  const got = player.container.slots.filter(Boolean).reduce((a, s) => a + s.amount, 0);
  const left = loadState(block).inv[2];
  check("take half: 16 taken, 17 left", got === 16 && left.n === 17, `got ${got}, left ${left?.n}`);
  check("conservation", got + left.n === 33);
}

console.log(failures === 0 ? "\nALL SCENARIOS PASSED" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
