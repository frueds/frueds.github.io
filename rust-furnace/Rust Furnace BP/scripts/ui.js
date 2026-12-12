import { ActionFormData } from "@minecraft/server-ui";
import { FURNACE_ID, isBlockValid } from "./logic.js";
import { loadState } from "./state.js";
import {
  SLOT,
  getSmeltRecord,
  itemDisplayName,
  itemIcon,
  UI_ICONS,
} from "./config.js";
import {
  toggleLit,
  depositOres,
  depositFuel,
  depositIntoSlot,
  takeFromSlot,
  takeAllOutputs,
} from "./actions.js";

function bar(current, max, width) {
  if (max <= 0) return "░".repeat(width);
  const filled = Math.max(0, Math.min(width, Math.round((current / max) * width)));
  return "█".repeat(filled) + "░".repeat(width - filled);
}

function slotLabel(prefix, slot) {
  if (!slot) return `${prefix} · Empty`;
  return `${prefix} · ${itemDisplayName(slot.i)} ×${slot.n}`;
}

function statusOf(st) {
  if (!st.lit) return "OFFLINE";
  const input = st.inv[SLOT.INPUT];
  const rec = input ? getSmeltRecord(input.i) : null;
  if (st.progMax > 0 && rec) {
    const batch = Math.min(3, input.n);
    if (!outputHasSpace(st, rec.out, batch)) return "STALLED · OUTPUT FULL";
  }
  if (st.fuel <= 0) {
    const fuelSlot = st.inv[SLOT.FUEL];
    if (!fuelSlot) return "OUT OF FUEL";
    if (!outputHasSpace(st, "minecraft:charcoal", 3)) return "STALLED · OUTPUT FULL";
  }
  return rec ? "SMELTING" : "BURNING";
}

function outputHasSpace(st, typeId, count) {
  let space = 0;
  for (let s = SLOT.OUTPUT_START; s < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT; s++) {
    const slot = st.inv[s];
    if (!slot) space += 64;
    else if (slot.i === typeId) space += 64 - slot.n;
  }
  return space >= count;
}

function furnaceBody(st) {
  const fuelSecs = Math.floor(st.fuel / 20);
  const input = st.inv[SLOT.INPUT];
  let outUsed = 0;
  for (let s = SLOT.OUTPUT_START; s < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT; s++) {
    if (st.inv[s]) outUsed++;
  }
  const lines = [
    `STATUS  ${statusOf(st)}`,
    `FUEL    [${bar(st.fuel, st.fuelMax || 1, 12)}] ${fuelSecs}s`,
  ];
  if (input && getSmeltRecord(input.i)) {
    lines.push(
      `SMELT   [${bar(st.prog, st.progMax || 1, 12)}] ${itemDisplayName(input.i)} ×${input.n}`
    );
  } else {
    lines.push("SMELT   [░░░░░░░░░░░░] no ore");
  }
  lines.push(`OUTPUT  ${outUsed}/${SLOT.OUTPUT_COUNT} slots used`);
  lines.push("");
  lines.push("Select a slot to manage it.");
  return lines.join("\n");
}

export function showFurnace(player, dimension, location) {
  let block;
  try {
    block = dimension.getBlock(location);
  } catch {
    return;
  }
  if (!isBlockValid(block) || block.typeId !== FURNACE_ID) {
    try {
      player.onScreenDisplay.setActionBar("Furnace was destroyed");
    } catch {
      // ignore
    }
    return;
  }

  const st = loadState(block);
  const form = new ActionFormData();
  form.title("FURNACE");
  form.body(furnaceBody(st));

  form.button(slotLabel("FUEL", st.inv[SLOT.FUEL]), st.inv[SLOT.FUEL] ? itemIcon(st.inv[SLOT.FUEL].i) : UI_ICONS.wood);
  form.button(slotLabel("ORE", st.inv[SLOT.INPUT]), st.inv[SLOT.INPUT] ? itemIcon(st.inv[SLOT.INPUT].i) : "textures/ui/icons/iron_ore");
  for (let s = SLOT.OUTPUT_START; s < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT; s++) {
    form.button(
      slotLabel(`OUTPUT ${s - SLOT.OUTPUT_START + 1}`, st.inv[s]),
      st.inv[s] ? itemIcon(st.inv[s].i) : "textures/ui/icons/unknown"
    );
  }

  form.button(st.lit ? "EXTINGUISH" : "IGNITE", st.lit ? UI_ICONS.fire : UI_ICONS.fireOff);
  form.button("DEPOSIT ORES", "textures/ui/icons/iron_ore");
  form.button("DEPOSIT FUEL", UI_ICONS.wood);
  form.button("COLLECT ALL", "textures/ui/icons/iron_ingot");
  form.button("CLOSE", "textures/ui/icons/fire_off");

  form.show(player).then((response) => {
    if (response.canceled || response.selection === undefined) return;
    const sel = response.selection;
    if (sel <= SLOT.INPUT) {
      showSlotMenu(player, dimension, location, sel);
    } else if (sel < SLOT.OUTPUT_START + SLOT.OUTPUT_COUNT) {
      showSlotMenu(player, dimension, location, sel);
    } else if (sel === 7) {
      toggleLit(player, block);
      reopen(player, dimension, location);
    } else if (sel === 8) {
      depositOres(player, block);
      reopen(player, dimension, location);
    } else if (sel === 9) {
      depositFuel(player, block);
      reopen(player, dimension, location);
    } else if (sel === 10) {
      takeAllOutputs(player, block);
      reopen(player, dimension, location);
    }
    // 11 = CLOSE: do nothing
  }).catch(() => {
    // player closed the form or left: nothing to do
  });
}

function reopen(player, dimension, location) {
  showFurnace(player, dimension, location);
}

export function showSlotMenu(player, dimension, location, slotIndex) {
  let block;
  try {
    block = dimension.getBlock(location);
  } catch {
    return;
  }
  if (!isBlockValid(block) || block.typeId !== FURNACE_ID) return;

  const st = loadState(block);
  const slot = st.inv[slotIndex];
  const isOutput = slotIndex >= SLOT.OUTPUT_START;
  const prefix = slotIndex === SLOT.FUEL ? "FUEL" : slotIndex === SLOT.INPUT ? "ORE" : `OUTPUT ${slotIndex - SLOT.OUTPUT_START + 1}`;

  const form = new ActionFormData();
  form.title(prefix);
  if (slot) {
    form.body(
      `${itemDisplayName(slot.i)} ×${slot.n}\n\n` +
        (isOutput ? "Smelted resources. Take them out." : "Same-type stacks from your inventory can be added.")
    );
  } else {
    form.body(
      "Empty slot.\n\nUse DEPOSIT ORES / DEPOSIT FUEL on the main panel to fill this slot."
    );
  }

  form.button("BACK", "textures/ui/icons/unknown");
  if (slot) {
    if (!isOutput) {
      form.button("DEPOSIT ALL", itemIcon(slot.i));
      form.button("DEPOSIT HALF", itemIcon(slot.i));
    }
    form.button("TAKE ALL", itemIcon(slot.i));
    form.button("TAKE HALF", itemIcon(slot.i));
  }

  form.show(player).then((response) => {
    if (response.canceled || response.selection === undefined) {
      reopen(player, dimension, location);
      return;
    }
    const sel = response.selection;
    if (sel === 0) {
      reopen(player, dimension, location);
      return;
    }
    let idx = 1;
    if (slot && !isOutput) {
      if (sel === idx++) {
        depositIntoSlot(player, block, slotIndex, "all");
        reopen(player, dimension, location);
        return;
      }
      if (sel === idx++) {
        depositIntoSlot(player, block, slotIndex, "half");
        reopen(player, dimension, location);
        return;
      }
    }
    if (slot) {
      if (sel === idx++) {
        takeFromSlot(player, block, slotIndex, "all");
        reopen(player, dimension, location);
        return;
      }
      if (sel === idx++) {
        takeFromSlot(player, block, slotIndex, "half");
        reopen(player, dimension, location);
        return;
      }
    }
    reopen(player, dimension, location);
  }).catch(() => {
    // player closed the form
  });
}
