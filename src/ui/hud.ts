import { Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { CONFIG, GAME_CONSTANTS, ITEMS, THEME } from "../constants";
import { audioManager, eventBus } from "../core";
import { formatTimer, lerp } from "../functions";
import { gameStore } from "../systems";
import type { LocationId } from "../types";
import { drawPanel } from "./components";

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
  private hungerValText: Text;
  private energyValText: Text;
  private displayedHunger = 100;
  private displayedEnergy = 100;

  // Day / Gold
  private dayText: Text;
  private goldText: Text;

  // Status Pills (background tasks)
  private statusPillsContainer = new Container();

  // Audio icon
  private audioText: Text;

  constructor() {
    this.invHeaderText = new Text({
      text: "📦 Inventory (0/18) ▾",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 15,
        fontWeight: "bold",
        fill: THEME.goldHex,
      },
    });
    this.invHeaderText.resolution = 2;

    this.hungerValText = new Text({
      text: "100",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fontWeight: "bold",
        fill: "#d4a86a",
      },
    });
    this.hungerValText.resolution = 2;

    this.energyValText = new Text({
      text: "100",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fontWeight: "bold",
        fill: "#d4a86a",
      },
    });
    this.energyValText.resolution = 2;

    this.dayText = new Text({
      text: "☀️ Day 1",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 18,
        fontWeight: "bold",
        fill: THEME.goldHex,
      },
    });
    this.dayText.resolution = 2;

    this.goldText = new Text({
      text: "💰 2000g",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 18,
        fontWeight: "bold",
        fill: "#fff0a0",
      },
    });
    this.goldText.resolution = 2;

    this.audioText = new Text({
      text: audioManager.isMuted() ? "🔇" : "🔊",
      style: { fontSize: 20 },
    });
    this.audioText.resolution = 2;

    this.buildHud();
    this.bindEvents();
    this.refreshAll();
  }

  private buildHud(): void {
    // 1. Inventory header + drawer
    const invRoot = new Container();
    invRoot.position.set(14, 12);

    const invHeader = new Container();
    drawPanel(this.invHeaderBg, 232, 44, 10, THEME.panelDark, THEME.goldBorder, 2);
    this.invHeaderText.anchor.set(0.5);
    this.invHeaderText.position.set(116, 22);
    invHeader.addChild(this.invHeaderBg, this.invHeaderText);
    invHeader.eventMode = "static";
    invHeader.cursor = "pointer";
    invHeader.on("pointertap", () => this.toggleInventory());
    invRoot.addChild(invHeader);

    // Drawer (3 cols x 6 rows)
    const drawerW = 232;
    const drawerH = 446;
    this.invDrawer.position.set(0, 48);
    drawPanel(this.invDrawerBg, drawerW, drawerH, 10, 0x1b0e04, THEME.goldBorder, 2, 0.97);
    this.invDrawer.addChild(this.invDrawerBg);

    const cols = 3;
    const slotSize = 66;
    const gap = 8;
    const startX = 10;
    const startY = 10;

    for (let i = 0; i < CONFIG.INVENTORY_SLOTS; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = startX + col * (slotSize + gap);
      const sy = startY + row * (slotSize + gap);

      const slotContainer = new Container();
      slotContainer.position.set(sx + slotSize / 2, sy + slotSize / 2);

      const bg = new Graphics();
      drawPanel(bg, slotSize, slotSize, 8, 0x140a03, 0x5c3e18, 1.4, 0.7);
      bg.position.set(-slotSize / 2, -slotSize / 2);

      const iconContainer = new Container();

      const nameText = new Text({
        text: "",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 9,
          fill: "#e0ba78",
        },
      });
      nameText.resolution = 2;
      nameText.anchor.set(0.5, 0);
      nameText.position.set(0, -slotSize / 2 + 3);

      const countBg = new Graphics();
      const countText = new Text({
        text: "",
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 12,
          fontWeight: "bold",
          fill: "#fff8d0",
        },
      });
      countText.resolution = 2;
      countText.anchor.set(0.5);
      countText.position.set(slotSize / 2 - 11, slotSize / 2 - 10);

      slotContainer.addChild(bg, iconContainer, nameText, countBg, countText);
      slotContainer.eventMode = "static";
      slotContainer.cursor = "default";

      const slotIndex = i;
      slotContainer.on("pointerover", (e) => {
        const slot = gameStore.inventory[slotIndex];
        if (!slot) return;
        const item = ITEMS[slot.id];
        slotContainer.scale.set(1.08);
        const parts: string[] = [];
        if (item.heals > 0) parts.push(`Click to eat (+${item.heals} 🍖)`);
        if (item.value > 0) {
          const price = gameStore.getItemSellPrice(slot.id);
          const hotTag = slot.id === gameStore.stats.dailyHotItem ? " 🔥HOT" : "";
          parts.push(`Sell: ${price}g${hotTag}`);
        }
        const pos = e.getLocalPosition(this.container);
        eventBus.emit("tooltip:show", {
          text: `${item.emoji} ${item.name} ×${slot.count}`,
          subtext: parts.join(" · "),
          x: pos.x,
          y: pos.y,
        });
      });

      slotContainer.on("pointerout", () => {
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
            text: `${ITEMS[slot.id].emoji} ${ITEMS[slot.id].name} can be sold at Market or cooked!`,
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

    // 2. Stats Panel
    const statsPanel = new Container();
    statsPanel.position.set(260, 12);
    const statsBg = new Graphics();
    drawPanel(statsBg, 326, 68, 10, THEME.panelDark, THEME.goldBorder, 2);
    statsPanel.addChild(statsBg);

    const hungerIcon = new Text({ text: "🍖", style: { fontSize: 17 } });
    hungerIcon.resolution = 2;
    hungerIcon.position.set(12, 9);

    const hungerTrack = new Graphics();
    drawPanel(hungerTrack, 232, 20, 10, 0x120a04, 0x7d5824, 1, 0.85);
    hungerTrack.position.set(42, 10);
    this.hungerBarFill.position.set(43, 11);

    this.hungerValText.anchor.set(1, 0.5);
    this.hungerValText.position.set(314, 20);

    const energyIcon = new Text({ text: "⚡", style: { fontSize: 17 } });
    energyIcon.resolution = 2;
    energyIcon.position.set(12, 39);

    const energyTrack = new Graphics();
    drawPanel(energyTrack, 232, 20, 10, 0x120a04, 0x7d5824, 1, 0.85);
    energyTrack.position.set(42, 40);
    this.energyBarFill.position.set(43, 41);

    this.energyValText.anchor.set(1, 0.5);
    this.energyValText.position.set(314, 50);

    statsPanel.addChild(
      hungerIcon,
      hungerTrack,
      this.hungerBarFill,
      this.hungerValText,
      energyIcon,
      energyTrack,
      this.energyBarFill,
      this.energyValText
    );
    this.container.addChild(statsPanel);

    // 3. Day Panel
    const dayPanel = new Container();
    dayPanel.position.set(600, 12);
    const dayBg = new Graphics();
    drawPanel(dayBg, 146, 44, 10, THEME.panelDark, THEME.goldBorder, 2);
    this.dayText.anchor.set(0.5);
    this.dayText.position.set(73, 22);
    dayPanel.addChild(dayBg, this.dayText);
    this.container.addChild(dayPanel);

    // 4. Gold Panel
    const goldPanel = new Container();
    goldPanel.position.set(758, 12);
    const goldBg = new Graphics();
    drawPanel(goldBg, 178, 44, 10, 0x573605, 0xe8b820, 2);
    this.goldText.anchor.set(0.5);
    this.goldText.position.set(89, 22);
    goldPanel.addChild(goldBg, this.goldText);
    this.container.addChild(goldPanel);

    // 5. Live Background Status Pills
    this.statusPillsContainer.position.set(950, 12);
    this.container.addChild(this.statusPillsContainer);

    // 7. Audio Toggle Button
    const audioBtn = new Container();
    audioBtn.position.set(GAME_CONSTANTS.width - 114, 12);
    const audioBg = new Graphics();
    drawPanel(audioBg, 44, 44, 10, THEME.panelDark, THEME.goldBorder, 2);
    this.audioText.anchor.set(0.5);
    this.audioText.position.set(22, 22);
    audioBtn.addChild(audioBg, this.audioText);
    audioBtn.eventMode = "static";
    audioBtn.cursor = "pointer";
    audioBtn.on("pointertap", () => {
      const muted = audioManager.toggleMute();
      this.audioText.text = muted ? "🔇" : "🔊";
    });
    this.container.addChild(audioBtn);

    // 8. Reset Button
    const resetBtn = new Container();
    resetBtn.position.set(GAME_CONSTANTS.width - 60, 12);
    const resetBg = new Graphics();
    drawPanel(resetBg, 44, 44, 10, THEME.redDark, THEME.redBorder, 2);
    const resetIcon = new Text({
      text: "↺",
      style: { fontSize: 22, fontWeight: "bold", fill: "#ffb4b4" },
    });
    resetIcon.resolution = 2;
    resetIcon.anchor.set(0.5);
    resetIcon.position.set(22, 21);
    resetBtn.addChild(resetBg, resetIcon);
    resetBtn.eventMode = "static";
    resetBtn.cursor = "pointer";
    resetBtn.on("pointerover", () =>
      drawPanel(resetBg, 44, 44, 10, 0x992626, 0xff6e6e, 2)
    );
    resetBtn.on("pointerout", () =>
      drawPanel(resetBg, 44, 44, 10, THEME.redDark, THEME.redBorder, 2)
    );
    resetBtn.on("pointertap", () => {
      eventBus.emit("sfx", "click");
      eventBus.emit("modal:open", { type: "confirm-reset" });
    });
    this.container.addChild(resetBtn);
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
    this.inventoryOpen = force !== undefined ? force : !this.inventoryOpen;
    this.invDrawer.visible = this.inventoryOpen;
    eventBus.emit("sfx", "click");
    this.updateInventoryHeader();
  }

  private updateInventoryHeader(): void {
    const used = gameStore.getUsedSlotCount();
    const arrow = this.inventoryOpen ? "▴" : "▾";
    this.invHeaderText.text = `📦 Inventory (${used}/${CONFIG.INVENTORY_SLOTS}) ${arrow}`;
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
    this.dayText.text = `☀️ Day ${s.day}`;
    this.goldText.text = `💰 ${s.gold}g`;
    this.hungerValText.text = `${Math.round(s.hunger)}`;
    this.energyValText.text = `${Math.round(s.energy)}`;
    this.drawStatBars();
  }

  private drawStatBars(): void {
    const maxW = 230;
    const h = 18;

    const hungerW = Math.max(0, (this.displayedHunger / 100) * maxW);
    const hungerColor =
      this.displayedHunger > 50
        ? THEME.green
        : this.displayedHunger > 25
          ? THEME.orange
          : THEME.red;
    this.hungerBarFill.clear();
    if (hungerW > 1) {
      this.hungerBarFill.roundRect(0, 0, hungerW, h, 9).fill(hungerColor);
    }

    const energyW = Math.max(0, (this.displayedEnergy / 100) * maxW);
    const energyColor =
      this.displayedEnergy > 50
        ? THEME.blue
        : this.displayedEnergy > 25
          ? THEME.purple
          : 0xc0392b;
    this.energyBarFill.clear();
    if (energyW > 1) {
      this.energyBarFill.roundRect(0, 0, energyW, h, 9).fill(energyColor);
    }
  }

  private refreshInventory(addedSlotIndex?: number): void {
    this.updateInventoryHeader();
    const slotSize = 66;

    for (let i = 0; i < this.slots.length; i++) {
      const visual = this.slots[i];
      const slot = gameStore.inventory[i];
      visual.iconContainer.removeChildren();
      visual.countBg.clear();

      if (slot && ITEMS[slot.id]) {
        const item = ITEMS[slot.id];
        drawPanel(
          visual.bg,
          slotSize,
          slotSize,
          8,
          0x2d1706,
          item.heals > 0 ? 0x6fcf6f : 0xa07030,
          1.6,
          0.95
        );
        visual.bg.position.set(-slotSize / 2, -slotSize / 2);
        visual.container.cursor = "pointer";

        if (item.assetKey) {
          const sp = new Sprite(Assets.get(item.assetKey));
          const maxDim = 36;
          const sc = Math.min(maxDim / sp.texture.width, maxDim / sp.texture.height);
          sp.anchor.set(0.5);
          sp.scale.set(sc);
          sp.position.set(0, 3);
          visual.iconContainer.addChild(sp);
        } else {
          const em = new Text({ text: item.emoji, style: { fontSize: 28 } });
          em.resolution = 2;
          em.anchor.set(0.5);
          em.position.set(0, 3);
          visual.iconContainer.addChild(em);
        }

        visual.nameText.text = item.name;
        visual.countText.text = `${slot.count}`;

        const pillW = Math.max(22, visual.countText.width + 10);
        visual.countBg
          .roundRect(slotSize / 2 - pillW - 1, slotSize / 2 - 20, pillW, 19, 9)
          .fill(0x784400)
          .stroke({ color: 0xe8b820, width: 1.4 });
        visual.countText.position.set(slotSize / 2 - pillW / 2 - 1, slotSize / 2 - 10);

        if (addedSlotIndex === i) {
          visual.popScale = 1.28;
        }
      } else {
        drawPanel(visual.bg, slotSize, slotSize, 8, 0x140a03, 0x472e12, 1.2, 0.55);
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
      pills.push({ text: "🍲 Dish Ready!", target: "home", color: 0x1e5c2e });
    } else if (gameStore.cooking.active) {
      pills.push({
        text: `🔥 ${formatTimer(gameStore.cooking.remainingSec)}`,
        target: "home",
        color: 0x5c340e,
      });
    }

    if (gameStore.electricNet.ready) {
      pills.push({ text: "⚡ Net Ready!", target: "fishing", color: 0x1a5c7e });
    } else if (gameStore.electricNet.active) {
      const rem = Math.max(
        0,
        gameStore.electricNet.durationSec - gameStore.electricNet.elapsedSec
      );
      pills.push({
        text: `⚡ Net ${formatTimer(rem)}`,
        target: "fishing",
        color: 0x173e5c,
      });
    }

    if (gameStore.mine.active) {
      const rem = Math.max(0, (gameStore.mine.totalMs - gameStore.mine.elapsedMs) / 1000);
      pills.push({
        text: `⛏️ ${formatTimer(rem)}`,
        target: "mine",
        color: 0x4d3316,
      });
    }

    const readyCrops = gameStore.getReadyCropCount();
    if (readyCrops > 0 && gameStore.currentLocation !== "farm") {
      pills.push({
        text: `🌾 ${readyCrops} Ready`,
        target: "farm",
        color: 0x2a571c,
      });
    }

    let offsetX = 0;
    for (const pill of pills) {
      const c = new Container();
      c.position.set(offsetX, 4);
      const t = new Text({
        text: pill.text,
        style: {
          fontFamily: THEME.fontFamily,
          fontSize: 14,
          fontWeight: "bold",
          fill: "#fff4d0",
        },
      });
      t.resolution = 2;
      const w = t.width + 24;
      const h = 36;
      const bg = new Graphics();
      drawPanel(bg, w, h, 18, pill.color, THEME.goldBorder, 1.5, 0.95);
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
