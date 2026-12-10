import type {
  CropId,
  ItemDefinition,
  ItemId,
  LocationId,
  RecipeDefinition,
  RecipeId,
  ShopItemDefinition,
  ShopItemId,
} from "../types";

export const GAME_CONSTANTS = {
  width: 1830,
  height: 920,
} as const;

export const THEME = {
  bgDark: 0x160e08,
  panelDark: 0x2a180c,
  panelMid: 0x422614,
  panelLight: 0x5c361c,
  panelHover: 0x734424,
  parchment: 0xf4e3be,
  parchmentDark: 0xe3cca0,
  parchmentBorder: 0xa67942,
  terracotta: 0xc45a34,
  sage: 0x5c7f3b,
  lakeTeal: 0x2d5e64,
  gold: 0xf2c95c,
  goldHex: "#f4d060",
  goldBorder: 0xc29032,
  goldBright: 0xffe28a,
  amberText: "#d8b47c",
  creamText: "#fff6dc",
  green: 0x52a858,
  greenHex: "#7bd47e",
  orange: 0xd9822b,
  red: 0xc94a38,
  redDark: 0x6b221a,
  redBorder: 0xc25444,
  blue: 0x4895b8,
  blueDark: 0x224c5c,
  blueLight: 0x6ab0c9,
  purple: 0x9b6b9e,
  fontFamily: "Georgia, 'Times New Roman', serif",
} as const;

export const CONFIG = {
  INITIAL_GOLD: 2000,
  INITIAL_HUNGER: 100,
  INITIAL_ENERGY: 100,

  ENERGY_COST_MINING: 10,
  ENERGY_COST_FISHING: 5,
  ENERGY_COST_NET: 8,
  ENERGY_COST_PLANT: 5,

  COOKING_TIME_SEC: 10,

  FISHING_AUTOFAIL_SEC: 7,
  FISHING_MARKER_SPEED: 78, // percent per second (smooth delta-based)
  FISHING_ZONE_WIDTH: 22,
  FISHING_PERFECT_WIDTH: 6,
  FISHING_ZONE_MIN: 12,
  FISHING_ZONE_MAX_START: 66,

  INVENTORY_SLOTS: 18,
  FARM_SLOTS: 8,

  TRANSITION_HALF_MS: 550,
  TRANSITION_HOLD_MS: 220,

  MINE_PAUSE_MS: 1800,
  MINE_LEVELS: [
    { carts: 1, oreMin: 1, oreMax: 3, upgradeCost: 50 },
    { carts: 2, oreMin: 2, oreMax: 6, upgradeCost: 100 },
    { carts: 3, oreMin: 3, oreMax: 9, upgradeCost: null },
  ],
  MINE_SPEED_LEVELS: [
    { travelMs: 4500, upgradeCost: 75 },
    { travelMs: 2800, upgradeCost: 125 },
    { travelMs: 1400, upgradeCost: null },
  ],
  MINE_MINER_LEVELS: [
    { ore: 2, cost: 150 },
    { ore: 4, cost: 250 },
    { ore: 6, cost: 400 },
  ],
  MINE_MINER_CD_SEC: 10,

  FARM_PLOT_LEVELS: [
    { slots: 3, upgradeCost: 50 },
    { slots: 4, upgradeCost: 75 },
    { slots: 5, upgradeCost: 100 },
    { slots: 6, upgradeCost: 125 },
    { slots: 7, upgradeCost: 150 },
    { slots: 8, upgradeCost: null },
  ],
  FARM_SCARECROW_COST: 150,
  FARM_GNOME_LEVELS: [
    { crops: 1, cost: 300 },
    { crops: 2, cost: 500 },
    { crops: 3, cost: 750 },
  ],
  FARM_CROPS: ["wheat", "cucumber", "tomato"] as CropId[],

  // Manual Fishing Rod progression (rewards active fishing over passive helper)
  FISHING_ROD_LEVELS: [
    { fishNormal: 1, fishPerfect: 2, zoneWidth: 22, perfectWidth: 6, upgradeCost: 100 },
    { fishNormal: 2, fishPerfect: 4, zoneWidth: 25, perfectWidth: 7.5, upgradeCost: 220 },
    { fishNormal: 3, fishPerfect: 6, zoneWidth: 28, perfectWidth: 9, upgradeCost: 420 },
    { fishNormal: 5, fishPerfect: 9, zoneWidth: 31, perfectWidth: 11, upgradeCost: null },
  ],

  // Hired Fisherman passive helper progression (balanced alongside Miner Gnome)
  FISHING_NET_LEVELS: [
    { fishMin: 1, fishMax: 2, cost: 150 },
    { fishMin: 2, fishMax: 4, cost: 280 },
    { fishMin: 3, fishMax: 5, cost: 460 },
  ],
  FISHING_NET_SPEED_LEVELS: [
    { durationSec: 18, upgradeCost: 120 },
    { durationSec: 13, upgradeCost: 240 },
    { durationSec: 9, upgradeCost: null },
  ],

  MARKET_HOT_BONUS: 1.25,
} as const;

export const CROP_EMOJI: Record<CropId, string> = {
  wheat: "🌾",
  cucumber: "🥒",
  tomato: "🍅",
};

export const CROP_GROW_DAYS: Record<CropId, number> = {
  wheat: 2,
  cucumber: 3,
  tomato: 3,
};

export const ITEMS: Record<ItemId, ItemDefinition> = {
  wheat: {
    id: "wheat",
    name: "Wheat",
    assetKey: "farm_wheat3",
    emoji: "🌾",
    value: 5,
    heals: 0,
    description: "Golden grain harvested on the farm.",
  },
  cucumber: {
    id: "cucumber",
    name: "Cucumber",
    assetKey: "farm_cucumber3",
    emoji: "🥒",
    value: 8,
    heals: 0,
    description: "Crisp green cucumber used in salads and soup.",
  },
  tomato: {
    id: "tomato",
    name: "Tomato",
    assetKey: "farm_tomato3",
    emoji: "🍅",
    value: 10,
    heals: 0,
    description: "Juicy red tomato packed with flavor.",
  },
  ore: {
    id: "ore",
    name: "Ore",
    assetKey: "mine_cart_full",
    emoji: "🪨",
    value: 15,
    heals: 0,
    description: "Valuable raw ore mined from the shaft.",
  },
  fish: {
    id: "fish",
    name: "Fish",
    assetKey: null,
    emoji: "🐟",
    value: 12,
    heals: 20,
    description: "Fresh catch. Eat raw (+20 hunger) or cook.",
  },
  salad: {
    id: "salad",
    name: "Salad",
    assetKey: null,
    emoji: "🥗",
    value: 22,
    heals: 18,
    description: "Fresh garden salad (+18 hunger).",
  },
  fries: {
    id: "fries",
    name: "Fried Fish",
    assetKey: null,
    emoji: "🍣",
    value: 26,
    heals: 25,
    description: "Crispy golden fried fish (+25 hunger).",
  },
  bread: {
    id: "bread",
    name: "Bread",
    assetKey: null,
    emoji: "🍞",
    value: 20,
    heals: 30,
    description: "Warm home-baked loaf (+30 hunger).",
  },
  soup: {
    id: "soup",
    name: "Soup",
    assetKey: null,
    emoji: "🍲",
    value: 65,
    heals: 45,
    description: "Hearty fisherman's stew (+45 hunger).",
  },
};

export const SELLABLE_ROTATION: ItemId[] = [
  "wheat",
  "cucumber",
  "tomato",
  "ore",
  "fish",
];

export const RECIPES: Record<RecipeId, RecipeDefinition> = {
  salad: {
    id: "salad",
    name: "Salad",
    needs: { cucumber: 1, tomato: 1 },
    heals: 18,
    cookTimeSec: 8,
    result: "salad",
    emoji: "🥗",
  },
  fries: {
    id: "fries",
    name: "Fried Fish",
    needs: { fish: 1, wheat: 1 },
    heals: 25,
    cookTimeSec: 10,
    result: "fries",
    emoji: "🍣",
  },
  bread: {
    id: "bread",
    name: "Bread",
    needs: { wheat: 3 },
    heals: 30,
    cookTimeSec: 10,
    result: "bread",
    emoji: "🍞",
  },
  soup: {
    id: "soup",
    name: "Soup",
    needs: { fish: 3, cucumber: 1, tomato: 1 },
    heals: 45,
    cookTimeSec: 12,
    result: "soup",
    emoji: "🍲",
  },
};

export const SHOP_ITEMS: Record<ShopItemId, ShopItemDefinition> = {
  coffee: {
    id: "coffee",
    name: "Energy Tonic",
    emoji: "☕",
    cost: 25,
    description: "Restores +40 Energy immediately",
    energyRestore: 40,
  },
  ration: {
    id: "ration",
    name: "Trail Ration",
    emoji: "🥪",
    cost: 30,
    description: "Restores +35 Hunger immediately",
    hungerRestore: 35,
  },
  seed_pack: {
    id: "seed_pack",
    name: "Harvest Crate",
    emoji: "🧺",
    cost: 28,
    description: "3 random fresh crops to inventory",
    givesRandomCrops: 3,
  },
};

export interface LocationMeta {
  id: LocationId;
  name: string;
  emoji: string;
  shortcut: string;
  description: string;
}

export const LOCATIONS: LocationMeta[] = [
  {
    id: "home",
    name: "Home",
    emoji: "🏠",
    shortcut: "1",
    description: "Sleep, cook meals & buy upgrades",
  },
  {
    id: "mine",
    name: "Mine",
    emoji: "⛏️",
    shortcut: "2",
    description: "Send ore carts & manage miner gnome",
  },
  {
    id: "farm",
    name: "Farm",
    emoji: "🌾",
    shortcut: "3",
    description: "Plant & harvest crops across days",
  },
  {
    id: "fishing",
    name: "Fishing",
    emoji: "🎣",
    shortcut: "4",
    description: "Cast your rod from the pier or hire a fisherman",
  },
  {
    id: "market",
    name: "Market",
    emoji: "🛒",
    shortcut: "5",
    description: "Sell goods for gold & buy supplies",
  },
];
