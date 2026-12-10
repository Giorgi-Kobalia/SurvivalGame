import { CONFIG, SELLABLE_ROTATION } from "../constants";
import type {
  CookingState,
  CropPlot,
  ElectricNetState,
  InventorySlot,
  ItemId,
  PlayerStats,
  SaveDataV4,
} from "../types";

const SAVE_KEY = "farmgame_save";
const SAVE_VERSION = 4;

export function createDefaultStats(): PlayerStats {
  return {
    hunger: CONFIG.INITIAL_HUNGER,
    energy: CONFIG.INITIAL_ENERGY,
    day: 1,
    gold: CONFIG.INITIAL_GOLD,
    mineLevel: 0,
    mineSpeedLevel: 0,
    minerLevel: 0,
    farmPlotLevel: 0,
    farmScarecrow: false,
    farmGnomeLevel: 0,
    fishingRodLevel: 0,
    fishingNetLevel: 0,
    fishingNetSpeedLevel: 0,
    dailyHotItem: SELLABLE_ROTATION[0],
  };
}

export function createDefaultCooking(): CookingState {
  return {
    active: false,
    ready: false,
    recipeId: null,
    remainingSec: 0,
    totalSec: CONFIG.COOKING_TIME_SEC,
  };
}

export function createDefaultElectricNet(): ElectricNetState {
  return {
    active: false,
    ready: false,
    elapsedSec: 0,
    durationSec: CONFIG.FISHING_NET_SPEED_LEVELS[0].durationSec,
    pendingFish: 0,
  };
}

export function saveGameData(data: Omit<SaveDataV4, "v">): void {
  try {
    const payload: SaveDataV4 = {
      v: SAVE_VERSION,
      ...data,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function loadGameData(): Partial<SaveDataV4> | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveDataV4> & { v?: number };
    if (!parsed || typeof parsed !== "object" || !parsed.v || parsed.v < 3) {
      localStorage.removeItem(SAVE_KEY);
      return null;
    }

    const defaults = createDefaultStats();
    const s = parsed.state as Partial<PlayerStats> | undefined;
    const mergedState: PlayerStats = {
      hunger: typeof s?.hunger === "number" ? s.hunger : defaults.hunger,
      energy: typeof s?.energy === "number" ? s.energy : defaults.energy,
      day: typeof s?.day === "number" ? s.day : defaults.day,
      gold: typeof s?.gold === "number" ? s.gold : defaults.gold,
      mineLevel: typeof s?.mineLevel === "number" ? s.mineLevel : 0,
      mineSpeedLevel: typeof s?.mineSpeedLevel === "number" ? s.mineSpeedLevel : 0,
      minerLevel: typeof s?.minerLevel === "number" ? s.minerLevel : 0,
      farmPlotLevel: typeof s?.farmPlotLevel === "number" ? s.farmPlotLevel : 0,
      farmScarecrow: Boolean(s?.farmScarecrow),
      farmGnomeLevel: typeof s?.farmGnomeLevel === "number" ? s.farmGnomeLevel : 0,
      fishingRodLevel: typeof s?.fishingRodLevel === "number" ? s.fishingRodLevel : 0,
      fishingNetLevel: typeof s?.fishingNetLevel === "number" ? s.fishingNetLevel : 0,
      fishingNetSpeedLevel:
        typeof s?.fishingNetSpeedLevel === "number" ? s.fishingNetSpeedLevel : 0,
      dailyHotItem:
        s?.dailyHotItem && SELLABLE_ROTATION.includes(s.dailyHotItem as ItemId)
          ? (s.dailyHotItem as ItemId)
          : defaults.dailyHotItem,
    };

    const inventory: Array<InventorySlot | null> = Array.from(
      { length: CONFIG.INVENTORY_SLOTS },
      (_, i) => (Array.isArray(parsed.inventory) ? parsed.inventory[i] ?? null : null)
    );

    const farm: Array<CropPlot | null> = Array.from(
      { length: CONFIG.FARM_SLOTS },
      (_, i) => (Array.isArray(parsed.farm) ? parsed.farm[i] ?? null : null)
    );

    return {
      state: mergedState,
      inventory,
      farm,
      cooking: parsed.cooking ?? createDefaultCooking(),
      electricNet: parsed.electricNet ?? createDefaultElectricNet(),
    };
  } catch {
    return null;
  }
}

export function clearGameData(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
