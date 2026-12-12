import { STACK_MAX, STATE_KEYS, SLOT } from "./config.js";

const ID_PATTERN = /^[a-z0-9_.\-]+:[a-z0-9_.\-]+$/i;

function defaultInventory() {
  const inv = new Array(SLOT.TOTAL).fill(null);
  return inv;
}

function sanitizeSlot(entry) {
  if (entry === null || entry === undefined) return null;
  if (typeof entry !== "object") return null;
  const id = typeof entry.i === "string" ? entry.i : "";
  const n = typeof entry.n === "number" ? Math.floor(entry.n) : 0;
  if (!ID_PATTERN.test(id) || n <= 0 || n > STACK_MAX) return null;
  return { i: id, n };
}

export function sanitizeInventory(raw) {
  if (!Array.isArray(raw)) return defaultInventory();
  const inv = defaultInventory();
  for (let i = 0; i < Math.min(raw.length, SLOT.TOTAL); i++) {
    inv[i] = sanitizeSlot(raw[i]);
  }
  return inv;
}

function readNumber(block, key) {
  const v = block.getDynamicProperty(key);
  if (typeof v !== "number" || !isFinite(v) || v < 0) return 0;
  return Math.floor(v);
}

export function loadState(block) {
  let inv = defaultInventory();
  const rawInv = block.getDynamicProperty(STATE_KEYS.INV);
  if (typeof rawInv === "string") {
    try {
      inv = sanitizeInventory(JSON.parse(rawInv));
    } catch {
      inv = defaultInventory();
    }
  }
  return {
    inv,
    lit: block.getDynamicProperty(STATE_KEYS.LIT) === true,
    fuel: readNumber(block, STATE_KEYS.FUEL),
    fuelMax: readNumber(block, STATE_KEYS.FUEL_MAX),
    prog: readNumber(block, STATE_KEYS.PROG),
    progMax: readNumber(block, STATE_KEYS.PROG_MAX),
    cc: readNumber(block, STATE_KEYS.CHARCOAL_ACC),
  };
}

export function saveState(block, st) {
  block.setDynamicProperty(STATE_KEYS.INV, JSON.stringify(st.inv));
  block.setDynamicProperty(STATE_KEYS.LIT, st.lit === true);
  block.setDynamicProperty(STATE_KEYS.FUEL, Math.max(0, Math.floor(st.fuel)));
  block.setDynamicProperty(STATE_KEYS.FUEL_MAX, Math.max(0, Math.floor(st.fuelMax)));
  block.setDynamicProperty(STATE_KEYS.PROG, Math.max(0, Math.floor(st.prog)));
  block.setDynamicProperty(STATE_KEYS.PROG_MAX, Math.max(0, Math.floor(st.progMax)));
  block.setDynamicProperty(STATE_KEYS.CHARCOAL_ACC, Math.max(0, Math.floor(st.cc)));
}

export function clearState(block) {
  for (const key of Object.values(STATE_KEYS)) {
    try {
      block.setDynamicProperty(key, undefined);
    } catch {
      // property may already be gone with the destroyed block
    }
  }
}
