import { Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import {
  createHudIcon,
  createItemIcon,
  createShopIcon,
  FarmerVisual,
  FishermanHutVisual,
  FishermanVisual,
  HomePetsVisual,
  MarketVendorVisual,
  MinerGnomeVisual,
  TackleBoxVisual,
  VillagerVisual,
} from "../art";
import {
  CONFIG,
  GAME_CONSTANTS,
  ITEMS,
  LOCATIONS,
  RECIPES,
  SHOP_ITEMS,
  THEME,
} from "../constants";
import { eventBus, type GameEvents } from "../core";
import { gameStore } from "../systems";
import type { ItemId, LocationId, RecipeId, ShopItemId } from "../types";
import {
  createUiButton,
  drawParchmentPanel,
  drawWoodPanel,
  TEXT_RESOLUTION,
} from "./components";

type ModalPayload = GameEvents["modal:open"];

export class ModalManager {
  public readonly container = new Container();
  private backdrop = new Graphics();
  private contentLayer = new Container();
  private activeModal: ModalPayload | null = null;

  constructor() {
    this.backdrop
      .rect(0, 0, GAME_CONSTANTS.width, GAME_CONSTANTS.height)
      .fill({ color: 0x160c05, alpha: 0.64 });
    this.backdrop.eventMode = "static";
    this.backdrop.on("pointertap", () => this.close());

    this.container.addChild(this.backdrop, this.contentLayer);
    this.container.visible = false;

    eventBus.on("modal:open", (payload) => this.open(payload));
    eventBus.on("modal:close", () => this.close());
  }

  public isOpen(): boolean {
    return this.activeModal !== null;
  }

  public open(payload: ModalPayload): void {
    const wasOpen = this.activeModal !== null;
    this.activeModal = payload;
    this.container.visible = true;
    eventBus.emit("tooltip:hide", undefined);
    if (!wasOpen && payload.type !== "market") {
      eventBus.emit("sfx", "modal_open");
    }
    this.renderCurrent();
  }

  public close(): void {
    if (this.activeModal !== null) {
      eventBus.emit("sfx", "modal_close");
    }
    this.activeModal = null;
    this.container.visible = false;
    this.contentLayer.removeChildren();
  }

  private renderCurrent(): void {
    if (!this.activeModal) return;
    this.contentLayer.removeChildren();

    switch (this.activeModal.type) {
      case "teleports":
        this.renderTeleports();
        break;
      case "recipes":
        this.renderRecipes();
        break;
      case "upgrades":
        this.renderUpgrades();
        break;
      case "seed-picker":
        this.renderSeedPicker(this.activeModal.plotIndex);
        break;
      case "market":
        this.renderMarket();
        break;
      case "confirm-reset":
        this.renderConfirmReset();
        break;
    }
  }

  private createModalFrame(
    title: string,
    width: number,
    height: number,
    subtitle?: string,
    headerIcon?: Container
  ): Container {
    const panel = new Container();
    panel.position.set(
      (GAME_CONSTANTS.width - width) / 2,
      (GAME_CONSTANTS.height - height) / 2
    );

    // Carved medieval oak timber frame with wood planks, grain & forged iron corner brackets
    const shadow = new Graphics();
    shadow.roundRect(7, 11, width, height, 14).fill({ color: 0x0e0703, alpha: 0.48 });

    const bg = new Graphics();
    drawWoodPanel(bg, width, height, {
      radius: 14,
      fillColor: 0x452813,
      borderColor: 0xc29032,
      borderWidth: 2.5,
      planks: true,
      grain: true,
      rivets: false,
      brackets: true,
      shadow: false,
    });
    // Stop clicks inside panel from closing modal
    bg.eventMode = "static";
    bg.on("pointertap", (e) => e.stopPropagation());
    panel.addChild(shadow, bg);

    // Title + optional hand-drawn emblem
    const titleText = new Text({
      text: title,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 24,
        fontWeight: "bold",
        fill: "#fae298",
        letterSpacing: 1.8,
      },
    });
    titleText.resolution = TEXT_RESOLUTION;
    titleText.anchor.set(0.5, 0.5);
    const titleY = 33;

    if (headerIcon) {
      const totalW = headerIcon.width + 12 + titleText.width;
      const leftX = width / 2 - totalW / 2;
      headerIcon.position.set(leftX + headerIcon.width / 2, titleY);
      titleText.position.set(leftX + headerIcon.width + 12 + titleText.width / 2, titleY);
      panel.addChild(headerIcon, titleText);
    } else {
      titleText.position.set(width / 2, titleY);
      panel.addChild(titleText);
    }

    if (subtitle) {
      const sub = new Text({
        text: subtitle,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 14,
          fill: "#e0be86",
        },
      });
      sub.resolution = TEXT_RESOLUTION;
      sub.anchor.set(0.5, 0);
      sub.position.set(width / 2, 54);
      panel.addChild(sub);
    }

    // Carved wooden divider groove
    const dividerY = subtitle ? 80 : 62;
    const divider = new Graphics();
    divider
      .moveTo(26, dividerY)
      .lineTo(width - 26, dividerY)
      .stroke({ color: 0x261408, width: 2 });
    divider
      .moveTo(26, dividerY + 1.5)
      .lineTo(width - 26, dividerY + 1.5)
      .stroke({ color: 0xb88635, width: 1.2, alpha: 0.65 });
    panel.addChild(divider);

    // Close button
    const closeBtn = createUiButton({
      width: 36,
      height: 36,
      label: "✕",
      variant: "red",
      fontSize: 16,
      onClick: () => this.close(),
    });
    closeBtn.position.set(width - 54, 16);
    panel.addChild(closeBtn);

    this.contentLayer.addChild(panel);
    return panel;
  }

  // ==================== LAYERED WORLD MAP THUMBNAIL ====================

  /**
   * Composites the actual layered scene sprites (house, mine cave & carts,
   * windmill & crops, fishing hut & tackle box, workers) scaled cleanly into
   * the World Map preview thumbnail with ZERO darkening vignette!
   */
  private createLocationThumbnail(
    locId: LocationId,
    thumbW: number,
    thumbH: number
  ): Container {
    const thumbContainer = new Container();

    const thumbMask = new Graphics()
      .roundRect(0, 0, thumbW, thumbH, 8)
      .fill(0xffffff);

    const sceneLayer = new Container();
    const scale = Math.max(
      thumbW / GAME_CONSTANTS.width,
      thumbH / GAME_CONSTANTS.height
    );
    sceneLayer.scale.set(scale);
    sceneLayer.position.set(
      (thumbW - GAME_CONSTANTS.width * scale) / 2,
      (thumbH - GAME_CONSTANTS.height * scale) / 2
    );

    const bg = new Sprite(Assets.get(`bg_${locId}`));
    bg.width = GAME_CONSTANTS.width;
    bg.height = GAME_CONSTANTS.height;
    sceneLayer.addChild(bg);

    if (locId === "home") {
      const sky = new Sprite(Assets.get("home_sky"));
      sky.position.set(962, 100);
      const trees = new Sprite(Assets.get("home_trees"));
      trees.position.set(132, 80);
      const hammock = new Sprite(Assets.get("home_hammock"));
      hammock.position.set(265, 580);
      const boiler = new Sprite(Assets.get("home_boiler"));
      boiler.position.set(740, 540);
      const blueprint = new Sprite(Assets.get("home_blueprint"));
      blueprint.position.set(1500, 490);
      const pets = new HomePetsVisual();
      pets.container.position.set(1205, 832);
      sceneLayer.addChild(sky, trees, hammock, boiler, blueprint, pets.container);
    } else if (locId === "mine") {
      const sky = new Sprite(Assets.get("mine_sky"));
      sky.position.set(260, 140);
      const mineBack = new Sprite(Assets.get("mine_back"));
      mineBack.position.set(930, 50);
      sceneLayer.addChild(sky, mineBack);

      const cartsCount = gameStore.getActiveCartCount();
      for (let i = 0; i < cartsCount; i++) {
        const cart = new Sprite(Assets.get("mine_cart"));
        cart.anchor.set(0, 1);
        cart.position.set(435 + i * 222, 724);
        sceneLayer.addChild(cart);
      }

      const mineFront = new Sprite(Assets.get("mine_front"));
      mineFront.position.set(1330, 270);
      sceneLayer.addChild(mineFront);

      if (gameStore.stats.minerLevel > 0) {
        const gnome = new MinerGnomeVisual();
        gnome.container.position.set(1432, 855);
        sceneLayer.addChild(gnome.container);
      }
    } else if (locId === "farm") {
      const windmill = new Sprite(Assets.get("farm_windmill"));
      windmill.anchor.set(0.5);
      windmill.position.set(1322, 359);
      const sky = new Sprite(Assets.get("farm_sky"));
      sky.position.set(1300, 80);
      sceneLayer.addChild(windmill, sky);

      if (gameStore.stats.farmScarecrow) {
        const scarecrow = new Sprite(Assets.get("farm_stickman"));
        scarecrow.anchor.set(0.5, 1);
        scarecrow.position.set(452, 645);
        sceneLayer.addChild(scarecrow);
      }

      if (gameStore.stats.farmGnomeLevel > 0) {
        const farmer = new FarmerVisual();
        farmer.container.position.set(220, 778);
        sceneLayer.addChild(farmer.container);
      }

      const unlocked = gameStore.getUnlockedFarmSlots();
      const stepX = 1100 / CONFIG.FARM_SLOTS;
      for (let i = 0; i < unlocked; i++) {
        const crop = gameStore.farm[i];
        const key = crop ? `farm_${crop.type}${crop.stage}` : "farm_seed";
        const sp = new Sprite(Assets.get(key));
        sp.anchor.set(0.5, 1);
        sp.position.set(350 + stepX * (i + 0.5), 786);
        sceneLayer.addChild(sp);
      }
    } else if (locId === "fishing") {
      const sky = new Sprite(Assets.get("home_sky"));
      sky.alpha = 0.88;
      sky.position.set(220, 82);
      const hut = new FishermanHutVisual(false);
      hut.container.position.set(405, 622);
      hut.container.scale.set(0.96);
      const tackleBox = new TackleBoxVisual();
      tackleBox.container.position.set(785, 678);
      sceneLayer.addChild(sky, hut.container, tackleBox.container);

      if (gameStore.stats.fishingNetLevel > 0) {
        const fisherman = new FishermanVisual();
        fisherman.container.position.set(1345, 668);
        sceneLayer.addChild(fisherman.container);
      }
    } else if (locId === "market") {
      const sky = new Sprite(Assets.get("home_sky"));
      sky.alpha = 0.9;
      sky.position.set(240, 88);
      const vendor = new MarketVendorVisual();
      vendor.container.position.set(1235, 624);
      vendor.container.scale.set(1.16);
      const woman = new VillagerVisual("woman_basket");
      woman.container.position.set(888, 768);
      woman.container.scale.set(1.06);
      const lantern = new Graphics();
      lantern.circle(1008, 544, 48).fill({ color: 0xffd26a, alpha: 0.25 });
      sceneLayer.addChild(sky, vendor.container, lantern, woman.container);
    }

    sceneLayer.mask = thumbMask;

    const frameBorder = new Graphics()
      .roundRect(0, 0, thumbW, thumbH, 8)
      .stroke({ color: 0x9c7036, width: 1.6, alpha: 0.85 });

    thumbContainer.addChild(thumbMask, sceneLayer, frameBorder);
    return thumbContainer;
  }

  // ==================== TELEPORTS (WORLD MAP) ====================

  private renderTeleports(): void {
    const panelW = 1084;
    const panelH = 388;
    const panel = this.createModalFrame(
      "WORLD MAP",
      panelW,
      panelH,
      "Choose your destination along the valley trail (or press keys 1–5)",
      createHudIcon("compass", 30)
    );

    const cardW = 192;
    const cardH = 250;
    const gap = 16;
    const startX = (panelW - (cardW * 5 + gap * 4)) / 2;
    const topY = 102;

    LOCATIONS.forEach((loc, idx) => {
      const isHere = gameStore.currentLocation === loc.id;
      const card = new Container();
      card.position.set(startX + idx * (cardW + gap), topY);

      const bg = new Graphics();
      const drawBorder = (hovered: boolean) => {
        drawWoodPanel(bg, cardW, cardH, {
          radius: 12,
          fillColor: hovered && !isHere ? 0x61391c : 0x3b2210,
          borderColor: isHere ? 0x82ba63 : hovered ? THEME.goldBright : 0xb88635,
          borderWidth: isHere ? 2.5 : hovered ? 2.4 : 1.7,
          planks: true,
          grain: true,
          rivets: false,
          shadow: true,
        });
      };
      drawBorder(false);
      card.addChild(bg);

      const thumbW = cardW - 14;
      const thumbH = 106;
      const thumb = this.createLocationThumbnail(loc.id, thumbW, thumbH);
      thumb.position.set(7, 7);
      card.addChild(thumb);

      // Hotkey pill in top-left of thumbnail
      const keyPill = new Graphics()
        .roundRect(12, 12, 24, 21, 6)
        .fill({ color: 0x321c0d, alpha: 0.92 })
        .stroke({ color: THEME.goldBorder, width: 1.3 });
      const keyText = new Text({
        text: loc.shortcut,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12,
          fontWeight: "bold",
          fill: THEME.goldHex,
        },
      });
      keyText.resolution = TEXT_RESOLUTION;
      keyText.anchor.set(0.5);
      keyText.position.set(24, 22.5);
      card.addChild(keyPill, keyText);

      // Status badge in top-right if applicable
      let badgeTextStr: string | null = null;
      let badgeFill = 0x325729;
      if (isHere) {
        badgeTextStr = "HERE";
        badgeFill = 0x325729;
      } else if (loc.id === "home" && gameStore.cooking.ready) {
        badgeTextStr = "Dish Ready";
        badgeFill = 0x325729;
      } else if (loc.id === "farm" && gameStore.getReadyCropCount() > 0) {
        badgeTextStr = `${gameStore.getReadyCropCount()} Ready`;
        badgeFill = 0x3b6327;
      } else if (
        loc.id === "fishing" &&
        gameStore.electricNet.ready &&
        gameStore.electricNet.pendingFish > 0
      ) {
        badgeTextStr = `${gameStore.electricNet.pendingFish} Fish`;
        badgeFill = 0x265259;
      }

      if (badgeTextStr) {
        const bt = new Text({
          text: badgeTextStr,
          style: {
            fontFamily: THEME.fontFamily,
            fontSize: 11,
            fontWeight: "bold",
            fill: "#eaffef",
          },
        });
        bt.resolution = TEXT_RESOLUTION;
        const bw = bt.width + 14;
        const badgeBg = new Graphics()
          .roundRect(cardW - bw - 12, 12, bw, 21, 9)
          .fill({ color: badgeFill, alpha: 0.95 })
          .stroke({ color: 0x9cd98c, width: 1 });
        bt.anchor.set(0.5);
        bt.position.set(cardW - bw / 2 - 12, 22.5);
        card.addChild(badgeBg, bt);
      }

      const title = new Text({
        text: loc.name,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 20,
          fontWeight: "bold",
          fill: isHere ? "#b8f2b0" : "#fae298",
        },
      });
      title.resolution = TEXT_RESOLUTION;
      title.anchor.set(0.5, 0);
      title.position.set(cardW / 2, 124);
      card.addChild(title);

      const desc = new Text({
        text: loc.description,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12.5,
          fill: "#e0c494",
          align: "center",
          wordWrap: true,
          wordWrapWidth: cardW - 22,
        },
      });
      desc.resolution = TEXT_RESOLUTION;
      desc.anchor.set(0.5, 0);
      desc.position.set(cardW / 2, 156);
      card.addChild(desc);

      const footer = new Text({
        text: isHere ? "Current location" : "Travel here →",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12.5,
          fontWeight: "bold",
          fill: isHere ? "#92d989" : "#f4d060",
        },
      });
      footer.resolution = TEXT_RESOLUTION;
      footer.anchor.set(0.5, 1);
      footer.position.set(cardW / 2, cardH - 13);
      card.addChild(footer);

      if (isHere) {
        card.alpha = 0.88;
      } else {
        card.eventMode = "static";
        card.cursor = "pointer";
        card.on("pointerover", () => {
          drawBorder(true);
          card.y = topY - 4;
        });
        card.on("pointerout", () => {
          drawBorder(false);
          card.y = topY;
        });
        card.on("pointertap", (e) => {
          e.stopPropagation();
          eventBus.emit("sfx", "click");
          this.close();
          eventBus.emit("scene:request", loc.id);
        });
      }

      panel.addChild(card);
    });
  }

  // ==================== RECIPES ====================

  private renderRecipes(): void {
    const panel = this.createModalFrame(
      "BOILER RECIPES",
      790,
      332,
      "Cook raw ingredients into hearty village meals that restore hunger",
      createItemIcon("soup", 32)
    );

    const recipeIds = Object.keys(RECIPES) as RecipeId[];
    const btnW = 172;
    const btnH = 186;
    const gap = 16;
    const startX = (790 - (btnW * recipeIds.length + gap * (recipeIds.length - 1))) / 2;

    recipeIds.forEach((id, idx) => {
      const r = RECIPES[id];
      const canCraft = gameStore.canCraftRecipe(id);
      const needsStr = (Object.entries(r.needs) as Array<[ItemId, number]>)
        .map(([itemId, qty]) => {
          const owned = gameStore.getItemCount(itemId);
          return `${ITEMS[itemId].name}: ${owned}/${qty}`;
        })
        .join("\n");

      const btn = createUiButton({
        width: btnW,
        height: btnH,
        label: r.name,
        sublabel: `${needsStr}\nTime: ${r.cookTimeSec}s`,
        badge: `+${r.heals} Hunger`,
        badgeColor: canCraft ? "#3b6e2a" : "#92de84",
        disabled: !canCraft,
        variant: canCraft ? "parchment" : "neutral",
        fontSize: 17,
        icon: createItemIcon(r.result, 50),
        onClick: () => {
          gameStore.startCooking(id);
        },
      });
      btn.position.set(startX + idx * (btnW + gap), 108);
      panel.addChild(btn);
    });
  }

  // ==================== UPGRADES ====================

  private renderUpgrades(): void {
    const gold = gameStore.stats.gold;
    const panel = this.createModalFrame(
      "VILLAGE BLUEPRINTS",
      836,
      592,
      `Available Treasury: ${gold}g`,
      createHudIcon("coin", 28)
    );

    const addSectionLabel = (text: string, y: number) => {
      const t = new Text({
        text,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 15,
          fontWeight: "bold",
          fill: "#f0d38c",
          letterSpacing: 1.3,
        },
      });
      t.resolution = TEXT_RESOLUTION;
      t.position.set(36, y);
      panel.addChild(t);
    };

    const btnW = 244;
    const btnH = 100;
    const gap = 16;
    const startX = 36;

    // --- SECTION 1: MINE ---
    addSectionLabel("MINE WORKS", 96);

    const curCart = CONFIG.MINE_LEVELS[gameStore.stats.mineLevel];
    const nextCart = CONFIG.MINE_LEVELS[gameStore.stats.mineLevel + 1];
    const maxCart = curCart.upgradeCost === null;
    const cartBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `Ore Carts (Lv.${gameStore.stats.mineLevel + 1})`,
      sublabel: maxCart
        ? `MAX (${curCart.carts} carts)`
        : `${nextCart.carts} carts (${nextCart.oreMin}–${nextCart.oreMax} ore) · ${curCart.upgradeCost}g`,
      disabled: maxCart || gold < (curCart.upgradeCost ?? 0),
      variant: "gold",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyMineUpgrade("cart")) this.renderCurrent();
      },
    });
    cartBtn.position.set(startX, 124);

    const curSpeed = CONFIG.MINE_SPEED_LEVELS[gameStore.stats.mineSpeedLevel];
    const nextSpeed = CONFIG.MINE_SPEED_LEVELS[gameStore.stats.mineSpeedLevel + 1];
    const maxSpeed = curSpeed.upgradeCost === null;
    const speedBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `Track Speed (Lv.${gameStore.stats.mineSpeedLevel + 1})`,
      sublabel: maxSpeed
        ? `MAX (${curSpeed.travelMs / 1000}s)`
        : `${nextSpeed.travelMs / 1000}s travel · ${curSpeed.upgradeCost}g`,
      disabled: maxSpeed || gold < (curSpeed.upgradeCost ?? 0),
      variant: "gold",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyMineUpgrade("speed")) this.renderCurrent();
      },
    });
    speedBtn.position.set(startX + btnW + gap, 124);

    const nextMiner = CONFIG.MINE_MINER_LEVELS[gameStore.stats.minerLevel];
    const maxMiner = !nextMiner;
    const minerBtn = createUiButton({
      width: btnW,
      height: btnH,
      label:
        gameStore.stats.minerLevel === 0
          ? "Hire Miner Gnome"
          : `Miner Gnome (Lv.${gameStore.stats.minerLevel})`,
      sublabel: maxMiner
        ? `MAX (${CONFIG.MINE_MINER_LEVELS[CONFIG.MINE_MINER_LEVELS.length - 1].ore} ore/10s)`
        : `${nextMiner.ore} ore / 10s · ${nextMiner.cost}g`,
      disabled: maxMiner || gold < (nextMiner?.cost ?? 0),
      variant: "gold",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyMineUpgrade("miner")) this.renderCurrent();
      },
    });
    minerBtn.position.set(startX + (btnW + gap) * 2, 124);

    panel.addChild(cartBtn, speedBtn, minerBtn);

    // --- SECTION 2: FARM ---
    addSectionLabel("FARMSTEAD", 248);

    const curPlot = CONFIG.FARM_PLOT_LEVELS[gameStore.stats.farmPlotLevel];
    const nextPlot = CONFIG.FARM_PLOT_LEVELS[gameStore.stats.farmPlotLevel + 1];
    const maxPlot = curPlot.upgradeCost === null;
    const plotBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `Crop Plots (${curPlot.slots}/${CONFIG.FARM_SLOTS})`,
      sublabel: maxPlot
        ? "MAX (All 8 plots)"
        : `Unlock ${nextPlot.slots} plots · ${curPlot.upgradeCost}g`,
      disabled: maxPlot || gold < (curPlot.upgradeCost ?? 0),
      variant: "green",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFarmUpgrade("plot")) this.renderCurrent();
      },
    });
    plotBtn.position.set(startX, 276);

    const scareBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: "Scarecrow",
      sublabel: gameStore.stats.farmScarecrow
        ? "ACTIVE (−1 growth day)"
        : `−1 growth day · ${CONFIG.FARM_SCARECROW_COST}g`,
      disabled: gameStore.stats.farmScarecrow || gold < CONFIG.FARM_SCARECROW_COST,
      variant: "green",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFarmUpgrade("scarecrow")) this.renderCurrent();
      },
    });
    scareBtn.position.set(startX + btnW + gap, 276);

    const nextFarmer = CONFIG.FARM_GNOME_LEVELS[gameStore.stats.farmGnomeLevel];
    const maxFarmer = !nextFarmer;
    const farmerBtn = createUiButton({
      width: btnW,
      height: btnH,
      label:
        gameStore.stats.farmGnomeLevel === 0
          ? "Hire Farmhand"
          : `Farmhand (Lv.${gameStore.stats.farmGnomeLevel})`,
      sublabel: maxFarmer
        ? `MAX (+${CONFIG.FARM_GNOME_LEVELS[CONFIG.FARM_GNOME_LEVELS.length - 1].crops} crops/day)`
        : `+${nextFarmer.crops} crops/day · ${nextFarmer.cost}g`,
      disabled: maxFarmer || gold < (nextFarmer?.cost ?? 0),
      variant: "green",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFarmUpgrade("gnome")) this.renderCurrent();
      },
    });
    farmerBtn.position.set(startX + (btnW + gap) * 2, 276);

    panel.addChild(plotBtn, scareBtn, farmerBtn);

    // --- SECTION 3: FISHING PIER (3 balanced upgrades matching Mine & Farm!) ---
    addSectionLabel("FISHING PIER", 400);

    const curRod = CONFIG.FISHING_ROD_LEVELS[gameStore.stats.fishingRodLevel];
    const nextRod = CONFIG.FISHING_ROD_LEVELS[gameStore.stats.fishingRodLevel + 1];
    const maxRod = curRod.upgradeCost === null;
    const rodBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `Fishing Rod (Lv.${gameStore.stats.fishingRodLevel + 1})`,
      sublabel: maxRod
        ? `MAX (${curRod.fishNormal} / ${curRod.fishPerfect} Perfect)`
        : `${nextRod.fishNormal} fish (${nextRod.fishPerfect} Perfect) · ${curRod.upgradeCost}g`,
      disabled: maxRod || gold < (curRod.upgradeCost ?? 0),
      variant: "blue",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFishingUpgrade("rod")) this.renderCurrent();
      },
    });
    rodBtn.position.set(startX, 428);

    const nextFisher = CONFIG.FISHING_NET_LEVELS[gameStore.stats.fishingNetLevel];
    const maxFisher = !nextFisher;
    const fisherBtn = createUiButton({
      width: btnW,
      height: btnH,
      label:
        gameStore.stats.fishingNetLevel === 0
          ? "Hire Fisherman"
          : `Fisherman (Lv.${gameStore.stats.fishingNetLevel})`,
      sublabel: maxFisher
        ? `MAX (${CONFIG.FISHING_NET_LEVELS[CONFIG.FISHING_NET_LEVELS.length - 1].fishMin}–${CONFIG.FISHING_NET_LEVELS[CONFIG.FISHING_NET_LEVELS.length - 1].fishMax} fish/catch)`
        : `Auto ${nextFisher.fishMin}–${nextFisher.fishMax} fish · ${nextFisher.cost}g`,
      disabled: maxFisher || gold < (nextFisher?.cost ?? 0),
      variant: "blue",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFishingUpgrade("net")) this.renderCurrent();
      },
    });
    fisherBtn.position.set(startX + btnW + gap, 428);

    const curRodSpd =
      CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel];
    const nextRodSpd =
      CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel + 1];
    const maxRodSpd = curRodSpd.upgradeCost === null;
    const fisherLocked = gameStore.stats.fishingNetLevel === 0;
    const rodSpeedBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `Fisher Gear (Lv.${gameStore.stats.fishingNetSpeedLevel + 1})`,
      sublabel: fisherLocked
        ? "Hire Fisherman first"
        : maxRodSpd
          ? `MAX (${curRodSpd.durationSec}s cycle)`
          : `${nextRodSpd.durationSec}s catch cycle · ${curRodSpd.upgradeCost}g`,
      disabled: fisherLocked || maxRodSpd || gold < (curRodSpd.upgradeCost ?? 0),
      variant: "blue",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFishingUpgrade("netSpeed")) this.renderCurrent();
      },
    });
    rodSpeedBtn.position.set(startX + (btnW + gap) * 2, 428);

    panel.addChild(rodBtn, fisherBtn, rodSpeedBtn);
  }

  // ==================== SEED PICKER ====================

  private renderSeedPicker(plotIndex: number): void {
    const scareTag = gameStore.stats.farmScarecrow ? " · Scarecrow −1d" : "";
    const panel = this.createModalFrame(
      "PLANT SEEDS",
      636,
      344,
      `Choose a crop for Plot #${plotIndex + 1} · Costs ${CONFIG.ENERGY_COST_PLANT} Energy${scareTag}`,
      createItemIcon("wheat", 30)
    );

    const btnW = 180;
    const btnH = 148;
    const gap = 16;
    const startX = (636 - (btnW * 3 + gap * 2)) / 2;

    CONFIG.FARM_CROPS.forEach((crop, idx) => {
      const days = gameStore.getGrowDays(crop);
      const sell = gameStore.getItemSellPrice(crop);

      const singleBtn = createUiButton({
        width: btnW,
        height: btnH,
        label: ITEMS[crop].name,
        sublabel: `${days} day${days > 1 ? "s" : ""} · sells ${sell}g`,
        variant: "parchment",
        fontSize: 18,
        icon: createItemIcon(crop, 48),
        onClick: () => {
          if (gameStore.plantCrop(plotIndex, crop)) {
            this.close();
          }
        },
      });
      singleBtn.position.set(startX + idx * (btnW + gap), 104);

      const fillAllBtn = createUiButton({
        width: btnW,
        height: 44,
        label: `Fill All Empty`,
        variant: "green",
        fontSize: 14,
        onClick: () => {
          gameStore.plantAllEmpty(crop);
          this.close();
        },
      });
      fillAllBtn.position.set(startX + idx * (btnW + gap), 266);

      panel.addChild(singleBtn, fillAllBtn);
    });
  }

  // ==================== STORYBOOK VILLAGE MARKET ====================

  /**
   * Custom-crafted rustic medieval Village Market stall modal matching market.jpg:
   * carved oak timber frame, striped terracotta & cream awning header, warm aged
   * parchment ledger, hand-painted item art, and medieval merchant supply crates!
   */
  private renderMarket(): void {
    const width = 910;
    const height = 618;
    const panel = new Container();
    panel.position.set(
      (GAME_CONSTANTS.width - width) / 2,
      (GAME_CONSTANTS.height - height) / 2
    );

    // 1. Carved oak stall frame + soft shadow + aged parchment interior
    const shadow = new Graphics();
    shadow.roundRect(8, 14, width, height - 16, 16).fill({ color: 0x0e0703, alpha: 0.48 });

    const timberFrame = new Graphics();
    drawWoodPanel(timberFrame, width, height - 20, {
      radius: 16,
      fillColor: 0x4b2c16,
      borderColor: 0xc29032,
      borderWidth: 2.6,
      planks: true,
      grain: true,
      rivets: false,
      brackets: true,
      shadow: false,
    });
    timberFrame.position.set(0, 20);
    timberFrame.eventMode = "static";
    timberFrame.on("pointertap", (e) => e.stopPropagation());

    const parchment = new Graphics();
    drawParchmentPanel(parchment, width - 32, height - 92, 12, 0xa87c42);
    parchment.position.set(16, 74);

    panel.addChild(shadow, timberFrame, parchment);

    // 2. Striped terracotta & cream market stall awning along the top edge (matches market.jpg!)
    const awningGroup = new Container();
    const awningMask = new Graphics().roundRect(0, 0, width, 80, 14).fill(0xffffff);
    const awning = new Graphics();
    const stripeCount = 15;
    const stripeW = width / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const sx = i * stripeW;
      const isTerracotta = i % 2 === 0;
      const col = isTerracotta ? 0xc2542d : 0xf7e8c4;
      const shadeCol = isTerracotta ? 0xa34320 : 0xe6d2a5;
      awning.rect(sx, 0, stripeW + 0.5, 44).fill(col);
      awning.circle(sx + stripeW / 2, 44, stripeW / 2 + 0.5).fill(shadeCol);
      awning.circle(sx + stripeW / 2, 42, stripeW / 2).fill(col);
    }
    awning.roundRect(0, 0, width, 10, 5).fill(0x75421b);
    awning.mask = awningMask;
    awningGroup.addChild(awningMask, awning);
    panel.addChild(awningGroup);

    // Carved wooden hanging sign title centered over awning
    const signW = 340;
    const signH = 46;
    const signBg = new Graphics();
    drawWoodPanel(signBg, signW, signH, {
      radius: 10,
      fillColor: 0x452712,
      borderColor: 0xd9a844,
      borderWidth: 2.2,
      planks: false,
      grain: true,
      rivets: true,
    });
    signBg.position.set((width - signW) / 2, 16);
    const titleText = new Text({
      text: "VILLAGE MARKET",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 22,
        fontWeight: "bold",
        fill: "#fae298",
        letterSpacing: 2.4,
      },
    });
    titleText.resolution = TEXT_RESOLUTION;
    titleText.anchor.set(0.5);
    titleText.position.set(width / 2, 39);
    panel.addChild(signBg, titleText);

    // Close button
    const closeBtn = createUiButton({
      width: 36,
      height: 36,
      label: "✕",
      variant: "red",
      fontSize: 16,
      onClick: () => this.close(),
    });
    closeBtn.position.set(width - 54, 20);
    panel.addChild(closeBtn);

    // 3. Top merchant strip: Gold purse + Today's Hot Deal ribbon
    const hotItem = ITEMS[gameStore.stats.dailyHotItem];
    const infoBarY = 90;

    const goldPill = new Graphics();
    drawWoodPanel(goldPill, 198, 38, {
      radius: 10,
      fillColor: 0x6b4114,
      borderColor: 0xd9a844,
      borderWidth: 1.8,
      planks: false,
      grain: true,
      rivets: false,
    });
    goldPill.position.set(34, infoBarY);
    const coinArt = createHudIcon("coin", 21);
    coinArt.position.set(54, infoBarY + 19);
    const goldLabel = new Text({
      text: `Purse: ${gameStore.stats.gold}g`,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 15,
        fontWeight: "bold",
        fill: "#fff2bd",
      },
    });
    goldLabel.resolution = TEXT_RESOLUTION;
    goldLabel.anchor.set(0, 0.5);
    goldLabel.position.set(72, infoBarY + 19);

    const dealPill = new Graphics();
    drawWoodPanel(dealPill, 356, 38, {
      radius: 10,
      fillColor: 0x993e22,
      borderColor: 0xe3945f,
      borderWidth: 1.8,
      planks: false,
      grain: true,
      rivets: false,
    });
    dealPill.position.set(246, infoBarY);
    const hotIcon = createItemIcon(hotItem.id, 24);
    hotIcon.position.set(268, infoBarY + 19);
    const dealLabel = new Text({
      text: `Hot Deal: ${hotItem.name} (+25% gold)`,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 14.5,
        fontWeight: "bold",
        fill: "#fff5dc",
      },
    });
    dealLabel.resolution = TEXT_RESOLUTION;
    dealLabel.anchor.set(0, 0.5);
    dealLabel.position.set(288, infoBarY + 19);

    panel.addChild(goldPill, coinArt, goldLabel, dealPill, hotIcon, dealLabel);

    // 4. SELL YOUR GOODS section
    const sellTitle = new Text({
      text: "SELL YOUR GOODS",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 15,
        fontWeight: "bold",
        fill: "#5e3618",
        letterSpacing: 1.4,
      },
    });
    sellTitle.resolution = TEXT_RESOLUTION;
    sellTitle.position.set(36, 144);
    panel.addChild(sellTitle);

    const sellableSlots = gameStore.inventory.filter(
      (s): s is NonNullable<typeof s> => s !== null && ITEMS[s.id].value > 0
    );

    if (sellableSlots.length === 0) {
      const emptyBox = new Graphics();
      emptyBox
        .roundRect(34, 174, width - 68, 134, 10)
        .fill({ color: 0xe6d3aa, alpha: 0.78 })
        .stroke({ color: 0xc2a26b, width: 1.5 });
      const emptyText = new Text({
        text: "Your merchant basket is empty.\nBring ore from the Mine, crops from the Farm, or fresh Fish to sell!",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 15.5,
          fill: "#6e4b28",
          align: "center",
          lineHeight: 24,
        },
      });
      emptyText.resolution = TEXT_RESOLUTION;
      emptyText.anchor.set(0.5);
      emptyText.position.set(width / 2, 241);
      panel.addChild(emptyBox, emptyText);
    } else {
      let rawTotal = 0;
      for (const s of sellableSlots) {
        if (ITEMS[s.id].heals === 0) {
          rawTotal += gameStore.getItemSellPrice(s.id) * s.count;
        }
      }
      if (rawTotal === 0) {
        for (const s of sellableSlots) {
          rawTotal += gameStore.getItemSellPrice(s.id) * s.count;
        }
      }

      const sellAllBtn = createUiButton({
        width: 242,
        height: 38,
        label: `Sell All Goods (+${rawTotal}g)`,
        variant: "green",
        fontSize: 14.5,
        onClick: () => {
          gameStore.sellAllGoods();
          this.renderCurrent();
        },
      });
      sellAllBtn.position.set(width - 276, infoBarY);
      panel.addChild(sellAllBtn);

      const cardW = 200;
      const cardH = 92;
      const gap = 14;

      sellableSlots.slice(0, 8).forEach((slot, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const item = ITEMS[slot.id];
        const unit = gameStore.getItemSellPrice(slot.id);
        const total = unit * slot.count;
        const isHot = slot.id === gameStore.stats.dailyHotItem;

        const card = new Container();
        card.position.set(34 + col * (cardW + gap), 172 + row * (cardH + gap));

        const cardBg = new Graphics();
        const drawCard = (hovered: boolean) => {
          cardBg.clear();
          cardBg.roundRect(0, 2, cardW, cardH, 10).fill({ color: 0x3b2210, alpha: 0.22 });
          cardBg
            .roundRect(0, 0, cardW, cardH, 10)
            .fill(hovered ? 0xfff5db : isHot ? 0xfbe8be : 0xead7ae)
            .stroke({
              color: hovered ? 0xc2542d : isHot ? 0xc95a32 : 0xa8824a,
              width: hovered || isHot ? 2.2 : 1.5,
            });
        };
        drawCard(false);
        card.addChild(cardBg);

        // Hand-painted item illustration inside a warm medallion (ZERO mine cart / emojis!)
        const med = new Graphics();
        med
          .circle(34, cardH / 2, 23)
          .fill(0xdfca9b)
          .stroke({ color: 0xb59159, width: 1.4 });
        const itemArt = createItemIcon(slot.id, 38);
        itemArt.position.set(34, cardH / 2);
        card.addChild(med, itemArt);

        const nameT = new Text({
          text: `${item.name} ×${slot.count}`,
          style: {
            fontFamily: THEME.fontFamily,
            fontSize: 15,
            fontWeight: "bold",
            fill: "#3a210f",
          },
        });
        nameT.resolution = TEXT_RESOLUTION;
        nameT.position.set(64, 18);

        const priceT = new Text({
          text: `Sell: ${total}g`,
          style: {
            fontFamily: THEME.fontFamily,
            fontSize: 14,
            fontWeight: "bold",
            fill: "#8a4b14",
          },
        });
        priceT.resolution = TEXT_RESOLUTION;
        priceT.position.set(64, 41);

        const unitT = new Text({
          text: `(${unit}g each)`,
          style: {
            fontFamily: THEME.fontFamily,
            fontSize: 12,
            fill: "#7a5b38",
          },
        });
        unitT.resolution = TEXT_RESOLUTION;
        unitT.position.set(64, 62);

        card.addChild(nameT, priceT, unitT);

        if (isHot) {
          const tagBg = new Graphics();
          tagBg.roundRect(cardW - 56, 6, 50, 18, 6).fill(0xc2542d);
          const tagT = new Text({
            text: "+25%",
            style: {
              fontFamily: THEME.fontFamily,
              fontSize: 11,
              fontWeight: "bold",
              fill: "#fff5dc",
            },
          });
          tagT.resolution = TEXT_RESOLUTION;
          tagT.anchor.set(0.5);
          tagT.position.set(cardW - 31, 15);
          card.addChild(tagBg, tagT);
        }

        card.eventMode = "static";
        card.cursor = "pointer";
        card.on("pointerover", () => drawCard(true));
        card.on("pointerout", () => drawCard(false));
        card.on("pointertap", (e) => {
          e.stopPropagation();
          eventBus.emit("sfx", "click");
          if (gameStore.sellItem(slot.id)) this.renderCurrent();
        });

        panel.addChild(card);
      });
    }

    // 5. Divider line between Sell & Buy
    const div = new Graphics();
    div
      .moveTo(34, 388)
      .lineTo(width - 34, 388)
      .stroke({ color: 0xb89660, width: 1.6 });
    panel.addChild(div);

    // 6. BUY SUPPLIES section — warm handcrafted merchant cards with custom illustrations
    const buyTitle = new Text({
      text: "MERCHANT SUPPLIES",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 15,
        fontWeight: "bold",
        fill: "#5e3618",
        letterSpacing: 1.4,
      },
    });
    buyTitle.resolution = TEXT_RESOLUTION;
    buyTitle.position.set(36, 402);
    panel.addChild(buyTitle);

    const shopIds = Object.keys(SHOP_ITEMS) as ShopItemId[];
    const shopW = 268;
    const shopH = 152;
    const shopGap = 19;
    const shopAccents: Record<
      ShopItemId,
      { topBand: number; badgeBg: number; effectTag: string }
    > = {
      coffee: { topBand: 0x8f4c24, badgeBg: 0x523118, effectTag: "+40 Energy" },
      ration: { topBand: 0x527536, badgeBg: 0x325729, effectTag: "+35 Hunger" },
      seed_pack: { topBand: 0xb5542d, badgeBg: 0x783219, effectTag: "+3 Crops" },
    };

    shopIds.forEach((id, idx) => {
      const s = SHOP_ITEMS[id];
      const accent = shopAccents[id];
      const canAfford = gameStore.stats.gold >= s.cost;

      const card = new Container();
      const baseX = 34 + idx * (shopW + shopGap);
      const baseY = 432;
      card.position.set(baseX, baseY);

      const bg = new Graphics();
      const drawShopCard = (hovered: boolean) => {
        bg.clear();
        bg.roundRect(0, 3, shopW, shopH, 12).fill({ color: 0x3b2210, alpha: 0.25 });
        bg.roundRect(0, 0, shopW, shopH, 12).fill(hovered ? 0xfff5dc : 0xebdab2);
        // Warm storybook accent header strip
        bg.roundRect(0, 0, shopW, 38, 12).fill(accent.topBand);
        bg.rect(0, 26, shopW, 12).fill(accent.topBand);
        bg.roundRect(0, 0, shopW, shopH, 12).stroke({
          color: hovered ? 0xc2542d : 0x9e753e,
          width: hovered ? 2.4 : 1.6,
        });
      };
      drawShopCard(false);
      card.addChild(bg);

      const headerT = new Text({
        text: s.name,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 17,
          fontWeight: "bold",
          fill: "#fff5dc",
        },
      });
      headerT.resolution = TEXT_RESOLUTION;
      headerT.anchor.set(0.5);
      headerT.position.set(shopW / 2, 19);

      // Hand-drawn supply icon medallion on left + description on right
      const iconMed = new Graphics();
      iconMed
        .circle(38, 72, 23)
        .fill(0xdfca9b)
        .stroke({ color: 0xb59159, width: 1.4 });
      const supplyArt = createShopIcon(id, 38);
      supplyArt.position.set(38, 72);

      const descT = new Text({
        text: s.description,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 13,
          fill: "#59381c",
          align: "left",
          wordWrap: true,
          wordWrapWidth: shopW - 86,
        },
      });
      descT.resolution = TEXT_RESOLUTION;
      descT.anchor.set(0, 0.5);
      descT.position.set(70, 72);

      // Effect pill + Gold price pill on bottom row
      const effectPill = new Graphics();
      effectPill.roundRect(14, 108, 134, 30, 8).fill(accent.badgeBg);
      const effectT = new Text({
        text: accent.effectTag,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 13,
          fontWeight: "bold",
          fill: "#f7ecd2",
        },
      });
      effectT.resolution = TEXT_RESOLUTION;
      effectT.anchor.set(0.5);
      effectT.position.set(14 + 67, 123);

      const costPill = new Graphics();
      costPill
        .roundRect(shopW - 96, 108, 82, 30, 8)
        .fill(0x5c3614)
        .stroke({ color: 0xd9a844, width: 1.4 });
      const costT = new Text({
        text: `${s.cost}g`,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 14.5,
          fontWeight: "bold",
          fill: "#ffe99e",
        },
      });
      costT.resolution = TEXT_RESOLUTION;
      costT.anchor.set(0.5);
      costT.position.set(shopW - 55, 123);

      card.addChild(
        headerT,
        iconMed,
        supplyArt,
        descT,
        effectPill,
        effectT,
        costPill,
        costT
      );

      if (!canAfford) {
        card.alpha = 0.5;
      } else {
        card.eventMode = "static";
        card.cursor = "pointer";
        card.on("pointerover", () => {
          drawShopCard(true);
          card.y = baseY - 3;
        });
        card.on("pointerout", () => {
          drawShopCard(false);
          card.y = baseY;
        });
        card.on("pointertap", (e) => {
          e.stopPropagation();
          eventBus.emit("sfx", "click");
          if (gameStore.buyShopItem(id)) this.renderCurrent();
        });
      }

      panel.addChild(card);
    });

    this.contentLayer.addChild(panel);
  }

  // ==================== CONFIRM RESET ====================

  private renderConfirmReset(): void {
    const panel = this.createModalFrame(
      "NEW GAME",
      468,
      230,
      "Reset all progress, inventory, and upgrades?",
      createHudIcon("reset", 26)
    );

    const cancelBtn = createUiButton({
      width: 174,
      height: 54,
      label: "Cancel",
      variant: "neutral",
      fontSize: 18,
      onClick: () => this.close(),
    });
    cancelBtn.position.set(44, 134);

    const confirmBtn = createUiButton({
      width: 174,
      height: 54,
      label: "Reset Game",
      variant: "red",
      fontSize: 18,
      onClick: () => {
        this.close();
        eventBus.emit("reset:confirmed", undefined);
      },
    });
    confirmBtn.position.set(250, 134);

    panel.addChild(cancelBtn, confirmBtn);
  }
}
