export const bg_manifest = {
  bg_home: "./images/home.jpg",
  bg_mine: "./images/mine.jpg",
  bg_farm: "./images/farm.jpg",
  bg_fishing: "./images/fishing.jpg",
  bg_market: "./images/market.jpg",
  pointer: "./images/pointer.png",
} as const;

export const home_manifest = {
  home_trees: "./images/homeItems/trees.png",
  home_hammock: "./images/homeItems/hammock.png",
  home_boiler: "./images/homeItems/boiler.png",
  home_blueprint: "./images/homeItems/blueprint.png",
  home_sky: "./images/homeItems/sky.png",
  home_birds_sheet: "./images/homeItems/birds.json",
  home_fire_sheet: "./images/homeItems/fire.json",
} as const;

export const mine_manifest = {
  mine_sky: "./images/mineItems/skyMine.png",
  mine_back: "./images/mineItems/mineBack.png",
  mine_front: "./images/mineItems/mineFront.png",
  mine_cart: "./images/mineItems/cart.png",
  mine_cart_full: "./images/mineItems/cartFull.png",
  mine_cart_sheet: "./images/mineItems/cartG.json",
  mine_cart_full_sheet: "./images/mineItems/cartFullG.json",
} as const;

export const farm_manifest = {
  farm_sky: "./images/farmItems/sky.png",
  farm_windmill: "./images/farmItems/windmill.png",
  farm_stickman: "./images/farmItems/stickman.png",
  farm_seed: "./images/farmItems/seed.png",
  farm_wheat1: "./images/farmItems/wheat1.png",
  farm_wheat2: "./images/farmItems/wheat2.png",
  farm_wheat3: "./images/farmItems/wheat3.png",
  farm_cucumber1: "./images/farmItems/cucumber1.png",
  farm_cucumber2: "./images/farmItems/cucumber2.png",
  farm_cucumber3: "./images/farmItems/cucumber3.png",
  farm_tomato1: "./images/farmItems/tomato1.png",
  farm_tomato2: "./images/farmItems/tomato2.png",
  farm_tomato3: "./images/farmItems/tomato3.png",
} as const;

export const ALL_ASSETS_MANIFEST = {
  ...bg_manifest,
  ...home_manifest,
  ...mine_manifest,
  ...farm_manifest,
} as const;
