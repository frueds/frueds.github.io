export const SLOT = {
  FUEL: 0,
  INPUT: 1,
  OUTPUT_START: 2,
  OUTPUT_COUNT: 5,
  TOTAL: 7,
};

export const STACK_MAX = 64;

export const STATE_KEYS = {
  INV: "rf:inv",
  LIT: "rf:lit",
  FUEL: "rf:fuel",
  FUEL_MAX: "rf:fuelmax",
  PROG: "rf:prog",
  PROG_MAX: "rf:progmax",
  CHARCOAL_ACC: "rf:cc",
};

export const CHARCOAL = {
  PER_WOOD: 1,
  WOOD_PER_BATCH: 4,
  YIELD: 3,
};

export const PARTICLES = {
  SMOKE: "minecraft:basic_smoke_particle",
  FLAME: "minecraft:basic_flame_particle",
};

export const SOUNDS = {
  IGNITE: "fire.ignite",
  EXTINGUISH: "random.fizz",
  CRACKLE: "fire.fire",
};

export const SMELT_BATCH = 3;
export const DEFAULT_SMELT_TIME = 200;

const SMELTING = {
  "minecraft:iron_ore": { out: "minecraft:iron_ingot", time: 200 },
  "minecraft:deepslate_iron_ore": { out: "minecraft:iron_ingot", time: 200 },
  "minecraft:raw_iron": { out: "minecraft:iron_ingot", time: 200 },
  "minecraft:gold_ore": { out: "minecraft:gold_ingot", time: 200 },
  "minecraft:deepslate_gold_ore": { out: "minecraft:gold_ingot", time: 200 },
  "minecraft:raw_gold": { out: "minecraft:gold_ingot", time: 200 },
  "minecraft:copper_ore": { out: "minecraft:copper_ingot", time: 200 },
  "minecraft:deepslate_copper_ore": { out: "minecraft:copper_ingot", time: 200 },
  "minecraft:raw_copper": { out: "minecraft:copper_ingot", time: 200 },
  "rust:sulfur_ore": { out: "rust:sulfur", time: 100 },
};

export function getSmeltRecord(typeId) {
  return SMELTING[typeId] ?? null;
}

export function isSmeltable(typeId) {
  return Object.prototype.hasOwnProperty.call(SMELTING, typeId);
}

export function getFuelTicks(typeId) {
  if (typeId === "minecraft:coal") return 4800;
  if (typeId === "minecraft:charcoal") return 3600;
  if (isWood(typeId)) return 1200;
  return 0;
}

export function isFuel(typeId) {
  return getFuelTicks(typeId) > 0;
}

export function isWood(typeId) {
  return (
    typeId.endsWith("_log") ||
    typeId.endsWith("_wood") ||
    typeId.endsWith("_planks") ||
    typeId === "minecraft:bamboo_block"
  );
}

export const ITEM_NAMES = {
  "minecraft:iron_ingot": "Iron Ingot",
  "minecraft:gold_ingot": "Gold Ingot",
  "minecraft:copper_ingot": "Copper Ingot",
  "minecraft:coal": "Coal",
  "minecraft:charcoal": "Charcoal",
  "minecraft:iron_ore": "Iron Ore",
  "minecraft:deepslate_iron_ore": "Deepslate Iron Ore",
  "minecraft:raw_iron": "Raw Iron",
  "minecraft:gold_ore": "Gold Ore",
  "minecraft:deepslate_gold_ore": "Deepslate Gold Ore",
  "minecraft:raw_gold": "Raw Gold",
  "minecraft:copper_ore": "Copper Ore",
  "minecraft:deepslate_copper_ore": "Deepslate Copper Ore",
  "minecraft:raw_copper": "Raw Copper",
  "rust:sulfur_ore": "Sulfur Ore",
  "rust:sulfur": "Sulfur",
};

export function itemDisplayName(typeId) {
  if (ITEM_NAMES[typeId]) return ITEM_NAMES[typeId];
  if (isWood(typeId)) {
    const t = typeId.replace("minecraft:", "").replace(/_/g, " ");
    return t.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const t = typeId.split(":").pop().replace(/_/g, " ");
  return t.replace(/\b\w/g, (c) => c.toUpperCase());
}

export const ITEM_ICONS = {
  "minecraft:iron_ingot": "textures/ui/icons/iron_ingot",
  "minecraft:gold_ingot": "textures/ui/icons/gold_ingot",
  "minecraft:copper_ingot": "textures/ui/icons/copper_ingot",
  "minecraft:coal": "textures/ui/icons/coal",
  "minecraft:charcoal": "textures/ui/icons/charcoal",
  "minecraft:iron_ore": "textures/ui/icons/iron_ore",
  "minecraft:deepslate_iron_ore": "textures/ui/icons/iron_ore",
  "minecraft:raw_iron": "textures/ui/icons/iron_ore",
  "minecraft:gold_ore": "textures/ui/icons/gold_ore",
  "minecraft:deepslate_gold_ore": "textures/ui/icons/gold_ore",
  "minecraft:raw_gold": "textures/ui/icons/gold_ore",
  "minecraft:copper_ore": "textures/ui/icons/copper_ore",
  "minecraft:deepslate_copper_ore": "textures/ui/icons/copper_ore",
  "minecraft:raw_copper": "textures/ui/icons/copper_ore",
  "rust:sulfur_ore": "textures/ui/icons/sulfur_ore",
  "rust:sulfur": "textures/ui/icons/sulfur",
};

export function itemIcon(typeId) {
  if (ITEM_ICONS[typeId]) return ITEM_ICONS[typeId];
  if (isWood(typeId)) return "textures/ui/icons/wood";
  return "textures/ui/icons/unknown";
}

export const UI_ICONS = {
  fire: "textures/ui/icons/fire",
  fireOff: "textures/ui/icons/fire_off",
  wood: "textures/ui/icons/wood",
};
