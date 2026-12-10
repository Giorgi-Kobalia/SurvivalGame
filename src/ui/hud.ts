import { Container, Graphics, Text } from "pixi.js";
import { createHudIcon, createItemIcon } from "../art";
import { CONFIG, GAME_CONSTANTS, ITEMS, THEME } from "../constants";
import { audioManager, eventBus } from "../core";
import { formatTimer, lerp } from "../functions";
import { gameStore } from "../systems";
import type { LocationId } from "../types";
import { drawWoodPanel, drawWoodSlot, TEXT_RESOLUTION } from "./components";

interface SlotVisual {
  container: Container;
  bg: Graphics;
  iconContainer: Container;
  countBg: Graphics;
  countText: Text;
  nameText: Text;
  popScale: number;
}

export class HudOverlay {
  public readonly container = new Container();

  // Inventory
  private invHeaderBg = new Graphics();
  private invHeaderText: Text;
  private invDrawer = new Container();
  private invDrawerBg = new Graphics();
  private slots: SlotVisual[] = [];
  private inventoryOpen = false;

  // Stats
  private hungerBarFill = new Graphics();
  private energyBarFill = new Graphics();
  private hungerBarMask = new Graphics();
  private energyBarMask = new Graphics();
  private hungerValText: Text;
  private energyValText: Text;
  private displayedHunger = 100;
  private displayedEnergy = 100;

  // Day / Gold
  private dayText: Text;
  private goldText: Text;

  // Status Pills (background tasks)
  private statusPillsContainer = new Container();

  // Audio icon container
  private audioIconHolder = new Container();

  constructor() {
    this.invHeaderText = new Text({
      text: "Inventory (0/18) ▾",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 15,
        fontWeight: "bold",
        fill: "#fff0b8",
      },
    });
    this.invHeaderText.resolution = TEXT_RESOLUTION;

    this.hungerValText = new Text({
      text: "100",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13.5,
        fontWeight: "bold",
        fill: "#f7dfb0",
      },
    });
    this.hungerValText.resolution = TEXT_RESOLUTION;

    this.energyValText = new Text({
      text: "100",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13.5,
        fontWeight: "bold",
        fill: "#f7dfb0",
      },
    });
    this.energyValText.resolution = TEXT_RESOLUTION;

    this.dayText = new Text({
      text: "Day 1",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 18,
        fontWeight: "bold",
        fill: "#fff0b8",
      },
    });
    this.dayText.resolution = TEXT_RESOLUTION;

    this.goldText = new Text({
      text: "2000g",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 18,
        fontWeight: "bold",
        fill: "#fff5c2",
      },
    });
    this.goldText.resolution = TEXT_RESOLUTION;

    this.buildHud();
    this.bindEvents();
    this.refreshAll();
  }

  private buildHud(): void {
    // 1. Carved Oak Inventory Plaque + Medieval Storage Chest Drawer
    const invRoot = new Container();
    invRoot.position.set(14, 12);

    const invHeader = new Container();
    const drawHeader = (hovered: boolean) => {
      drawWoodPanel(this.invHeaderBg, 244, 46, {
        radius: 10,
        fillColor: hovered ? 0x633b1d : 0x4f2e16,
        borderColor: hovered ? THEME.goldBright : 0xc29032,
        borderWidth: 2,
        planks: false,
        grain: true,
        rivets: true,
      });
    };
    drawHeader(false);

    const satchelIcon = createHudIcon("satchel", 24);
    satchelIcon.position.set(29, 23);

    this.invHeaderText.anchor.set(0, 0.5);
    this.invHeaderText.position.set(48, 23);

    invHeader.addChild(this.invHeaderBg, satchelIcon, this.invHeaderText);
    invHeader.eventMode = "static";
    invHeader.cursor = "pointer";
    invHeader.on("pointerover", () => drawHeader(true));
    invHeader.on("pointerout", () => drawHeader(false));
    invHeader.on("pointertap", () => this.toggleInventory());
    invRoot.addChild(invHeader);

    // Carved Wooden Storage Chest Drawer (3 cols x 6 rows)
    const drawerW = 244;
    const drawerH = 468;
    this.invDrawer.position.set(0, 52);
    drawWoodPanel(this.invDrawerBg, drawerW, drawerH, {
      radius: 12,
      fillColor: 0x422512,
      borderColor: 0xb88635,
      borderWidth: 2.2,
      planks: true,
      grain: true,
      rivets: false,
      brackets: true,
      fillAlpha: 0.98,
    });
    this.invDrawer.addChild(this.invDrawerBg);

    const cols = 3;
    const slotSize = 68;
    const gap = 8;
    const startX = 12;
    const startY = 12;

    for (let i = 0; i < CONFIG.INVENTORY_SLOTS; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = startX + col * (slotSize + gap);
      const sy = startY + row * (slotSize + gap);

      const slotContainer = new Container();
      slotContainer.position.set(sx + slotSize / 2, sy + slotSize / 2);

      const bg = new Graphics();
      drawWoodSlot(bg, slotSize, { filled: false });
      bg.position.set(-slotSize / 2, -slotSize / 2);

      const iconContainer = new Container();

      const nameText = new Text({
        text: "",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 9.5,
          fontWeight: "bold",
          fill: "#f0d399",
        },
      });
      nameText.resolution = TEXT_RESOLUTION;
      nameText.anchor.set(0.5, 0);
      nameText.position.set(0, -slotSize / 2 + 4);

      const countBg = new Graphics();
      const countText = new Text({
        text: "",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 11.5,
          fontWeight: "bold",
          fill: "#fff7d1",
        },
      });
      countText.resolution = TEXT_RESOLUTION;
      countText.anchor.set(0.5);
      countText.position.set(slotSize / 2 - 12, slotSize / 2 - 11);

      slotContainer.addChild(bg, iconContainer, nameText, countBg, countText);
      slotContainer.eventMode = "static";
      slotContainer.cursor = "default";

      const slotIndex = i;
      slotContainer.on("pointerover", (e) => {
        const slot = gameStore.inventory[slotIndex];
        if (!slot) return;
        const item = ITEMS[slot.id];
        drawWoodSlot(bg, slotSize, {
          filled: true,
          edible: item.heals > 0,
          hovered: true,
        });
        bg.position.set(-slotSize / 2, -slotSize / 2);
        slotContainer.scale.set(1.06);

        const parts: string[] = [];
        if (item.heals > 0) parts.push(`Click to eat (+${item.heals} Hunger)`);
        if (item.value > 0) {
          const price = gameStore.getItemSellPrice(slot.id);
          const hotTag = slot.id === gameStore.stats.dailyHotItem ? " · HOT +25%" : "";
          parts.push(`Sell: ${price}g${hotTag}`);
        }
        const pos = e.getLocalPosition(this.container);
        eventBus.emit("tooltip:show", {
          text: `${item.name} ×${slot.count}`,
          subtext: parts.join(" · "),
          x: pos.x,
          y: pos.y,
        });
      });

      slotContainer.on("pointerout", () => {
        const slot = gameStore.inventory[slotIndex];
        const filled = Boolean(slot && ITEMS[slot.id]);
        const edible = Boolean(slot && ITEMS[slot.id]?.heals > 0);
        drawWoodSlot(bg, slotSize, { filled, edible, hovered: false });
        bg.position.set(-slotSize / 2, -slotSize / 2);
        slotContainer.scale.set(1);
        eventBus.emit("tooltip:hide", undefined);
      });

      slotContainer.on("pointertap", (e) => {
        e.stopPropagation();
        const slot = gameStore.inventory[slotIndex];
        if (!slot) return;
        if (ITEMS[slot.id].heals > 0) {
          gameStore.eatSlot(slotIndex);
        } else {
          eventBus.emit("notify", {
            text: `${ITEMS[slot.id].name} can be sold at the Village Market or cooked!`,
            tone: "gold",
          });
        }
      });

      this.invDrawer.addChild(slotContainer);
      this.slots.push({
        container: slotContainer,
        bg,
        iconContainer,
        countBg,
        countText,
        nameText,
        popScale: 1,
      });
    }

    this.invDrawer.visible = false;
    invRoot.addChild(this.invDrawer);
    this.container.addChild(invRoot);

    // 2. Carved Oak Stats Panel (Hunger & Energy)
    const statsPanel = new Container();
    statsPanel.position.set(270, 12);
    const statsBg = new Graphics();
    drawWoodPanel(statsBg, 336, 70, {
      radius: 10,
      fillColor: 0x4b2c16,
      borderColor: 0xc29032,
      borderWidth: 2,
      planks: true,
      grain: true,
      rivets: true,
    });
    statsPanel.addChild(statsBg);

    const hungerIcon = createHudIcon("hunger", 22);
    hungerIcon.position.set(25, 21);

    const hungerTrack = new Graphics();
    hungerTrack
      .roundRect(0, 0, 234, 18, 7)
      .fill({ color: 0x1c0f06, alpha: 0.94 })
      .stroke({ color: 0x8c622b, width: 1.5 });
    hungerTrack.position.set(44, 12);

    this.hungerBarMask.roundRect(45, 13, 232, 16, 6).fill(0xffffff);
    this.hungerBarFill.position.set(45, 13);
    this.hungerBarFill.mask = this.hungerBarMask;

    this.hungerValText.anchor.set(1, 0.5);
    this.hungerValText.position.set(322, 21);

    const energyIcon = createHudIcon("energy", 22);
    energyIcon.position.set(25, 50);

    const energyTrack = new Graphics();
    energyTrack
      .roundRect(0, 0, 234, 18, 7)
      .fill({ color: 0x1c0f06, alpha: 0.94 })
      .stroke({ color: 0x8c622b, width: 1.5 });
    energyTrack.position.set(44, 41);

    this.energyBarMask.roundRect(45, 42, 232, 16, 6).fill(0xffffff);
    this.energyBarFill.position.set(45, 42);
    this.energyBarFill.mask = this.energyBarMask;

    this.energyValText.anchor.set(1, 0.5);
    this.energyValText.position.set(322, 50);

    statsPanel.addChild(
      hungerIcon,
      hungerTrack,
      this.hungerBarMask,
      this.hungerBarFill,
      this.hungerValText,
      energyIcon,
      energyTrack,
      this.energyBarMask,
      this.energyBarFill,
      this.energyValText
    );
    this.container.addChild(statsPanel);

    // 3. Carved Oak Day Plaque
    const dayPanel = new Container();
    dayPanel.position.set(618, 12);
    const dayBg = new Graphics();
    drawWoodPanel(dayBg, 146, 46, {
      radius: 10,
      fillColor: 0x4f2e16,
      borderColor: 0xc29032,
      borderWidth: 2,
      planks: false,
      grain: true,
      rivets: true,
    });
    const sunIcon = createHudIcon("sun", 24);
    sunIcon.position.set(29, 23);
    this.dayText.anchor.set(0, 0.5);
    this.dayText.position.set(49, 23);
    dayPanel.addChild(dayBg, sunIcon, this.dayText);
    this.container.addChild(dayPanel);

    // 4. Honey-Oak Gold Purse Plaque
    const goldPanel = new Container();
    goldPanel.position.set(776, 12);
    const goldBg = new Graphics();
    drawWoodPanel(goldBg, 174, 46, {
      radius: 10,
      fillColor: 0x6b4114,
      borderColor: 0xe6b83e,
      borderWidth: 2,
      planks: false,
      grain: true,
      rivets: true,
    });
    const coinIcon = createHudIcon("coin", 24);
    coinIcon.position.set(30, 23);
    this.goldText.anchor.set(0, 0.5);
    this.goldText.position.set(50, 23);
    goldPanel.addChild(goldBg, coinIcon, this.goldText);
    this.container.addChild(goldPanel);

    // 5. Live Background Status Pills
    this.statusPillsContainer.position.set(964, 12);
    this.container.addChild(this.statusPillsContainer);

    // 6. Carved Wood Audio Toggle Tile
    const audioBtn = new Container();
    audioBtn.position.set(GAME_CONSTANTS.width - 114, 12);
    const audioBg = new Graphics();
    const drawAudioBg = (hovered: boolean) => {
      drawWoodPanel(audioBg, 46, 46, {
        radius: 10,
        fillColor: hovered ? 0x633b1d : 0x4f2e16,
        borderColor: hovered ? THEME.goldBright : 0xc29032,
        borderWidth: 2,
        planks: false,
        grain: true,
        rivets: true,
      });
    };
    drawAudioBg(false);
    this.audioIconHolder.position.set(23, 23);
    this.refreshAudioIcon();

    audioBtn.addChild(audioBg, this.audioIconHolder);
    audioBtn.eventMode = "static";
    audioBtn.cursor = "pointer";
    audioBtn.on("pointerover", () => drawAudioBg(true));
    audioBtn.on("pointerout", () => drawAudioBg(false));
    audioBtn.on("pointertap", () => {
      audioManager.toggleMute();
      this.refreshAudioIcon();
    });
    this.container.addChild(audioBtn);

    // 7. Terracotta-Wood Reset Tile
    const resetBtn = new Container();
    resetBtn.position.set(GAME_CONSTANTS.width - 60, 12);
    const resetBg = new Graphics();
    const drawResetBg = (hovered: boolean) => {
      drawWoodPanel(resetBg, 46, 46, {
        radius: 10,
        fillColor: hovered ? 0x943225 : 0x70251b,
        borderColor: hovered ? 0xff8a75 : 0xd16654,
        borderWidth: 2,
        planks: false,
        grain: true,
        rivets: true,
      });
    };
    drawResetBg(false);
    const resetIcon = createHudIcon("reset", 22);
    resetIcon.position.set(23, 23);

    resetBtn.addChild(resetBg, resetIcon);
    resetBtn.eventMode = "static";
    resetBtn.cursor = "pointer";
    resetBtn.on("pointerover", () => drawResetBg(true));
    resetBtn.on("pointerout", () => drawResetBg(false));
    resetBtn.on("pointertap", () => {
      eventBus.emit("sfx", "click");
      eventBus.emit("modal:open", { type: "confirm-reset" });
    });
    this.container.addChild(resetBtn);
  }

  private refreshAudioIcon(): void {
    this.audioIconHolder.removeChildren();
    this.audioIconHolder.addChild(
      createHudIcon(audioManager.isMuted() ? "sound_off" : "sound_on", 22)
    );
  }

  private bindEvents(): void {
    eventBus.on("state:changed", () => this.refreshStats());
    eventBus.on("inventory:changed", ({ addedSlotIndex }) =>
      this.refreshInventory(addedSlotIndex)
    );
    eventBus.on("scene:changed", () => this.refreshStatusPills());
    eventBus.on("cooking:changed", () => this.refreshStatusPills());
    eventBus.on("mine:changed", () => this.refreshStatusPills());
    eventBus.on("fishing:changed", () => this.refreshStatusPills());
    eventBus.on("farm:changed", () => this.refreshStatusPills());
  }

  public toggleInventory(force?: boolean): void {
    const next = force !== undefined ? force : !this.inventoryOpen;
    if (next === this.inventoryOpen) return;
    this.inventoryOpen = next;
    this.invDrawer.visible = this.inventoryOpen;
    eventBus.emit("sfx", this.inventoryOpen ? "bag_open" : "bag_close");
    this.updateInventoryHeader();
  }

  private updateInventoryHeader(): void {
    const used = gameStore.getUsedSlotCount();
    const arrow = this.inventoryOpen ? "▴" : "▾";
    this.invHeaderText.text = `Inventory (${used}/${CONFIG.INVENTORY_SLOTS}) ${arrow}`;
  }

  public refreshAll(): void {
    this.displayedHunger = gameStore.stats.hunger;
    this.displayedEnergy = gameStore.stats.energy;
    this.refreshStats();
    this.refreshInventory();
    this.refreshStatusPills();
  }

  private refreshStats(): void {
    const s = gameStore.stats;
    this.dayText.text = `Day ${s.day}`;
    this.goldText.text = `${s.gold}g`;
    this.hungerValText.text = `${Math.round(s.hunger)}`;
    this.energyValText.text = `${Math.round(s.energy)}`;
    this.drawStatBars();
  }

  private drawStatBars(): void {
    const maxW = 232;
    const h = 16;

    // Clean rect fill inside a rounded mask eliminates PixiJS v8 roundRect stripe seams
    const hungerW = Math.max(0, Math.round((this.displayedHunger / 100) * maxW));
    const hungerColor =
      this.displayedHunger > 50
        ? THEME.green
        : this.displayedHunger > 25
          ? THEME.orange
          : THEME.red;
    this.hungerBarFill.clear();
    if (hungerW > 0) {
      this.hungerBarFill.rect(0, 0, hungerW, h).fill(hungerColor);
      this.hungerBarFill.rect(0, 0, hungerW, 5).fill({ color: 0xffffff, alpha: 0.22 });
      this.hungerBarFill.rect(0, h - 3, hungerW, 3).fill({ color: 0x000000, alpha: 0.18 });
    }

    const energyW = Math.max(0, Math.round((this.displayedEnergy / 100) * maxW));
    const energyColor =
      this.displayedEnergy > 50
        ? THEME.blue
        : this.displayedEnergy > 25
          ? THEME.purple
          : 0xb83c2c;
    this.energyBarFill.clear();
    if (energyW > 0) {
      this.energyBarFill.rect(0, 0, energyW, h).fill(energyColor);
      this.energyBarFill.rect(0, 0, energyW, 5).fill({ color: 0xffffff, alpha: 0.22 });
      this.energyBarFill.rect(0, h - 3, energyW, 3).fill({ color: 0x000000, alpha: 0.18 });
    }
  }

  private refreshInventory(addedSlotIndex?: number): void {
    this.updateInventoryHeader();
    const slotSize = 68;

    for (let i = 0; i < this.slots.length; i++) {
      const visual = this.slots[i];
      const slot = gameStore.inventory[i];
      visual.iconContainer.removeChildren();
      visual.countBg.clear();

      if (slot && ITEMS[slot.id]) {
        const item = ITEMS[slot.id];
        drawWoodSlot(visual.bg, slotSize, {
          filled: true,
          edible: item.heals > 0,
        });
        visual.bg.position.set(-slotSize / 2, -slotSize / 2);
        visual.container.cursor = "pointer";

        // Hand-painted medieval storybook item illustration (no mine cart or system emojis!)
        const artIcon = createItemIcon(slot.id, 38);
        artIcon.position.set(0, 4);
        visual.iconContainer.addChild(artIcon);

        visual.nameText.text = item.name;
        visual.countText.text = `${slot.count}`;

        // Stamped bronze/gold coin count badge
        const pillW = Math.max(21, visual.countText.width + 10);
        visual.countBg
          .roundRect(slotSize / 2 - pillW - 2, slotSize / 2 - 20, pillW, 18, 7)
          .fill(0x78440e)
          .stroke({ color: 0xe8bc48, width: 1.4 });
        visual.countText.position.set(slotSize / 2 - pillW / 2 - 2, slotSize / 2 - 11);

        if (addedSlotIndex === i) {
          visual.popScale = 1.24;
        }
      } else {
        drawWoodSlot(visual.bg, slotSize, { filled: false });
        visual.bg.position.set(-slotSize / 2, -slotSize / 2);
        visual.container.cursor = "default";
        visual.nameText.text = "";
        visual.countText.text = "";
      }
    }
  }

  private refreshStatusPills(): void {
    this.statusPillsContainer.removeChildren();
    const pills: Array<{ text: string; target: LocationId; color: number }> = [];

    if (gameStore.cooking.ready) {
      pills.push({ text: "Dish Ready!", target: "home", color: 0x325729 });
    } else if (gameStore.cooking.active) {
      pills.push({
        text: `Cooking ${formatTimer(gameStore.cooking.remainingSec)}`,
        target: "home",
        color: 0x6b3c14,
      });
    }

    if (gameStore.electricNet.ready && gameStore.electricNet.pendingFish > 0) {
      pills.push({
        text: `${gameStore.electricNet.pendingFish} Fish Ready`,
        target: "fishing",
        color: 0x265259,
      });
    }

    if (gameStore.mine.active) {
      const rem = Math.max(0, (gameStore.mine.totalMs - gameStore.mine.elapsedMs) / 1000);
      pills.push({
        text: `Mine ${formatTimer(rem)}`,
        target: "mine",
        color: 0x5c3619,
      });
    }

    const readyCrops = gameStore.getReadyCropCount();
    if (readyCrops > 0 && gameStore.currentLocation !== "farm") {
      pills.push({
        text: `${readyCrops} Crops Ready`,
        target: "farm",
        color: 0x365c26,
      });
    }

    let offsetX = 0;
    for (const pill of pills) {
      const c = new Container();
      c.position.set(offsetX, 5);
      const t = new Text({
        text: pill.text,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 14,
          fontWeight: "bold",
          fill: "#fff4d4",
        },
      });
      t.resolution = TEXT_RESOLUTION;
      const w = t.width + 28;
      const h = 36;
      const bg = new Graphics();
      drawWoodPanel(bg, w, h, {
        radius: 10,
        fillColor: pill.color,
        borderColor: THEME.goldBorder,
        borderWidth: 1.6,
        planks: false,
        grain: true,
        rivets: false,
      });
      // Two small side brass studs
      bg.circle(7, h / 2, 1.6).fill(0xd9a844);
      bg.circle(w - 7, h / 2, 1.6).fill(0xd9a844);

      t.anchor.set(0.5);
      t.position.set(w / 2, h / 2);
      c.addChild(bg, t);

      if (pill.target !== gameStore.currentLocation) {
        c.eventMode = "static";
        c.cursor = "pointer";
        c.on("pointertap", () => {
          eventBus.emit("sfx", "click");
          eventBus.emit("scene:request", pill.target);
        });
      }
      this.statusPillsContainer.addChild(c);
      offsetX += w + 8;
    }
  }

  public update(deltaMs: number): void {
    const smooth = Math.min(1, deltaMs * 0.012);
    const prevH = this.displayedHunger;
    const prevE = this.displayedEnergy;
    this.displayedHunger = lerp(this.displayedHunger, gameStore.stats.hunger, smooth);
    this.displayedEnergy = lerp(this.displayedEnergy, gameStore.stats.energy, smooth);

    if (
      Math.abs(this.displayedHunger - prevH) > 0.05 ||
      Math.abs(this.displayedEnergy - prevE) > 0.05
    ) {
      this.drawStatBars();
    }

    for (const slot of this.slots) {
      if (slot.popScale > 1.005) {
        slot.popScale = lerp(slot.popScale, 1, Math.min(1, deltaMs * 0.015));
        slot.container.scale.set(slot.popScale);
      } else if (slot.popScale !== 1) {
        slot.popScale = 1;
        slot.container.scale.set(1);
      }
    }
  }
}
