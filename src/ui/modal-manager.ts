import { Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import {
  CONFIG,
  CROP_EMOJI,
  GAME_CONSTANTS,
  ITEMS,
  LOCATIONS,
  RECIPES,
  SHOP_ITEMS,
  THEME,
} from "../constants";
import { eventBus, type GameEvents } from "../core";
import { gameStore } from "../systems";
import type { ItemId, RecipeId, ShopItemId } from "../types";
import { createUiButton, drawPanel } from "./components";

type ModalPayload = GameEvents["modal:open"];

export class ModalManager {
  public readonly container = new Container();
  private backdrop = new Graphics();
  private contentLayer = new Container();
  private activeModal: ModalPayload | null = null;

  constructor() {
    this.backdrop
      .rect(0, 0, GAME_CONSTANTS.width, GAME_CONSTANTS.height)
      .fill({ color: 0x000000, alpha: 0.62 });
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
    this.activeModal = payload;
    this.container.visible = true;
    eventBus.emit("tooltip:hide", undefined);
    this.renderCurrent();
  }

  public close(): void {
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
    subtitle?: string
  ): Container {
    const panel = new Container();
    panel.position.set(
      (GAME_CONSTANTS.width - width) / 2,
      (GAME_CONSTANTS.height - height) / 2
    );

    const bg = new Graphics();
    drawPanel(bg, width, height, 14, THEME.panelDark, THEME.goldBorder, 2.5, 0.98);
    // Stop clicks inside panel from closing modal
    bg.eventMode = "static";
    bg.on("pointertap", (e) => e.stopPropagation());
    panel.addChild(bg);

    const titleText = new Text({
      text: title,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 24,
        fontWeight: "bold",
        fill: THEME.goldHex,
        letterSpacing: 1.5,
      },
    });
    titleText.resolution = 2;
    titleText.anchor.set(0.5, 0);
    titleText.position.set(width / 2, 18);
    panel.addChild(titleText);

    if (subtitle) {
      const sub = new Text({
        text: subtitle,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 14,
          fill: "#d4a86a",
        },
      });
      sub.resolution = 2;
      sub.anchor.set(0.5, 0);
      sub.position.set(width / 2, 50);
      panel.addChild(sub);
    }

    const divider = new Graphics();
    divider
      .moveTo(22, subtitle ? 76 : 58)
      .lineTo(width - 22, subtitle ? 76 : 58)
      .stroke({ color: 0x7d5824, width: 1.5 });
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
    closeBtn.position.set(width - 50, 14);
    panel.addChild(closeBtn);

    this.contentLayer.addChild(panel);
    return panel;
  }

  // ==================== TELEPORTS ====================

  private renderTeleports(): void {
    const panelW = 1040;
    const panelH = 360;
    const panel = this.createModalFrame(
      "🧭 WORLD MAP",
      panelW,
      panelH,
      "Choose your destination (or press keys 1–5)"
    );

    const cardW = 184;
    const cardH = 228;
    const gap = 16;
    const startX = (panelW - (cardW * 5 + gap * 4)) / 2;
    const topY = 98;

    LOCATIONS.forEach((loc, idx) => {
      const isHere = gameStore.currentLocation === loc.id;
      const card = new Container();
      card.position.set(startX + idx * (cardW + gap), topY);

      // Card background & border
      const bg = new Graphics();
      const drawBorder = (hovered: boolean) => {
        drawPanel(
          bg,
          cardW,
          cardH,
          12,
          hovered && !isHere ? 0x4f2c14 : 0x261408,
          isHere ? 0x6fcf6f : hovered ? THEME.goldBright : THEME.goldBorder,
          isHere ? 2.5 : hovered ? 2.5 : 1.8,
          1
        );
      };
      drawBorder(false);
      card.addChild(bg);

      // Miniature scene preview thumbnail
      const thumbW = cardW - 14;
      const thumbH = 98;
      const thumbContainer = new Container();
      thumbContainer.position.set(7, 7);

      const thumbMask = new Graphics()
        .roundRect(0, 0, thumbW, thumbH, 8)
        .fill(0xffffff);
      const preview = new Sprite(Assets.get(`bg_${loc.id}`));
      const scale = Math.max(
        thumbW / preview.texture.width,
        thumbH / preview.texture.height
      );
      preview.scale.set(scale);
      preview.position.set(
        (thumbW - preview.width) / 2,
        (thumbH - preview.height) / 2
      );
      preview.mask = thumbMask;

      // Dark bottom vignette over thumbnail
      const vignette = new Graphics()
        .roundRect(0, thumbH - 30, thumbW, 30, 6)
        .fill({ color: 0x0d0804, alpha: 0.65 });

      thumbContainer.addChild(thumbMask, preview, vignette);
      card.addChild(thumbContainer);

      // Hotkey pill in top-left of thumbnail
      const keyPill = new Graphics()
        .roundRect(12, 12, 26, 22, 6)
        .fill({ color: 0x160c04, alpha: 0.88 })
        .stroke({ color: THEME.goldBorder, width: 1.2 });
      const keyText = new Text({
        text: loc.shortcut,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12,
          fontWeight: "bold",
          fill: THEME.goldHex,
        },
      });
      keyText.resolution = 2;
      keyText.anchor.set(0.5);
      keyText.position.set(25, 23);
      card.addChild(keyPill, keyText);

      // Status badge in top-right if applicable
      let badgeTextStr: string | null = null;
      let badgeFill = 0x1e5c2e;
      if (isHere) {
        badgeTextStr = "HERE";
        badgeFill = 0x1e5c2e;
      } else if (loc.id === "home" && gameStore.cooking.ready) {
        badgeTextStr = "🍲 Ready";
        badgeFill = 0x1e5c2e;
      } else if (loc.id === "farm" && gameStore.getReadyCropCount() > 0) {
        badgeTextStr = `🌾 ${gameStore.getReadyCropCount()}`;
        badgeFill = 0x2a571c;
      } else if (loc.id === "fishing" && gameStore.electricNet.ready) {
        badgeTextStr = "⚡ Ready";
        badgeFill = 0x1a5c7e;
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
        bt.resolution = 2;
        const bw = bt.width + 14;
        const badgeBg = new Graphics()
          .roundRect(cardW - bw - 12, 12, bw, 22, 11)
          .fill({ color: badgeFill, alpha: 0.94 })
          .stroke({ color: 0x8ef0a8, width: 1 });
        bt.anchor.set(0.5);
        bt.position.set(cardW - bw / 2 - 12, 23);
        card.addChild(badgeBg, bt);
      }

      // Location title
      const title = new Text({
        text: `${loc.emoji} ${loc.name}`,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 19,
          fontWeight: "bold",
          fill: isHere ? "#a8f5b2" : THEME.goldHex,
        },
      });
      title.resolution = 2;
      title.anchor.set(0.5, 0);
      title.position.set(cardW / 2, 116);
      card.addChild(title);

      // Description
      const desc = new Text({
        text: loc.description,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12.5,
          fill: "#d4b07a",
          align: "center",
          wordWrap: true,
          wordWrapWidth: cardW - 22,
        },
      });
      desc.resolution = 2;
      desc.anchor.set(0.5, 0);
      desc.position.set(cardW / 2, 148);
      card.addChild(desc);

      // Action footer hint
      const footer = new Text({
        text: isHere ? "Current location" : "Click to travel →",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12,
          fontWeight: "bold",
          fill: isHere ? "#7ed98b" : "#f4d060",
        },
      });
      footer.resolution = 2;
      footer.anchor.set(0.5, 1);
      footer.position.set(cardW / 2, cardH - 12);
      card.addChild(footer);

      if (isHere) {
        card.alpha = 0.82;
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
      "🍲 BOILER RECIPES",
      760,
      290,
      "Cook raw ingredients into hearty meals that restore hunger"
    );

    const recipeIds = Object.keys(RECIPES) as RecipeId[];
    const btnW = 166;
    const btnH = 152;
    const gap = 16;
    const startX = (760 - (btnW * recipeIds.length + gap * (recipeIds.length - 1))) / 2;

    recipeIds.forEach((id, idx) => {
      const r = RECIPES[id];
      const canCraft = gameStore.canCraftRecipe(id);
      const needsStr = (Object.entries(r.needs) as Array<[ItemId, number]>)
        .map(([itemId, qty]) => {
          const owned = gameStore.getItemCount(itemId);
          return `${ITEMS[itemId].emoji}${owned}/${qty}`;
        })
        .join("  ");

      const btn = createUiButton({
        width: btnW,
        height: btnH,
        label: `${r.emoji} ${r.name}`,
        sublabel: `${needsStr}\n⏱ ${r.cookTimeSec}s`,
        badge: `+${r.heals} 🍖`,
        badgeColor: "#6fcf6f",
        disabled: !canCraft,
        variant: canCraft ? "gold" : "neutral",
        fontSize: 17,
        onClick: () => {
          gameStore.startCooking(id);
        },
      });
      btn.position.set(startX + idx * (btnW + gap), 102);
      panel.addChild(btn);
    });
  }

  // ==================== UPGRADES ====================

  private renderUpgrades(): void {
    const gold = gameStore.stats.gold;
    const panel = this.createModalFrame(
      "📐 BLUEPRINT UPGRADES",
      820,
      580,
      `Available Gold: 💰 ${gold}g`
    );

    const addSectionLabel = (text: string, y: number) => {
      const t = new Text({
        text,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 16,
          fontWeight: "bold",
          fill: "#e6c373",
          letterSpacing: 1,
        },
      });
      t.resolution = 2;
      t.position.set(34, y);
      panel.addChild(t);
    };

    const btnW = 240;
    const btnH = 98;
    const gap = 16;
    const startX = 34;

    // --- SECTION 1: MINE ---
    addSectionLabel("⛏️ MINE UPGRADES", 92);

    const curCart = CONFIG.MINE_LEVELS[gameStore.stats.mineLevel];
    const nextCart = CONFIG.MINE_LEVELS[gameStore.stats.mineLevel + 1];
    const maxCart = curCart.upgradeCost === null;
    const cartBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `🚃 Carts (Lv.${gameStore.stats.mineLevel + 1})`,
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
    cartBtn.position.set(startX, 120);

    const curSpeed = CONFIG.MINE_SPEED_LEVELS[gameStore.stats.mineSpeedLevel];
    const nextSpeed = CONFIG.MINE_SPEED_LEVELS[gameStore.stats.mineSpeedLevel + 1];
    const maxSpeed = curSpeed.upgradeCost === null;
    const speedBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `⚡ Cart Speed (Lv.${gameStore.stats.mineSpeedLevel + 1})`,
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
    speedBtn.position.set(startX + btnW + gap, 120);

    const nextMiner = CONFIG.MINE_MINER_LEVELS[gameStore.stats.minerLevel];
    const maxMiner = !nextMiner;
    const minerBtn = createUiButton({
      width: btnW,
      height: btnH,
      label:
        gameStore.stats.minerLevel === 0
          ? "⛏️ Hire Gnome"
          : `⛏️ Gnome (Lv.${gameStore.stats.minerLevel})`,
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
    minerBtn.position.set(startX + (btnW + gap) * 2, 120);

    panel.addChild(cartBtn, speedBtn, minerBtn);

    // --- SECTION 2: FARM ---
    addSectionLabel("🌾 FARM UPGRADES", 242);

    const curPlot = CONFIG.FARM_PLOT_LEVELS[gameStore.stats.farmPlotLevel];
    const nextPlot = CONFIG.FARM_PLOT_LEVELS[gameStore.stats.farmPlotLevel + 1];
    const maxPlot = curPlot.upgradeCost === null;
    const plotBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: `🌱 Plots (${curPlot.slots}/${CONFIG.FARM_SLOTS})`,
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
    plotBtn.position.set(startX, 270);

    const scareBtn = createUiButton({
      width: btnW,
      height: btnH,
      label: "🪄 Scarecrow",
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
    scareBtn.position.set(startX + btnW + gap, 270);

    const nextFarmer = CONFIG.FARM_GNOME_LEVELS[gameStore.stats.farmGnomeLevel];
    const maxFarmer = !nextFarmer;
    const farmerBtn = createUiButton({
      width: btnW,
      height: btnH,
      label:
        gameStore.stats.farmGnomeLevel === 0
          ? "🧑‍🌾 Hire Farmer"
          : `🧑‍🌾 Farmer (Lv.${gameStore.stats.farmGnomeLevel})`,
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
    farmerBtn.position.set(startX + (btnW + gap) * 2, 270);

    panel.addChild(plotBtn, scareBtn, farmerBtn);

    // --- SECTION 3: FISHING DOCK (ELECTRIC NET) ---
    addSectionLabel("🎣 FISHING DOCK UPGRADES", 392);

    const nextNet = CONFIG.FISHING_NET_LEVELS[gameStore.stats.fishingNetLevel];
    const maxNet = !nextNet;
    const netBtn = createUiButton({
      width: 368,
      height: btnH,
      label:
        gameStore.stats.fishingNetLevel === 0
          ? "⚡ Buy Electric Fishing Net"
          : `⚡ Electric Net (Lv.${gameStore.stats.fishingNetLevel})`,
      sublabel: maxNet
        ? "MAX (6–10 fish per haul)"
        : `Auto-catches ${nextNet.fishMin}–${nextNet.fishMax} fish · ${nextNet.cost}g`,
      disabled: maxNet || gold < (nextNet?.cost ?? 0),
      variant: "blue",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFishingUpgrade("net")) this.renderCurrent();
      },
    });
    netBtn.position.set(startX, 420);

    const curNetSpd =
      CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel];
    const nextNetSpd =
      CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel + 1];
    const maxNetSpd = curNetSpd.upgradeCost === null;
    const netLocked = gameStore.stats.fishingNetLevel === 0;
    const netSpeedBtn = createUiButton({
      width: 368,
      height: btnH,
      label: `⚙️ Winch Speed (Lv.${gameStore.stats.fishingNetSpeedLevel + 1})`,
      sublabel: netLocked
        ? "Buy Electric Net first"
        : maxNetSpd
          ? `MAX (${curNetSpd.durationSec}s cycle)`
          : `${nextNetSpd.durationSec}s haul time · ${curNetSpd.upgradeCost}g`,
      disabled: netLocked || maxNetSpd || gold < (curNetSpd.upgradeCost ?? 0),
      variant: "blue",
      fontSize: 17,
      onClick: () => {
        if (gameStore.buyFishingUpgrade("netSpeed")) this.renderCurrent();
      },
    });
    netSpeedBtn.position.set(startX + 384, 420);

    panel.addChild(netBtn, netSpeedBtn);
  }

  // ==================== SEED PICKER ====================

  private renderSeedPicker(plotIndex: number): void {
    const scareTag = gameStore.stats.farmScarecrow ? " (Scarecrow −1d)" : "";
    const panel = this.createModalFrame(
      "🌱 PLANT SEEDS",
      620,
      310,
      `Choose a crop for Plot #${plotIndex + 1} · Costs ${CONFIG.ENERGY_COST_PLANT} ⚡${scareTag}`
    );

    const btnW = 176;
    const btnH = 120;
    const gap = 16;
    const startX = (620 - (btnW * 3 + gap * 2)) / 2;

    CONFIG.FARM_CROPS.forEach((crop, idx) => {
      const days = gameStore.getGrowDays(crop);
      const sell = gameStore.getItemSellPrice(crop);

      const singleBtn = createUiButton({
        width: btnW,
        height: btnH,
        label: `${CROP_EMOJI[crop]} ${ITEMS[crop].name}`,
        sublabel: `${days} day${days > 1 ? "s" : ""} · sells ${sell}g`,
        variant: "green",
        fontSize: 18,
        onClick: () => {
          if (gameStore.plantCrop(plotIndex, crop)) {
            this.close();
          }
        },
      });
      singleBtn.position.set(startX + idx * (btnW + gap), 96);

      const fillAllBtn = createUiButton({
        width: btnW,
        height: 44,
        label: `Fill Empty (${CROP_EMOJI[crop]})`,
        variant: "gold",
        fontSize: 14,
        onClick: () => {
          gameStore.plantAllEmpty(crop);
          this.close();
        },
      });
      fillAllBtn.position.set(startX + idx * (btnW + gap), 230);

      panel.addChild(singleBtn, fillAllBtn);
    });
  }

  // ==================== MARKET ====================

  private renderMarket(): void {
    const hotItem = ITEMS[gameStore.stats.dailyHotItem];
    const panel = this.createModalFrame(
      "🛒 VILLAGE MARKET",
      860,
      560,
      `💰 Gold: ${gameStore.stats.gold}g   ·   🔥 Today's Hot Deal: ${hotItem.emoji} ${hotItem.name} (+25% sell price!)`
    );

    const sellTitle = new Text({
      text: "SELL YOUR GOODS",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fontWeight: "bold",
        fill: "#e6c373",
        letterSpacing: 1,
      },
    });
    sellTitle.resolution = 2;
    sellTitle.position.set(34, 92);
    panel.addChild(sellTitle);

    const sellableSlots = gameStore.inventory.filter(
      (s): s is NonNullable<typeof s> =>
        s !== null && ITEMS[s.id].value > 0
    );

    if (sellableSlots.length === 0) {
      const empty = new Text({
        text: "No sellable items in inventory yet. Gather ore, crops, or fish!",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 16,
          fill: "#b89668",
        },
      });
      empty.resolution = 2;
      empty.position.set(34, 145);
      panel.addChild(empty);
    } else {
      const btnW = 190;
      const btnH = 92;
      const gap = 12;

      sellableSlots.slice(0, 8).forEach((slot, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const item = ITEMS[slot.id];
        const unit = gameStore.getItemSellPrice(slot.id);
        const total = unit * slot.count;
        const isHot = slot.id === gameStore.stats.dailyHotItem;

        const btn = createUiButton({
          width: btnW,
          height: btnH,
          label: `${item.emoji} ${item.name} ×${slot.count}`,
          sublabel: `Sell all: ${total}g (${unit}g ea)`,
          badge: isHot ? "🔥 +25%" : undefined,
          badgeColor: "#ff9d42",
          variant: isHot ? "green" : "gold",
          fontSize: 15,
          onClick: () => {
            if (gameStore.sellItem(slot.id)) this.renderCurrent();
          },
        });
        btn.position.set(34 + col * (btnW + gap), 120 + row * (btnH + gap));
        panel.addChild(btn);
      });

      const sellAllBtn = createUiButton({
        width: 210,
        height: 40,
        label: "💰 Sell All Raw Goods",
        variant: "green",
        fontSize: 15,
        onClick: () => {
          gameStore.sellAllGoods();
          this.renderCurrent();
        },
      });
      sellAllBtn.position.set(616, 84);
      panel.addChild(sellAllBtn);
    }

    // Buy Supplies section
    const div = new Graphics();
    div.moveTo(30, 344).lineTo(830, 344).stroke({ color: 0x7d5824, width: 1.5 });
    panel.addChild(div);

    const buyTitle = new Text({
      text: "BUY SUPPLIES",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fontWeight: "bold",
        fill: "#e6c373",
        letterSpacing: 1,
      },
    });
    buyTitle.resolution = 2;
    buyTitle.position.set(34, 360);
    panel.addChild(buyTitle);

    const shopIds = Object.keys(SHOP_ITEMS) as ShopItemId[];
    const shopW = 252;
    const shopH = 114;
    const shopGap = 18;
    shopIds.forEach((id, idx) => {
      const s = SHOP_ITEMS[id];
      const canAfford = gameStore.stats.gold >= s.cost;
      const btn = createUiButton({
        width: shopW,
        height: shopH,
        label: `${s.emoji} ${s.name}`,
        sublabel: `${s.description}\nCost: ${s.cost}g`,
        disabled: !canAfford,
        variant: "blue",
        fontSize: 17,
        onClick: () => {
          if (gameStore.buyShopItem(id)) this.renderCurrent();
        },
      });
      btn.position.set(34 + idx * (shopW + shopGap), 392);
      panel.addChild(btn);
    });
  }

  // ==================== CONFIRM RESET ====================

  private renderConfirmReset(): void {
    const panel = this.createModalFrame(
      "↺ NEW GAME",
      460,
      220,
      "Reset all progress, inventory, and upgrades?"
    );

    const cancelBtn = createUiButton({
      width: 170,
      height: 54,
      label: "Cancel",
      variant: "neutral",
      fontSize: 18,
      onClick: () => this.close(),
    });
    cancelBtn.position.set(44, 128);

    const confirmBtn = createUiButton({
      width: 170,
      height: 54,
      label: "Reset Progress",
      variant: "red",
      fontSize: 18,
      onClick: () => {
        this.close();
        eventBus.emit("reset:confirmed", undefined);
      },
    });
    confirmBtn.position.set(246, 128);

    panel.addChild(cancelBtn, confirmBtn);
  }
}
