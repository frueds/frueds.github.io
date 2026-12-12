import { world, system } from "@minecraft/server";
import { FURNACE_ID, isBlockValid, tickFurnace, dropContents } from "./logic.js";
import { showFurnace } from "./ui.js";

world.beforeEvents.worldLoad.subscribe((event) => {
  event.blockComponentRegistry.registerCustomComponent("rust:furnace_core", {
    onTick(event) {
      try {
        tickFurnace(event.block);
      } catch (error) {
        console.warn(`[RustFurnace] tick failed: ${error}`);
      }
    },
    onPlayerInteract(event) {
      const { block, player, dimension } = event;
      try {
        if (!isBlockValid(block) || !player) return;
        const location = { x: block.location.x, y: block.location.y, z: block.location.z };
        system.run(() => {
          try {
            showFurnace(player, dimension, location);
          } catch (error) {
            console.warn(`[RustFurnace] ui failed: ${error}`);
          }
        });
      } catch (error) {
        console.warn(`[RustFurnace] interact failed: ${error}`);
      }
    },
    onPlayerBreak(event) {
      try {
        const block = event.block;
        if (!isBlockValid(block)) return;
        dropContents(block);
      } catch (error) {
        console.warn(`[RustFurnace] break failed: ${error}`);
      }
    },
  });
});
