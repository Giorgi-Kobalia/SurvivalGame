export type LocationId = "home" | "mine" | "farm" | "fishing" | "market";

export type CropId = "wheat" | "cucumber" | "tomato";

export type FoodId = "fish" | "salad" | "fries" | "bread" | "soup";

export type ItemId = CropId | "ore" | FoodId;

export type RecipeId = "salad" | "fries" | "bread" | "soup";

export type ShopItemId = "coffee" | "ration" | "seed_pack";

export type MineUpgradeType = "cart" | "speed" | "miner";
export type FarmUpgradeType = "plot" | "scarecrow" | "gnome";
export type FishingUpgradeType = "rod" | "net" | "netSpeed";

export interface ItemDefinition {
  id: ItemId;
  name: string;
  assetKey: string | null;
  emoji: string;
  value: number;
  heals: number;
  description: string;
}

export interface RecipeDefinition {
  id: RecipeId;
  name: string;
  needs: Partial<Record<ItemId, number>>;
  heals: number;
  cookTimeSec: number;
  result: ItemId;
  emoji: string;
}

export interface ShopItemDefinition {
  id: ShopItemId;
  name: string;
  emoji: string;
  cost: number;
  description: string;
  energyRestore?: number;
  hungerRestore?: number;
  givesRandomCrops?: number;
}

export interface InventorySlot {
  id: ItemId;
  count: number;
}

export interface CropPlot {
  type: CropId;
  dayPlanted: number;
  stage: 1 | 2 | 3;
}

export interface CookingState {
  active: boolean;
  ready: boolean;
  recipeId: RecipeId | null;
  remainingSec: number;
  totalSec: number;
}

export interface MineRunState {
  active: boolean;
  phase: "idle" | "going" | "mining" | "returning";
  elapsedMs: number;
  travelMs: number;
  minePauseMs: number;
  totalMs: number;
  cartProgress: number; // 0 = home position, 1 = inside mine
  minerCountdown: number;
}

export interface ElectricNetState {
  active: boolean;
  ready: boolean;
  elapsedSec: number;
  durationSec: number;
  pendingFish: number;
}

export interface PlayerStats {
  hunger: number;
  energy: number;
  day: number;
  gold: number;
  mineLevel: number;
  mineSpeedLevel: number;
  minerLevel: number;
  farmPlotLevel: number;
  farmScarecrow: boolean;
  farmGnomeLevel: number;
  fishingRodLevel: number;
  fishingNetLevel: number;
  fishingNetSpeedLevel: number;
  dailyHotItem: ItemId;
}

export interface SaveDataV4 {
  v: number;
  state: PlayerStats;
  inventory: Array<InventorySlot | null>;
  farm: Array<CropPlot | null>;
  cooking?: CookingState;
  electricNet?: ElectricNetState;
}

export interface FloatingTextPayload {
  text: string;
  x: number;
  y: number;
  color?: string;
}

export interface TooltipPayload {
  text: string;
  subtext?: string;
  x: number;
  y: number;
}

export type SfxName =
  | "click"
  | "hover"
  | "modal_open"
  | "modal_close"
  | "bag_open"
  | "bag_close"
  | "footstep"
  | "coin"
  | "harvest"
  | "plant"
  | "mine"
  | "cart_tick"
  | "cart_return"
  | "pickaxe"
  | "gnome_voice"
  | "scarecrow"
  | "farmer_voice"
  | "fisherman_voice"
  | "villager_chat"
  | "water_pour"
  | "cook_start"
  | "cook_done"
  | "eat"
  | "splash"
  | "catch"
  | "perfect"
  | "fish_miss"
  | "sleep"
  | "upgrade"
  | "vendor_greet"
  | "dog_bark"
  | "cat_meow"
  | "pet_play"
  | "error"
  | "teleport";
