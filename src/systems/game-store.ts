import {
  CONFIG,
  CROP_GROW_DAYS,
  ITEMS,
  RECIPES,
  SELLABLE_ROTATION,
  SHOP_ITEMS,
} from "../constants";
import { eventBus } from "../core";
import { clamp, randomInt } from "../functions";
import type {
  CookingState,
  CropId,
  CropPlot,
  ElectricNetState,
  FarmUpgradeType,
  FishingUpgradeType,
  InventorySlot,
  ItemId,
  LocationId,
  MineRunState,
  MineUpgradeType,
  PlayerStats,
  RecipeId,
  ShopItemId,
} from "../types";
import {
  clearGameData,
  createDefaultCooking,
  createDefaultElectricNet,
  createDefaultStats,
  loadGameData,
  saveGameData,
} from "./persistence";

export class GameStore {
  public stats: PlayerStats = createDefaultStats();
  public inventory: Array<InventorySlot | null> = new Array(
    CONFIG.INVENTORY_SLOTS
  ).fill(null);
  public farm: Array<CropPlot | null> = new Array(CONFIG.FARM_SLOTS).fill(null);
  public cooking: CookingState = createDefaultCooking();
  public electricNet: ElectricNetState = createDefaultElectricNet();
  public mine: MineRunState = {
    active: false,
    phase: "idle",
    elapsedMs: 0,
    travelMs: CONFIG.MINE_SPEED_LEVELS[0].travelMs,
    minePauseMs: CONFIG.MINE_PAUSE_MS,
    totalMs: CONFIG.MINE_SPEED_LEVELS[0].travelMs * 2 + CONFIG.MINE_PAUSE_MS,
    cartProgress: 0,
    minerCountdown: CONFIG.MINE_MINER_CD_SEC,
  };
  public currentLocation: LocationId = "home";

  private saveThrottleMs = 0;

  public load(): void {
    const loaded = loadGameData();
    if (!loaded) return;

    if (loaded.state) this.stats = loaded.state;
    if (loaded.inventory) this.inventory = loaded.inventory;
    if (loaded.farm) this.farm = loaded.farm;
    if (loaded.cooking) this.cooking = loaded.cooking;
    if (loaded.electricNet) this.electricNet = loaded.electricNet;

    this.mine.minerCountdown = CONFIG.MINE_MINER_CD_SEC;
    this.emitAll();
  }

  public save(): void {
    saveGameData({
      state: this.stats,
      inventory: this.inventory,
      farm: this.farm,
      cooking: this.cooking,
      electricNet: this.electricNet,
    });
  }

  public reset(): void {
    clearGameData();
    this.stats = createDefaultStats();
    this.inventory = new Array(CONFIG.INVENTORY_SLOTS).fill(null);
    this.farm = new Array(CONFIG.FARM_SLOTS).fill(null);
    this.cooking = createDefaultCooking();
    this.electricNet = createDefaultElectricNet();
    this.mine = {
      active: false,
      phase: "idle",
      elapsedMs: 0,
      travelMs: CONFIG.MINE_SPEED_LEVELS[0].travelMs,
      minePauseMs: CONFIG.MINE_PAUSE_MS,
      totalMs: CONFIG.MINE_SPEED_LEVELS[0].travelMs * 2 + CONFIG.MINE_PAUSE_MS,
      cartProgress: 0,
      minerCountdown: CONFIG.MINE_MINER_CD_SEC,
    };
    this.emitAll();
    eventBus.emit("notify", { text: "New game started!", tone: "gold" });
    eventBus.emit("sfx", "click");
  }

  private emitAll(): void {
    eventBus.emit("state:changed", undefined);
    eventBus.emit("inventory:changed", {});
    eventBus.emit("farm:changed", undefined);
    eventBus.emit("mine:changed", undefined);
    eventBus.emit("cooking:changed", undefined);
    eventBus.emit("fishing:changed", undefined);
  }

  // ==================== TICKER UPDATE ====================

  public update(deltaMs: number): void {
    const dtSec = deltaMs / 1000;
    let needsPeriodicSave = false;

    // 1. Mine Cart Run
    if (this.mine.active) {
      this.mine.elapsedMs += deltaMs;
      const { travelMs, minePauseMs, totalMs } = this.mine;

      if (this.mine.elapsedMs < travelMs) {
        this.mine.phase = "going";
        this.mine.cartProgress = clamp(this.mine.elapsedMs / travelMs, 0, 1);
      } else if (this.mine.elapsedMs < travelMs + minePauseMs) {
        this.mine.phase = "mining";
        this.mine.cartProgress = 1;
      } else if (this.mine.elapsedMs < totalMs) {
        this.mine.phase = "returning";
        const retElapsed = this.mine.elapsedMs - travelMs - minePauseMs;
        this.mine.cartProgress = clamp(1 - retElapsed / travelMs, 0, 1);
      } else {
        this.mine.active = false;
        this.mine.phase = "idle";
        this.mine.elapsedMs = 0;
        this.mine.cartProgress = 0;

        const lvl = CONFIG.MINE_LEVELS[this.stats.mineLevel];
        const oreCount = randomInt(lvl.oreMin, lvl.oreMax);
        this.addItem("ore", oreCount);
        eventBus.emit("sfx", "cart_return");
        if (this.currentLocation === "mine") {
          eventBus.emit("floatingText", {
            text: `+${oreCount} Ore`,
            x: 680,
            y: 520,
            color: "#ffe28a",
          });
        }
      }
      eventBus.emit("mine:changed", undefined);
    }

    // 2. Mine Gnome Auto-Miner
    if (this.stats.minerLevel > 0) {
      this.mine.minerCountdown -= dtSec;
      if (this.mine.minerCountdown <= 0) {
        this.mine.minerCountdown = CONFIG.MINE_MINER_CD_SEC;
        const ore = CONFIG.MINE_MINER_LEVELS[this.stats.minerLevel - 1].ore;
        this.addItem("ore", ore, true);
        if (this.currentLocation === "mine") {
          eventBus.emit("floatingText", {
            text: `+${ore} Ore (Gnome)`,
            x: 1445,
            y: 675,
            color: "#9ef0a0",
          });
        } else {
          eventBus.emit("notify", {
            text: `Gnome mined +${ore} Ore!`,
            tone: "green",
          });
        }
      }
      eventBus.emit("mine:changed", undefined);
    }

    // 3. Cooking Timer
    if (this.cooking.active) {
      this.cooking.remainingSec -= dtSec;
      needsPeriodicSave = true;
      if (this.cooking.remainingSec <= 0) {
        this.cooking.remainingSec = 0;
        this.cooking.active = false;
        this.cooking.ready = true;
        const recipe = this.cooking.recipeId ? RECIPES[this.cooking.recipeId] : null;
        eventBus.emit("sfx", "cook_done");
        eventBus.emit("notify", {
          text: recipe
            ? `${recipe.name} is ready at the boiler!`
            : "Dish is ready at Home!",
          tone: "green",
        });
        this.save();
      }
      eventBus.emit("cooking:changed", undefined);
    }

    // 4. Hired Fisherman Auto-Catcher (mirrors Miner Gnome!)
    if (this.stats.fishingNetLevel > 0) {
      const speedCfg =
        CONFIG.FISHING_NET_SPEED_LEVELS[this.stats.fishingNetSpeedLevel];
      this.electricNet.durationSec = speedCfg.durationSec;

      if (!this.electricNet.ready) {
        this.electricNet.active = true;
        this.electricNet.elapsedSec += dtSec;
        if (this.electricNet.elapsedSec >= this.electricNet.durationSec) {
          this.electricNet.elapsedSec = 0;
          const netCfg =
            CONFIG.FISHING_NET_LEVELS[Math.max(0, this.stats.fishingNetLevel - 1)];
          const caught = randomInt(netCfg.fishMin, netCfg.fishMax);

          if (this.addItem("fish", caught, true)) {
            eventBus.emit("fishing:worker-catch", { count: caught });
            if (this.currentLocation === "fishing") {
              eventBus.emit("sfx", "catch");
              eventBus.emit("floatingText", {
                text: `+${caught} Fish (Fisherman)`,
                x: 1345,
                y: 470,
                color: "#a8f0e8",
              });
            } else {
              eventBus.emit("notify", {
                text: `Fisherman caught +${caught} Fish!`,
                tone: "green",
              });
            }
          } else {
            // Inventory full — keep catch waiting in fisherman's wicker basket
            this.electricNet.active = false;
            this.electricNet.ready = true;
            this.electricNet.pendingFish += caught;
            this.save();
          }
        }
        eventBus.emit("fishing:changed", undefined);
      }
    }

    if (needsPeriodicSave) {
      this.saveThrottleMs += deltaMs;
      if (this.saveThrottleMs >= 2000) {
        this.saveThrottleMs = 0;
        this.save();
      }
    }
  }

  // ==================== STATS & ENERGY ====================

  public spendEnergy(energyAmt: number, hungerAmt = energyAmt * 0.5): boolean {
    if (this.stats.hunger <= 0) {
      eventBus.emit("sfx", "error");
      eventBus.emit("notify", {
        text: "Too hungry! Eat food from your inventory.",
        tone: "red",
      });
      return false;
    }
    if (this.stats.energy < energyAmt) {
      eventBus.emit("sfx", "error");
      eventBus.emit("notify", {
        text: `Need ${energyAmt} Energy! Rest in your hammock at Home.`,
        tone: "red",
      });
      return false;
    }

    this.stats.energy = clamp(this.stats.energy - energyAmt, 0, 100);
    this.stats.hunger = clamp(this.stats.hunger - hungerAmt, 0, 100);
    eventBus.emit("state:changed", undefined);
    this.save();
    return true;
  }

  public sleep(): void {
    this.stats.energy = 100;
    this.stats.day += 1;

    // Rotate daily hot market item
    const nextIdx =
      (SELLABLE_ROTATION.indexOf(this.stats.dailyHotItem) + 1 + Math.floor(Math.random() * 2)) %
      SELLABLE_ROTATION.length;
    this.stats.dailyHotItem = SELLABLE_ROTATION[nextIdx];

    // Grow farm crops
    this.onFarmNewDay();

    // Finish any active cooking overnight so food is ready in the morning
    let cookedDishName: string | null = null;
    if (this.cooking.active) {
      this.cooking.remainingSec = 0;
      this.cooking.active = false;
      this.cooking.ready = true;
      cookedDishName = this.cooking.recipeId
        ? RECIPES[this.cooking.recipeId].name
        : "Meal";
      eventBus.emit("cooking:changed", undefined);
    }

    // Fisherman overnight catch if hired
    if (this.stats.fishingNetLevel > 0) {
      const netCfg =
        CONFIG.FISHING_NET_LEVELS[Math.max(0, this.stats.fishingNetLevel - 1)];
      const caught = randomInt(netCfg.fishMin, netCfg.fishMax);
      if (!this.addItem("fish", caught, true)) {
        this.electricNet.ready = true;
        this.electricNet.pendingFish += caught;
      }
      this.electricNet.elapsedSec = 0;
      eventBus.emit("fishing:changed", undefined);
    }

    // Farmer gnome daily crops
    if (this.stats.farmGnomeLevel > 0) {
      const count = CONFIG.FARM_GNOME_LEVELS[this.stats.farmGnomeLevel - 1].crops;
      for (let i = 0; i < count; i++) {
        const crop =
          CONFIG.FARM_CROPS[Math.floor(Math.random() * CONFIG.FARM_CROPS.length)];
        this.addItem(crop, 1, true);
      }
      eventBus.emit("notify", {
        text: cookedDishName
          ? `Day ${this.stats.day}! ${cookedDishName} is ready & farmer brought +${count} crops!`
          : `Day ${this.stats.day}! Farmer brought +${count} crops!`,
        tone: "green",
      });
    } else if (cookedDishName) {
      eventBus.emit("notify", {
        text: `Day ${this.stats.day}! ${cookedDishName} finished cooking overnight!`,
        tone: "green",
      });
    } else {
      const hotName = ITEMS[this.stats.dailyHotItem].name;
      eventBus.emit("notify", {
        text: `Day ${this.stats.day}! Market hot deal: ${hotName} (+25%)`,
        tone: "gold",
      });
    }

    eventBus.emit("state:changed", undefined);
    this.save();
  }

  public eatSlot(slotIndex: number): boolean {
    const slot = this.inventory[slotIndex];
    if (!slot) return false;
    return this.eatItem(slot.id);
  }

  public eatItem(itemId: ItemId): boolean {
    const item = ITEMS[itemId];
    if (!item || item.heals <= 0) return false;
    if (this.stats.hunger >= 100) {
      eventBus.emit("notify", { text: "You're already full!", tone: "gold" });
      return false;
    }
    if (!this.removeItem(itemId, 1)) return false;

    const before = this.stats.hunger;
    this.stats.hunger = clamp(this.stats.hunger + item.heals, 0, 100);
    const gained = Math.round(this.stats.hunger - before);
    eventBus.emit("sfx", "eat");
    eventBus.emit("state:changed", undefined);
    eventBus.emit("notify", {
      text: `Ate ${item.name}: +${gained} Hunger`,
      tone: "green",
    });
    this.save();
    return true;
  }

  // ==================== INVENTORY ====================

  public addItem(id: ItemId, count = 1, silent = false): boolean {
    if (count <= 0) return false;

    for (let i = 0; i < this.inventory.length; i++) {
      const slot = this.inventory[i];
      if (slot && slot.id === id) {
        slot.count += count;
        eventBus.emit("inventory:changed", { addedSlotIndex: i });
        if (!silent) {
          eventBus.emit("notify", {
            text: `+${count} ${ITEMS[id].name}`,
            tone: "gold",
          });
        }
        this.save();
        return true;
      }
    }

    for (let i = 0; i < this.inventory.length; i++) {
      if (!this.inventory[i]) {
        this.inventory[i] = { id, count };
        eventBus.emit("inventory:changed", { addedSlotIndex: i });
        if (!silent) {
          eventBus.emit("notify", {
            text: `+${count} ${ITEMS[id].name}`,
            tone: "gold",
          });
        }
        this.save();
        return true;
      }
    }

    eventBus.emit("sfx", "error");
    eventBus.emit("notify", { text: "Inventory full!", tone: "red" });
    return false;
  }

  public removeItem(id: ItemId, count = 1): boolean {
    for (let i = 0; i < this.inventory.length; i++) {
      const slot = this.inventory[i];
      if (slot && slot.id === id) {
        if (slot.count < count) return false;
        slot.count -= count;
        if (slot.count === 0) {
          this.inventory.splice(i, 1);
          this.inventory.push(null);
        }
        eventBus.emit("inventory:changed", {});
        this.save();
        return true;
      }
    }
    return false;
  }

  public getItemCount(id: ItemId): number {
    for (const slot of this.inventory) {
      if (slot && slot.id === id) return slot.count;
    }
    return 0;
  }

  public getUsedSlotCount(): number {
    return this.inventory.filter((s) => s !== null).length;
  }

  // ==================== FARM ====================

  public getUnlockedFarmSlots(): number {
    return CONFIG.FARM_PLOT_LEVELS[this.stats.farmPlotLevel].slots;
  }

  public getGrowDays(type: CropId): number {
    const base = CROP_GROW_DAYS[type] || 2;
    return Math.max(1, base - (this.stats.farmScarecrow ? 1 : 0));
  }

  public plantCrop(index: number, type: CropId): boolean {
    if (index < 0 || index >= this.getUnlockedFarmSlots()) return false;
    if (this.farm[index] !== null) return false;
    if (!this.spendEnergy(CONFIG.ENERGY_COST_PLANT)) return false;

    this.farm[index] = {
      type,
      dayPlanted: this.stats.day,
      stage: 1,
    };
    eventBus.emit("sfx", "plant");
    eventBus.emit("farm:changed", undefined);
    eventBus.emit("notify", {
      text: `Planted ${ITEMS[type].name}`,
      tone: "green",
    });
    this.save();
    return true;
  }

  public plantAllEmpty(type: CropId): number {
    const unlocked = this.getUnlockedFarmSlots();
    let planted = 0;
    for (let i = 0; i < unlocked; i++) {
      if (this.farm[i] !== null) continue;
      if (this.stats.energy < CONFIG.ENERGY_COST_PLANT || this.stats.hunger <= 0) {
        break;
      }
      this.stats.energy = clamp(this.stats.energy - CONFIG.ENERGY_COST_PLANT, 0, 100);
      this.stats.hunger = clamp(
        this.stats.hunger - CONFIG.ENERGY_COST_PLANT * 0.5,
        0,
        100
      );
      this.farm[i] = { type, dayPlanted: this.stats.day, stage: 1 };
      planted++;
    }

    if (planted > 0) {
      eventBus.emit("sfx", "plant");
      eventBus.emit("state:changed", undefined);
      eventBus.emit("farm:changed", undefined);
      eventBus.emit("notify", {
        text: `Planted ${planted}× ${ITEMS[type].name}!`,
        tone: "green",
      });
      this.save();
    } else {
      eventBus.emit("sfx", "error");
      eventBus.emit("notify", {
        text: "Not enough energy to plant!",
        tone: "red",
      });
    }
    return planted;
  }

  public harvestCrop(index: number): boolean {
    const crop = this.farm[index];
    if (!crop || crop.stage < 3) return false;
    if (!this.addItem(crop.type, 1)) return false;

    this.farm[index] = null;
    eventBus.emit("sfx", "harvest");
    eventBus.emit("farm:changed", undefined);
    this.save();
    return true;
  }

  public harvestAllReady(): number {
    let count = 0;
    for (let i = 0; i < this.farm.length; i++) {
      const crop = this.farm[i];
      if (crop && crop.stage >= 3) {
        if (!this.addItem(crop.type, 1, true)) break;
        this.farm[i] = null;
        count++;
      }
    }
    if (count > 0) {
      eventBus.emit("sfx", "harvest");
      eventBus.emit("farm:changed", undefined);
      eventBus.emit("notify", {
        text: `Harvested ${count} crops!`,
        tone: "green",
      });
      this.save();
    }
    return count;
  }

  public getReadyCropCount(): number {
    return this.farm.filter((c) => c !== null && c.stage >= 3).length;
  }

  private onFarmNewDay(): void {
    for (let i = 0; i < this.farm.length; i++) {
      const crop = this.farm[i];
      if (!crop) continue;
      const elapsed = this.stats.day - crop.dayPlanted;
      const growDays = this.getGrowDays(crop.type);
      if (elapsed >= growDays) {
        crop.stage = 3;
      } else if (elapsed >= Math.ceil(growDays / 2)) {
        crop.stage = 2;
      }
    }
    eventBus.emit("farm:changed", undefined);
  }

  // ==================== COOKING ====================

  public canCraftRecipe(id: RecipeId): boolean {
    const recipe = RECIPES[id];
    if (!recipe) return false;
    return (Object.entries(recipe.needs) as Array<[ItemId, number]>).every(
      ([itemId, qty]) => this.getItemCount(itemId) >= qty
    );
  }

  public startCooking(id: RecipeId): boolean {
    if (this.cooking.active || this.cooking.ready) return false;
    if (!this.canCraftRecipe(id)) {
      eventBus.emit("sfx", "error");
      eventBus.emit("notify", { text: "Not enough ingredients!", tone: "red" });
      return false;
    }

    const recipe = RECIPES[id];
    for (const [itemId, qty] of Object.entries(recipe.needs) as Array<
      [ItemId, number]
    >) {
      this.removeItem(itemId, qty);
    }

    this.cooking = {
      active: true,
      ready: false,
      recipeId: id,
      remainingSec: recipe.cookTimeSec,
      totalSec: recipe.cookTimeSec,
    };

    eventBus.emit("sfx", "cook_start");
    eventBus.emit("cooking:changed", undefined);
    eventBus.emit("modal:close", undefined);
    eventBus.emit("notify", {
      text: `Cooking ${recipe.name} (${recipe.cookTimeSec}s)...`,
      tone: "gold",
    });
    this.save();
    return true;
  }

  public collectCooking(): boolean {
    if (!this.cooking.ready || !this.cooking.recipeId) return false;
    const recipe = RECIPES[this.cooking.recipeId];
    if (!this.addItem(recipe.result, 1)) return false;

    this.cooking = createDefaultCooking();
    eventBus.emit("sfx", "harvest");
    eventBus.emit("cooking:changed", undefined);
    eventBus.emit("floatingText", {
      text: `+1 ${recipe.name}`,
      x: 840,
      y: 520,
      color: "#9ef0a0",
    });
    this.save();
    return true;
  }

  // ==================== MINE ====================

  public getActiveCartCount(): number {
    return CONFIG.MINE_LEVELS[this.stats.mineLevel].carts;
  }

  public startMineRun(): boolean {
    if (this.mine.active) {
      eventBus.emit("notify", {
        text: "Carts are already in the mine!",
        tone: "gold",
      });
      return false;
    }
    if (!this.spendEnergy(CONFIG.ENERGY_COST_MINING)) return false;

    const travelMs = CONFIG.MINE_SPEED_LEVELS[this.stats.mineSpeedLevel].travelMs;
    const minePauseMs = CONFIG.MINE_PAUSE_MS;
    this.mine.active = true;
    this.mine.phase = "going";
    this.mine.elapsedMs = 0;
    this.mine.travelMs = travelMs;
    this.mine.minePauseMs = minePauseMs;
    this.mine.totalMs = travelMs * 2 + minePauseMs;
    this.mine.cartProgress = 0;

    eventBus.emit("sfx", "mine");
    eventBus.emit("mine:changed", undefined);
    return true;
  }

  // ==================== FISHING (HIRED FISHERMAN) ====================

  public isElectricNetUnlocked(): boolean {
    return this.stats.fishingNetLevel > 0;
  }

  public startElectricNet(): boolean {
    // Kept for backwards compatibility — Fisherman fishes automatically once hired!
    if (!this.isElectricNetUnlocked()) {
      eventBus.emit("notify", {
        text: "Hire the Fisherman in Home Blueprints!",
        tone: "gold",
      });
      return false;
    }
    return true;
  }

  public collectElectricNet(): boolean {
    if (!this.electricNet.ready || this.electricNet.pendingFish <= 0) return false;
    const count = this.electricNet.pendingFish;
    if (!this.addItem("fish", count)) return false;

    this.electricNet = createDefaultElectricNet();
    this.electricNet.durationSec =
      CONFIG.FISHING_NET_SPEED_LEVELS[this.stats.fishingNetSpeedLevel].durationSec;
    eventBus.emit("sfx", "catch");
    eventBus.emit("fishing:changed", undefined);
    eventBus.emit("floatingText", {
      text: `+${count} Fish (Basket!)`,
      x: 1345,
      y: 470,
      color: "#a8f0e8",
    });
    this.save();
    return true;
  }

  // ==================== MARKET ====================

  public getItemSellPrice(id: ItemId): number {
    const base = ITEMS[id].value;
    if (base <= 0) return 0;
    if (id === this.stats.dailyHotItem) {
      return Math.ceil(base * CONFIG.MARKET_HOT_BONUS);
    }
    return base;
  }

  public sellItem(id: ItemId, count?: number): boolean {
    const owned = this.getItemCount(id);
    const qty = count !== undefined ? Math.min(owned, count) : owned;
    if (qty <= 0) return false;
    const unitPrice = this.getItemSellPrice(id);
    if (unitPrice <= 0) return false;
    if (!this.removeItem(id, qty)) return false;

    const earned = unitPrice * qty;
    this.stats.gold += earned;
    eventBus.emit("sfx", "coin");
    eventBus.emit("state:changed", undefined);
    eventBus.emit("notify", {
      text: `Sold ${qty}× ${ITEMS[id].name} for +${earned}g!`,
      tone: "gold",
    });
    this.save();
    return true;
  }

  public sellAllGoods(): number {
    let totalEarned = 0;
    const toSell: Array<{ id: ItemId; count: number }> = [];
    for (const slot of this.inventory) {
      if (slot && ITEMS[slot.id].value > 0 && ITEMS[slot.id].heals === 0) {
        toSell.push({ id: slot.id, count: slot.count });
      }
    }

    // If no non-food goods, allow selling raw fish too
    if (toSell.length === 0) {
      for (const slot of this.inventory) {
        if (slot && ITEMS[slot.id].value > 0) {
          toSell.push({ id: slot.id, count: slot.count });
        }
      }
    }

    for (const entry of toSell) {
      const unitPrice = this.getItemSellPrice(entry.id);
      if (this.removeItem(entry.id, entry.count)) {
        totalEarned += unitPrice * entry.count;
      }
    }

    if (totalEarned > 0) {
      this.stats.gold += totalEarned;
      eventBus.emit("sfx", "coin");
      eventBus.emit("state:changed", undefined);
      eventBus.emit("notify", {
        text: `Sold goods for +${totalEarned}g!`,
        tone: "gold",
      });
      this.save();
    } else {
      eventBus.emit("notify", { text: "Nothing to sell!", tone: "gold" });
    }
    return totalEarned;
  }

  public buyShopItem(id: ShopItemId): boolean {
    const item = SHOP_ITEMS[id];
    if (!item) return false;
    if (this.stats.gold < item.cost) {
      eventBus.emit("sfx", "error");
      eventBus.emit("notify", { text: "Not enough gold!", tone: "red" });
      return false;
    }

    if (item.energyRestore && this.stats.energy >= 100) {
      eventBus.emit("notify", { text: "Energy is already full!", tone: "gold" });
      return false;
    }
    if (item.hungerRestore && this.stats.hunger >= 100) {
      eventBus.emit("notify", { text: "Hunger is already full!", tone: "gold" });
      return false;
    }

    this.stats.gold -= item.cost;

    if (item.energyRestore) {
      this.stats.energy = clamp(this.stats.energy + item.energyRestore, 0, 100);
      eventBus.emit("notify", {
        text: `+${item.energyRestore} Energy!`,
        tone: "green",
      });
    }
    if (item.hungerRestore) {
      this.stats.hunger = clamp(this.stats.hunger + item.hungerRestore, 0, 100);
      eventBus.emit("notify", {
        text: `+${item.hungerRestore} Hunger!`,
        tone: "green",
      });
    }
    if (item.givesRandomCrops) {
      for (let i = 0; i < item.givesRandomCrops; i++) {
        const crop =
          CONFIG.FARM_CROPS[Math.floor(Math.random() * CONFIG.FARM_CROPS.length)];
        this.addItem(crop, 1, true);
      }
      eventBus.emit("notify", {
        text: `Received ${item.givesRandomCrops} fresh crops!`,
        tone: "green",
      });
    }

    eventBus.emit("sfx", "coin");
    eventBus.emit("state:changed", undefined);
    this.save();
    return true;
  }

  // ==================== UPGRADES ====================

  public buyMineUpgrade(type: MineUpgradeType): boolean {
    if (type === "cart") {
      const cur = CONFIG.MINE_LEVELS[this.stats.mineLevel];
      if (!cur.upgradeCost || this.stats.gold < cur.upgradeCost) return false;
      this.stats.gold -= cur.upgradeCost;
      this.stats.mineLevel++;
      eventBus.emit("notify", {
        text: `Carts upgraded to ${CONFIG.MINE_LEVELS[this.stats.mineLevel].carts}!`,
        tone: "green",
      });
    } else if (type === "speed") {
      const cur = CONFIG.MINE_SPEED_LEVELS[this.stats.mineSpeedLevel];
      if (!cur.upgradeCost || this.stats.gold < cur.upgradeCost) return false;
      this.stats.gold -= cur.upgradeCost;
      this.stats.mineSpeedLevel++;
      eventBus.emit("notify", {
        text: `Mine cart speed Lv.${this.stats.mineSpeedLevel + 1}!`,
        tone: "green",
      });
    } else if (type === "miner") {
      const next = CONFIG.MINE_MINER_LEVELS[this.stats.minerLevel];
      if (!next || this.stats.gold < next.cost) return false;
      this.stats.gold -= next.cost;
      this.stats.minerLevel++;
      this.mine.minerCountdown = CONFIG.MINE_MINER_CD_SEC;
      eventBus.emit("notify", {
        text: `Miner Gnome Lv.${this.stats.minerLevel} (${next.ore} ore / 10s)!`,
        tone: "green",
      });
    }

    eventBus.emit("sfx", "upgrade");
    eventBus.emit("state:changed", undefined);
    eventBus.emit("mine:changed", undefined);
    this.save();
    return true;
  }

  public buyFarmUpgrade(type: FarmUpgradeType): boolean {
    if (type === "plot") {
      const cur = CONFIG.FARM_PLOT_LEVELS[this.stats.farmPlotLevel];
      if (!cur.upgradeCost || this.stats.gold < cur.upgradeCost) return false;
      this.stats.gold -= cur.upgradeCost;
      this.stats.farmPlotLevel++;
      eventBus.emit("notify", {
        text: `Unlocked ${CONFIG.FARM_PLOT_LEVELS[this.stats.farmPlotLevel].slots} farm plots!`,
        tone: "green",
      });
    } else if (type === "scarecrow") {
      if (this.stats.farmScarecrow || this.stats.gold < CONFIG.FARM_SCARECROW_COST) {
        return false;
      }
      this.stats.gold -= CONFIG.FARM_SCARECROW_COST;
      this.stats.farmScarecrow = true;
      eventBus.emit("notify", {
        text: "Scarecrow placed! Crops grow 1 day faster!",
        tone: "green",
      });
    } else if (type === "gnome") {
      const next = CONFIG.FARM_GNOME_LEVELS[this.stats.farmGnomeLevel];
      if (!next || this.stats.gold < next.cost) return false;
      this.stats.gold -= next.cost;
      this.stats.farmGnomeLevel++;
      eventBus.emit("notify", {
        text: `Farmhand Lv.${this.stats.farmGnomeLevel} (+${next.crops} crops/day)!`,
        tone: "green",
      });
    }

    eventBus.emit("sfx", "upgrade");
    eventBus.emit("state:changed", undefined);
    eventBus.emit("farm:changed", undefined);
    this.save();
    return true;
  }

  public buyFishingUpgrade(type: FishingUpgradeType): boolean {
    if (type === "rod") {
      const cur = CONFIG.FISHING_ROD_LEVELS[this.stats.fishingRodLevel];
      if (!cur.upgradeCost || this.stats.gold < cur.upgradeCost) return false;
      this.stats.gold -= cur.upgradeCost;
      this.stats.fishingRodLevel++;
      const next = CONFIG.FISHING_ROD_LEVELS[this.stats.fishingRodLevel];
      eventBus.emit("notify", {
        text: `Fishing Rod Lv.${this.stats.fishingRodLevel + 1}: ${next.fishNormal} Fish (${next.fishPerfect} on Perfect)!`,
        tone: "green",
      });
    } else if (type === "net") {
      const next = CONFIG.FISHING_NET_LEVELS[this.stats.fishingNetLevel];
      if (!next || this.stats.gold < next.cost) return false;
      this.stats.gold -= next.cost;
      this.stats.fishingNetLevel++;
      this.electricNet.durationSec =
        CONFIG.FISHING_NET_SPEED_LEVELS[this.stats.fishingNetSpeedLevel].durationSec;
      eventBus.emit("notify", {
        text:
          this.stats.fishingNetLevel === 1
            ? `Hired Fisherman (${next.fishMin}–${next.fishMax} fish per catch)!`
            : `Fisherman Lv.${this.stats.fishingNetLevel} (${next.fishMin}–${next.fishMax} fish)!`,
        tone: "green",
      });
    } else if (type === "netSpeed") {
      if (this.stats.fishingNetLevel === 0) return false;
      const cur = CONFIG.FISHING_NET_SPEED_LEVELS[this.stats.fishingNetSpeedLevel];
      if (!cur.upgradeCost || this.stats.gold < cur.upgradeCost) return false;
      this.stats.gold -= cur.upgradeCost;
      this.stats.fishingNetSpeedLevel++;
      const next = CONFIG.FISHING_NET_SPEED_LEVELS[this.stats.fishingNetSpeedLevel];
      this.electricNet.durationSec = next.durationSec;
      eventBus.emit("notify", {
        text: `Fisherman's Gear upgraded (${next.durationSec}s catch cycle)!`,
        tone: "green",
      });
    }

    eventBus.emit("sfx", "upgrade");
    eventBus.emit("state:changed", undefined);
    eventBus.emit("fishing:changed", undefined);
    this.save();
    return true;
  }
}

export const gameStore = new GameStore();
