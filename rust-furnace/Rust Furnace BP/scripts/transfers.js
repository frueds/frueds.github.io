import { ItemStack } from "@minecraft/server";
import { STACK_MAX } from "./config.js";

export function getStackSize(itemStack) {
  const max = itemStack?.maxAmount;
  return typeof max === "number" && max > 0 ? max : STACK_MAX;
}

export function makeStack(typeId, amount) {
  return new ItemStack(typeId, amount);
}

export function spaceFor(container, typeId) {
  if (!container) return 0;
  let space = 0;
  for (let i = 0; i < container.size; i++) {
    const it = container.getItem(i);
    if (!it) {
      space += STACK_MAX;
    } else if (it.typeId === typeId) {
      space += getStackSize(it) - it.amount;
    }
  }
  return space;
}

export function addItemById(container, typeId, count) {
  if (!container) return count;
  let remaining = count;
  for (let pass = 0; pass < 2 && remaining > 0; pass++) {
    for (let i = 0; i < container.size && remaining > 0; i++) {
      const it = container.getItem(i);
      if (pass === 0) {
        if (it && it.typeId === typeId && it.amount < getStackSize(it)) {
          const move = Math.min(getStackSize(it) - it.amount, remaining);
          it.amount += move;
          remaining -= move;
          container.setItem(i, it);
        }
      } else if (!it) {
        const move = Math.min(STACK_MAX, remaining);
        container.setItem(i, makeStack(typeId, move));
        remaining -= move;
      }
    }
  }
  return remaining;
}

export function playerInventory(player) {
  return player?.getComponent?.("minecraft:inventory")?.container ?? null;
}

export function playerItemCount(player, typeId) {
  const container = playerInventory(player);
  if (!container) return 0;
  let count = 0;
  for (let i = 0; i < container.size; i++) {
    const it = container.getItem(i);
    if (it && it.typeId === typeId) count += it.amount;
  }
  return count;
}
