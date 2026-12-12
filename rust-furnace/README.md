# Rust Furnace — Bedrock Edition 1.21.111

A 1:1 recreation of the **Furnace from Rust (Facepunch Studios)** for Minecraft Bedrock Edition:
the squat, rust-stained metal smelter with the glowing firebox, wood→charcoal byproducts,
manual ignition, and a dark industrial Rust-style interface.

Built for **Bedrock 1.21.110+** (tested against 1.21.111 API surface) using only **stable** APIs —
no experimental toggles required.

---

## Contents

```
Rust Furnace BP/    Behavior pack (blocks, items, recipes, scripts, loot)
Rust Furnace RP/    Resource pack (3D model, textures, animated fire, Rust UI)
tests/              Simulation test suite (27 automated checks over the real scripts)
Rust-Furnace-v1.0.0.mcaddon      Ready-to-install package (both packs)
```

## Installation

1. Open `Rust-Furnace-v1.0.0.mcaddon` with Minecraft Bedrock **1.21.111 or newer**
   (double-click on Windows, "Open with Minecraft" on mobile).
2. Create or edit a world:
   - **Behavior packs →** activate *Rust Furnace*
   - **Resource packs →** activate *Rust Furnace (Resources)*
     (the behavior pack auto-requires the resource pack, so it usually activates itself)
3. No experiments needed. Cheats are **not** required.
4. Craft the furnace: **8 stone around 1 coal** (shaped recipe, crafting table).

To get one instantly: `/give @s rust:furnace`

## Using the furnace (Rust workflow)

1. Place the furnace — it orients to face you, like in Rust.
2. Interact with it to open the **Furnace panel**.
3. **DEPOSIT ORES** / **DEPOSIT FUEL** move items from your inventory
   (or open FUEL / ORE slots for precise deposits — full or half, Rust-style).
4. Press **IGNITE**. The fire lights inside the firebox, light spills out,
   smoke rises from the chimney spout.
5. It burns exactly like Rust: fuel is consumed over time (even with no ore),
   wood leaves **charcoal** behind, and smelting runs at Rust rates.
6. Products appear in the **5 output slots**; **COLLECT ALL** loots them in one tap.
7. The furnace keeps burning until it is out of fuel or you press **EXTINGUISH**.
   If the output is full it **stalls** instead of destroying items — free space and it resumes.

### Rates (scaled faithfully from Rust)

| Item | Result | Rate |
|---|---|---|
| Metal/Gold/Copper Ore (or raw) | Ingot ×3 | per 10 s |
| Sulfur Ore | Sulfur ×3 | per 5 s |
| Wood (any log/planks) | burns 60 s, +3 charcoal per 4 wood | 1 stack = 64 min |
| Coal / Charcoal | burns 240 s / 180 s | no charcoal byproduct |

Output capacity: 5 slots × 64 (320 items) — same "keep one slot free" planning as Rust.

## Technical notes

**Visuals**
- Custom 10-cube model (`geometry.rust_furnace`): rubble base, hollow firebox drum with
  real interior, tapering shoulder, collar, forward chimney spout, fire-glow bone.
- 256×256 hand-generated weathered-steel atlas: panel seams, rivets, rust blotches,
  soot, rubble base.
- Animated fire via a 16-frame **flipbook texture** (`flipbook_textures.json`),
  rendered with a dedicated `fire` material instance (`blend`, no face dimming).
  The fire bone is hidden when the furnace is off (`bone_visibility` + `rust:lit` state).
- Lit furnaces emit light 13 and puff smoke from the chimney; occasional flame flicker
  and crackle sounds. Distinct running/offline states.

**UI**
- Rust-style dark industrial panel with amber headers, slot rows and item icons,
  applied by overriding `ui/server_form.json` (only affects script forms).
- Fuel gauge, smelting progress bar, status line (OFFLINE / BURNING / SMELTING /
  STALLED / OUT OF FUEL), per-slot management with full/half deposit and take.

**Engineering**
- Per-furnace state (7 slots, fuel timer, progress, charcoal accumulator) stored in
  **block dynamic properties** — fully persistent, multiple furnaces run independently.
- All transfers are validated read-modify-write operations on fresh state: no
  duplication, no loss; half-takes are exact; break drops every stored item.
- Custom Components V2 (`@minecraft/server` 2.0.0+): `onTick` drives smelting,
  `onPlayerInteract` opens the UI, `onPlayerBreak` empties the furnace.
- Pistons can't move it (`minecraft:movable: immovable`) so contents can't be cloned.

## Known platform limitations (stable 1.21.111)

- **No drag-and-drop slots.** Stable custom blocks cannot open native container screens
  (block containers need the Upcoming Creator Features experiment). The panel uses
  tap-driven slot management instead — functionally identical, including exact stacking.
- **Explosions** destroy furnaces without a script hook (contents are lost, like a
  vanilla furnace caught in TNT).
- **Hoppers cannot interact** with custom blocks on Bedrock.
- Furnace ticking pauses in unloaded chunks (fuel timers resume when loaded) —
  same as vanilla Bedrock behavior.

## Verification

- `node --check` passes on all scripts.
- Structural validator: JSON validity, UV bounds (fire frames, atlas), model bounds,
  manifest/UUID/cross-reference checks — all green.
- `tests/simulation.test.mjs`: 27 checks covering smelting, conservation of items,
  stalling, persistence, break-drops and exact transfers — **all passing**.

## Credits

- Furnace design by **Facepunch Studios** (Rust). This is a fan recreation for
  personal/non-commercial use in Minecraft Bedrock Edition.
- Model, textures, UI and code generated for this project from visual references
  of the original Rust Furnace.
