import { world, system, ItemStack } from "@minecraft/server";
import { loadState, saveState, clearState } from "./state.js";
import {
  SLOT,
  STACK_MAX,
  SMELT_BATCH,
  CHARCOAL,
  PARTICLES,
  SOUNDS,
  getSmeltRecord,
  getFuelTicks,
  isFuel,
  isWood,
} from "./config.js";

export const FURNACE_ID = "rust:furnace";

export function isBlockValid(block) {
  try {
    if (typeof block.isValid === "function") return block.isValid();
    return block.isValid === true;
  } catch {
    return false;
  }
}

function facingVector(block) {
  try {
    const dir = block.getParameter("minecraft:cardinal_direction");
    switch (dir) {
      case "north":
        return { x: 0, z: -1 };
      case "south":
        return { x: 0, z: 1 };
      case "west":
        return { x: -1, z: 0 };
      case "east":
        return { x: 1, z: 0 };
      default:
        return { x: 0, z: -1 };
    }
  } catch {
    return { x: 0, z: -1 };
  }
}

export function outputCapacityFor(st, typeId) {
  let space = 0;
  for (let s = SLOT.OUTPUT_START; s < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT; s++) {
    const slot = st.inv[s];
    if (!slot) space += STACK_MAX;
    else if (slot.i === typeId) space += STACK_MAX - slot.n;
  }
  return space;
}

export function produce(st, typeId, count) {
  let remaining = count;
  for (let pass = 0; pass < 2 && remaining > 0; pass++) {
    for (let s = SLOT.OUTPUT_START; s < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT && remaining > 0; s++) {
      const slot = st.inv[s];
      if (pass === 0) {
        if (slot && slot.i === typeId && slot.n < STACK_MAX) {
          const move = Math.min(STACK_MAX - slot.n, remaining);
          slot.n += move;
          remaining -= move;
        }
      } else if (!slot) {
        const move = Math.min(STACK_MAX, remaining);
        st.inv[s] = { i: typeId, n: move };
        remaining -= move;
      }
    }
  }
  return remaining;
}

export function setLitState(block, lit) {
  try {
    block.setParameter("rust:lit", lit === true);
  } catch {
    // parameter change should always be supported for custom states
  }
}

function spawnSmoke(block) {
  const f = facingVector(block);
  const loc = {
    x: block.location.x + 0.5 + f.x * 0.28,
    y: block.location.y + 1.12,
    z: block.location.z + 0.5 + f.z * 0.28,
  };
  try {
    block.dimension.spawnParticle(PARTICLES.SMOKE, loc);
  } catch {
    // particle missing: ignore, non-critical
  }
}

function spawnFlame(block) {
  const f = facingVector(block);
  const loc = {
    x: block.location.x + 0.5 + f.x * 0.42,
    y: block.location.y + 0.45,
    z: block.location.z + 0.5 + f.z * 0.42,
  };
  try {
    block.dimension.spawnParticle(PARTICLES.FLAME, loc);
  } catch {
    // particle missing: ignore, non-critical
  }
}

export function tickFurnace(block) {
  const st = loadState(block);
  if (!st.lit) return;

  let stalled = false;

  if (st.fuel <= 0) {
    const fuelSlot = st.inv[SLOT.FUEL];
    if (fuelSlot && isFuel(fuelSlot.i)) {
      const ticks = getFuelTicks(fuelSlot.i);
      const makesCharcoal = isWood(fuelSlot.i);
      const needCharcoalSpace = makesCharcoal ? CHARCOAL.YIELD : 0;
      if (outputCapacityFor(st, "minecraft:charcoal") < needCharcoalSpace) {
        stalled = true;
      } else {
        fuelSlot.n -= 1;
        if (fuelSlot.n <= 0) st.inv[SLOT.FUEL] = null;
        st.fuel = ticks;
        st.fuelMax = ticks;
        if (makesCharcoal) {
          st.cc += CHARCOAL.PER_WOOD;
          if (st.cc >= CHARCOAL.WOOD_PER_BATCH) {
            st.cc -= CHARCOAL.WOOD_PER_BATCH;
            produce(st, "minecraft:charcoal", CHARCOAL.YIELD);
          }
        }
      }
    } else {
      st.lit = false;
      st.prog = 0;
      st.progMax = 0;
      setLitState(block, false);
      try {
        block.dimension.playSound(SOUNDS.EXTINGUISH, block.location, { volume: 0.5 });
      } catch {
        // sound missing: ignore
      }
      saveState(block, st);
      return;
    }
  }

  if (st.fuel > 0) {
    st.fuel -= 1;
    const input = st.inv[SLOT.INPUT];
    const rec = input ? getSmeltRecord(input.i) : null;
    if (rec) {
      if (st.progMax !== rec.time) {
        st.progMax = rec.time;
        st.prog = 0;
      }
      const batch = Math.min(SMELT_BATCH, input.n);
      if (outputCapacityFor(st, rec.out) >= batch) {
        st.prog += 1;
        if (st.prog >= st.progMax) {
          st.prog = 0;
          input.n -= batch;
          if (input.n <= 0) st.inv[SLOT.INPUT] = null;
          produce(st, rec.out, batch);
        }
      } else {
        stalled = true;
      }
    } else {
      st.prog = 0;
      st.progMax = 0;
    }
  }

  saveState(block, st);

  const t = system.currentTick;
  if (t % 8 === 0) spawnSmoke(block);
  if (!stalled && t % 30 === 0 && Math.random() < 0.5) spawnFlame(block);
  if (t % 110 === 0 && Math.random() < 0.5) {
    try {
      block.dimension.playSound(SOUNDS.CRACKLE, block.location, { volume: 0.3, pitch: 0.85 });
    } catch {
      // sound missing: ignore
    }
  }
}

export function dropContents(block) {
  const st = loadState(block);
  const center = {
    x: block.location.x + 0.5,
    y: block.location.y + 0.6,
    z: block.location.z + 0.5,
  };
  for (const slot of st.inv) {
    if (!slot) continue;
    try {
      block.dimension.spawnItem(new ItemStack(slot.i, slot.n), center);
    } catch {
      // item type may be unavailable; never crash the break event
    }
  }
  clearState(block);
}
