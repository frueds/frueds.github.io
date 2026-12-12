import {
  SLOT,
  STACK_MAX,
  SOUNDS,
  isFuel,
  isSmeltable,
  itemDisplayName,
} from "./config.js";
import { loadState, saveState } from "./state.js";
import { addItemById, playerInventory, spaceFor } from "./transfers.js";
import { isBlockValid, setLitState } from "./logic.js";

function actionBar(player, message) {
  try {
    player.onScreenDisplay.setActionBar(message);
  } catch {
    // onScreenDisplay unavailable: ignore
  }
}

export function toggleLit(player, block) {
  if (!isBlockValid(block)) return;
  const st = loadState(block);
  if (st.lit) {
    st.lit = false;
    setLitState(block, false);
    try {
      block.dimension.playSound(SOUNDS.EXTINGUISH, block.location, { volume: 0.5 });
    } catch {
      // ignore missing sound
    }
    actionBar(player, "Furnace extinguished");
  } else {
    const fuelSlot = st.inv[SLOT.FUEL];
    if (st.fuel <= 0 && !(fuelSlot && isFuel(fuelSlot.i))) {
      actionBar(player, "No fuel — add wood or coal");
      return;
    }
    st.lit = true;
    setLitState(block, true);
    try {
      block.dimension.playSound(SOUNDS.IGNITE, block.location, { volume: 0.6 });
    } catch {
      // ignore missing sound
    }
    actionBar(player, "Furnace ignited");
  }
  saveState(block, st);
}

function playerCountOfType(container, typeId) {
  let count = 0;
  for (let i = 0; i < container.size; i++) {
    const it = container.getItem(i);
    if (it && it.typeId === typeId) count += it.amount;
  }
  return count;
}

function moveType(player, st, typeId, slotIndex, limit) {
  const container = playerInventory(player);
  if (!container) return 0;
  const current = st.inv[slotIndex] ? st.inv[slotIndex].n : 0;
  const space = STACK_MAX - current;
  let want = Math.min(limit, space);
  if (want <= 0) return 0;

  let remaining = want;
  for (let i = 0; i < container.size && remaining > 0; i++) {
    const it = container.getItem(i);
    if (!it || it.typeId !== typeId) continue;
    const move = Math.min(it.amount, remaining);
    it.amount -= move;
    remaining -= move;
    if (it.amount > 0) {
      container.setItem(i, it);
    } else {
      try {
        container.setItem(i, undefined);
      } catch {
        // slot clearing unsupported: leave the empty stack in place
        container.setItem(i, it);
      }
    }
  }
  const moved = want - remaining;
  if (moved > 0) {
    if (st.inv[slotIndex]) st.inv[slotIndex].n += moved;
    else st.inv[slotIndex] = { i: typeId, n: moved };
  }
  return moved;
}

export function depositOres(player, block) {
  if (!isBlockValid(block)) return;
  const container = playerInventory(player);
  if (!container) return;
  const st = loadState(block);
  const input = st.inv[SLOT.INPUT];
  let moved = 0;

  if (input) {
    if (!isSmeltable(input.i)) {
      actionBar(player, "Input slot blocked");
      return;
    }
    moved = moveType(player, st, input.i, SLOT.INPUT, STACK_MAX);
  } else {
    for (let i = 0; i < container.size; i++) {
      const it = container.getItem(i);
      if (it && isSmeltable(it.typeId)) {
        moved = moveType(player, st, it.typeId, SLOT.INPUT, STACK_MAX);
        break;
      }
    }
  }
  saveState(block, st);
  actionBar(player, moved > 0 ? `Deposited ${moved} ore` : "No matching ore to deposit");
}

export function depositFuel(player, block) {
  if (!isBlockValid(block)) return;
  const container = playerInventory(player);
  if (!container) return;
  const st = loadState(block);
  const fuel = st.inv[SLOT.FUEL];
  let moved = 0;

  if (fuel) {
    if (!isFuel(fuel.i)) {
      actionBar(player, "Fuel slot blocked");
      return;
    }
    moved = moveType(player, st, fuel.i, SLOT.FUEL, STACK_MAX);
  } else {
    for (let i = 0; i < container.size; i++) {
      const it = container.getItem(i);
      if (it && isFuel(it.typeId)) {
        moved = moveType(player, st, it.typeId, SLOT.FUEL, STACK_MAX);
        break;
      }
    }
  }
  saveState(block, st);
  actionBar(player, moved > 0 ? `Deposited ${moved} fuel` : "No fuel to deposit");
}

export function depositIntoSlot(player, block, slotIndex, mode) {
  if (!isBlockValid(block)) return;
  const st = loadState(block);
  const slot = st.inv[slotIndex];
  if (!slot) {
    actionBar(player, "Slot empty — use DEPOSIT ORES / DEPOSIT FUEL");
    return;
  }
  const container = playerInventory(player);
  const available = container ? playerCountOfType(container, slot.i) : 0;
  const limit = mode === "half" ? Math.floor(available / 2) : available;
  const moved = moveType(player, st, slot.i, slotIndex, limit);
  saveState(block, st);
  actionBar(player, moved > 0 ? `Deposited ${moved} ${itemDisplayName(slot.i)}` : "Nothing to deposit");
}

export function takeFromSlot(player, block, slotIndex, mode) {
  if (!isBlockValid(block)) return;
  const container = playerInventory(player);
  if (!container) return;
  const st = loadState(block);
  const slot = st.inv[slotIndex];
  if (!slot) {
    actionBar(player, "Slot is empty");
    return;
  }
  let want = slot.n;
  if (mode === "half") want = Math.floor(slot.n / 2);
  if (want <= 0) {
    actionBar(player, "Nothing to take");
    return;
  }
  const space = spaceFor(container, slot.i);
  const move = Math.min(want, space);
  if (move <= 0) {
    actionBar(player, "Inventory full");
    return;
  }
  const leftover = addItemById(container, slot.i, move);
  const taken = move - leftover;
  slot.n -= taken;
  if (slot.n <= 0) st.inv[slotIndex] = null;
  saveState(block, st);
  actionBar(player, `Took ${taken} ${itemDisplayName(slot.i)}`);
}

export function takeAllOutputs(player, block) {
  if (!isBlockValid(block)) return;
  const container = playerInventory(player);
  if (!container) return;
  const st = loadState(block);
  let total = 0;
  for (let s = SLOT.OUTPUT_START; s < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT; s++) {
    const slot = st.inv[s];
    if (!slot) continue;
    const space = spaceFor(container, slot.i);
    if (space <= 0) continue;
    const move = Math.min(slot.n, space);
    const leftover = addItemById(container, slot.i, move);
    const taken = move - leftover;
    slot.n -= taken;
    total += taken;
    if (slot.n <= 0) st.inv[s] = null;
  }
  saveState(block, st);
  actionBar(player, total > 0 ? `Collected ${total} items` : "Output empty or inventory full");
}
