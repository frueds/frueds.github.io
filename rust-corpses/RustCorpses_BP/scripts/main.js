import { world, system, EquipmentSlot } from "@minecraft/server";

const CORPSE_TYPE = "rust:corpse";
const PLAYER_INVENTORY_SIZE = 36;
const CORPSE_INVENTORY_SIZE = 41;
const DESPAWN_TICKS = 10 * 60 * 20;
const EXPIRE_PROP = "rust_corpses:expire_tick";
const ARMOR_EQUIP_SLOTS = [
  EquipmentSlot.Head,
  EquipmentSlot.Chest,
  EquipmentSlot.Legs,
  EquipmentSlot.Feet,
  EquipmentSlot.Offhand
];

function isValidEntity(entity) {
  try {
    return !!entity && entity.isValid === true;
  } catch {
    return false;
  }
}

function enableKeepInventory() {
  try {
    world.getDimension("overworld").runCommand("gamerule keepinventory true");
  } catch {
  }
}

world.afterEvents.worldLoad.subscribe(() => {
  enableKeepInventory();
  system.run(enableKeepInventory);
});

function collectDeadPlayerItems(deadPlayer) {
  const entries = [];
  const inventory = deadPlayer.getComponent("minecraft:inventory");
  const container = inventory ? inventory.container : undefined;
  if (container) {
    for (let slot = 0; slot < container.size; slot++) {
      const item = container.getItem(slot);
      if (item) entries.push({ slot, item });
    }
  }
  const equippable = deadPlayer.getComponent("minecraft:equippable");
  if (equippable) {
    for (let i = 0; i < ARMOR_EQUIP_SLOTS.length; i++) {
      const item = equippable.getEquipment(ARMOR_EQUIP_SLOTS[i]);
      if (item) entries.push({ slot: PLAYER_INVENTORY_SIZE + i, item });
    }
  }
  return { entries, container, equippable };
}

function clearDeadPlayerItems(container, equippable) {
  if (container) {
    for (let slot = 0; slot < container.size; slot++) {
      try {
        container.setItem(slot, undefined);
      } catch {
      }
    }
  }
  if (equippable) {
    for (const equipSlot of ARMOR_EQUIP_SLOTS) {
      try {
        equippable.setEquipment(equipSlot, undefined);
      } catch {
      }
    }
  }
}

function dropEntries(dimension, location, entries) {
  for (const entry of entries) {
    try {
      dimension.spawnItem(entry.item, location);
    } catch {
    }
  }
}

function createCorpse(deadPlayer) {
  const { entries, container, equippable } = collectDeadPlayerItems(deadPlayer);
  if (entries.length === 0) return;

  const dimension = deadPlayer.dimension;
  const location = deadPlayer.location;
  let corpse = null;
  try {
    corpse = dimension.spawnEntity(CORPSE_TYPE, location);
  } catch {
    corpse = null;
  }

  if (!isValidEntity(corpse)) {
    dropEntries(dimension, location, entries);
    clearDeadPlayerItems(container, equippable);
    return;
  }

  const corpseInventory = corpse.getComponent("minecraft:inventory");
  const corpseContainer = corpseInventory ? corpseInventory.container : undefined;
  if (!corpseContainer) {
    dropEntries(dimension, location, entries);
    clearDeadPlayerItems(container, equippable);
    try {
      corpse.remove();
    } catch {
    }
    return;
  }

  const failedEntries = [];
  for (const entry of entries) {
    if (entry.slot < 0 || entry.slot >= CORPSE_INVENTORY_SIZE) {
      failedEntries.push(entry);
      continue;
    }
    try {
      corpseContainer.setItem(entry.slot, entry.item);
    } catch {
      failedEntries.push(entry);
    }
  }

  try {
    corpse.nameTag = deadPlayer.name;
  } catch {
  }
  try {
    corpse.setDynamicProperty(EXPIRE_PROP, system.currentTick + DESPAWN_TICKS);
  } catch {
  }

  clearDeadPlayerItems(container, equippable);

  if (failedEntries.length > 0) {
    dropEntries(dimension, location, failedEntries);
  }
}

world.afterEvents.entityDie.subscribe((event) => {
  const deadEntity = event.deadEntity;
  if (!deadEntity || deadEntity.typeId !== "minecraft:player") return;
  try {
    createCorpse(deadEntity);
  } catch {
  }
});

function takeAllFromCorpse(player, corpse) {
  if (!isValidEntity(corpse) || !isValidEntity(player)) return;
  const corpseInventory = corpse.getComponent("minecraft:inventory");
  const corpseContainer = corpseInventory ? corpseInventory.container : undefined;
  const playerInventory = player.getComponent("minecraft:inventory");
  const playerContainer = playerInventory ? playerInventory.container : undefined;
  if (!corpseContainer || !playerContainer) return;

  let movedCount = 0;
  for (let slot = 0; slot < corpseContainer.size; slot++) {
    let item;
    try {
      item = corpseContainer.getItem(slot);
    } catch {
      item = undefined;
    }
    if (!item) continue;

    let leftover;
    try {
      leftover = playerContainer.addItem(item);
    } catch {
      leftover = item;
    }
    if (leftover && leftover.amount > 0) {
      try {
        corpseContainer.setItem(slot, leftover);
      } catch {
      }
    } else {
      try {
        corpseContainer.setItem(slot, undefined);
      } catch {
      }
      movedCount++;
    }
  }

  if (movedCount > 0) {
    try {
      player.onScreenDisplay.setActionBar(`§7Забрано предметов: §f${movedCount}`);
    } catch {
    }
  }

  let empty = false;
  try {
    empty = corpseContainer.isEmpty;
  } catch {
    empty = false;
  }
  if (empty) {
    try {
      corpse.remove();
    } catch {
    }
  }
}

world.afterEvents.playerInteractWithEntity.subscribe((event) => {
  const { player, target } = event;
  if (!target || target.typeId !== CORPSE_TYPE) return;
  if (!player.isSneaking) return;
  system.run(() => takeAllFromCorpse(player, target));
});

system.runInterval(() => {
  const currentTick = system.currentTick;
  for (const dimensionId of ["overworld", "nether", "the_end"]) {
    let corpses;
    try {
      corpses = world.getDimension(dimensionId).getEntities({ type: CORPSE_TYPE });
    } catch {
      continue;
    }
    for (const corpse of corpses) {
      try {
        if (!isValidEntity(corpse)) continue;
        const inventory = corpse.getComponent("minecraft:inventory");
        const container = inventory ? inventory.container : undefined;
        const empty = !container || container.isEmpty === true;
        if (!empty) {
          const expireTick = corpse.getDynamicProperty(EXPIRE_PROP);
          if (typeof expireTick === "number" && currentTick < expireTick) continue;
        }
        corpse.remove();
      } catch {
      }
    }
  }
}, 100);
