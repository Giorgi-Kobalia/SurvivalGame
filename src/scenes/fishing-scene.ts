import { AnimatedSprite, Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { CONFIG, GAME_CONSTANTS, THEME } from "../constants";
import { eventBus } from "../core";
import { clamp, createAnimatedSprite, formatTimer } from "../functions";
import { gameStore } from "../systems";
import { createUiButton, drawPanel } from "../ui";
import { BaseScene } from "./base-scene";

export class FishingScene extends BaseScene {
  // Ambient sky & water layers
  private skyCloud: Sprite;
  private birds: AnimatedSprite;
  private birdsBaseY = 105;
  private swayReeds: Array<{ target: Container; phase: number; amp: number }> = [];
  private waterLayer = new Graphics();
  private animClock = 0;

  // Manual Rod Station
  private rodPanel = new Container();
  private castBtnContainer = new Container();
  private activeRodContainer = new Container();
  private barTrack = new Graphics();
  private zoneGraphic = new Graphics();
  private perfectGraphic = new Graphics();
  private markerGraphic = new Graphics();
  private autoFailBar = new Graphics();

  private fishingActive = false;
  private markerPos = 0; // 0..100
  private markerDir = 1;
  private zoneStart = 30;
  private autoFailRemaining = CONFIG.FISHING_AUTOFAIL_SEC;

  // Electric Fishing Net Station
  private netPanel = new Container();
  private netGraphic = new Graphics();
  private netStatusText: Text;
  private netProgressBar = new Graphics();
  private netBtnContainer = new Container();

  constructor() {
    super();

    this.addBackground("bg_fishing");

    // Drifting sky cloud & flying birds
    this.skyCloud = new Sprite(Assets.get("home_sky"));
    this.skyCloud.alpha = 0.88;
    this.skyCloud.position.set(180, 82);
    this.container.addChild(this.skyCloud);

    this.birds = createAnimatedSprite("home_birds_sheet", 0.14);
    this.birds.position.set(-140, this.birdsBaseY);
    this.container.addChild(this.birds);

    // Gently swaying shoreline reeds & grass tufts
    const reedsLayer = new Container();
    const reedPositions = [
      { x: 1620, y: 515, h: 64 },
      { x: 1675, y: 525, h: 72 },
      { x: 1735, y: 518, h: 68 },
      { x: 1510, y: 510, h: 52 },
    ];
    reedPositions.forEach((r, idx) => {
      const c = new Container();
      c.position.set(r.x, r.y);
      const g = new Graphics();
      g.moveTo(0, 0).lineTo(-3, -r.h).stroke({ color: 0x1b3d32, width: 3.5 });
      g.roundRect(-7, -r.h - 14, 8, 22, 4).fill(0x6e3f20);
      g.moveTo(6, 0).lineTo(14, -r.h * 0.72).stroke({ color: 0x3b5928, width: 2.5 });
      c.addChild(g);
      reedsLayer.addChild(c);
      this.swayReeds.push({ target: c, phase: idx * 1.1, amp: 0.055 });
    });
    this.container.addChild(reedsLayer);

    this.container.addChild(this.waterLayer);

    this.netStatusText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fill: "#cbe7ff",
        align: "center",
        wordWrap: true,
        wordWrapWidth: 360,
      },
    });
    this.netStatusText.resolution = 2;

    this.buildRodStation();
    this.buildElectricNetStation();
    this.addPointer(70, 490);

    this.subscribe(eventBus.on("fishing:changed", () => this.syncElectricNet()));
    this.subscribe(eventBus.on("state:changed", () => this.syncElectricNet()));
    this.syncElectricNet();
  }

  private buildRodStation(): void {
    this.rodPanel.position.set(470, 200);

    const bg = new Graphics();
    drawPanel(bg, 470, 224, 14, 0x10253b, 0x4090cc, 2.2, 0.92);
    this.rodPanel.addChild(bg);

    const title = new Text({
      text: "🎣 MANUAL FISHING ROD",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 20,
        fontWeight: "bold",
        fill: "#d6eeff",
        letterSpacing: 1,
      },
    });
    title.resolution = 2;
    title.anchor.set(0.5, 0);
    title.position.set(235, 16);
    this.rodPanel.addChild(title);

    const subtitle = new Text({
      text: "Hit green to catch 1🐟 · Hit gold center for Perfect (2🐟)!",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fill: "#98c8ed",
      },
    });
    subtitle.resolution = 2;
    subtitle.anchor.set(0.5, 0);
    subtitle.position.set(235, 44);
    this.rodPanel.addChild(subtitle);

    // Idle cast button
    const castBtn = createUiButton({
      width: 280,
      height: 74,
      label: `🎣 Cast Rod (−${CONFIG.ENERGY_COST_FISHING} ⚡)`,
      sublabel: "or press Space",
      variant: "blue",
      fontSize: 20,
      onClick: () => this.startFishing(),
    });
    castBtn.position.set(95, 102);
    this.castBtnContainer.addChild(castBtn);
    this.rodPanel.addChild(this.castBtnContainer);

    // Active timing bar
    this.activeRodContainer.position.set(25, 76);
    this.activeRodContainer.visible = false;

    const barW = 420;
    const barH = 34;
    drawPanel(this.barTrack, barW, barH, 16, 0x07131f, 0x4090cc, 2, 0.95);

    const catchBtn = createUiButton({
      width: 260,
      height: 60,
      label: "CATCH! (Space)",
      variant: "red",
      fontSize: 22,
      onClick: () => this.attemptCatch(),
    });
    catchBtn.position.set(80, 62);

    this.activeRodContainer.addChild(
      this.barTrack,
      this.zoneGraphic,
      this.perfectGraphic,
      this.markerGraphic,
      this.autoFailBar,
      catchBtn
    );
    this.rodPanel.addChild(this.activeRodContainer);
    this.container.addChild(this.rodPanel);
  }

  private buildElectricNetStation(): void {
    this.netPanel.position.set(1020, 200);

    const bg = new Graphics();
    drawPanel(bg, 430, 224, 14, 0x10253b, 0x4cc46e, 2.2, 0.92);
    this.netPanel.addChild(bg);

    const title = new Text({
      text: "⚡ ELECTRIC FISHING NET",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 20,
        fontWeight: "bold",
        fill: "#d6ffe0",
        letterSpacing: 1,
      },
    });
    title.resolution = 2;
    title.anchor.set(0.5, 0);
    title.position.set(215, 16);
    this.netPanel.addChild(title);

    this.netStatusText.anchor.set(0.5, 0);
    this.netStatusText.position.set(215, 50);
    this.netPanel.addChild(this.netStatusText);

    this.netProgressBar.position.set(45, 98);
    this.netPanel.addChild(this.netProgressBar);

    this.netBtnContainer.position.set(75, 128);
    this.netPanel.addChild(this.netBtnContainer);

    this.container.addChild(this.netPanel);
    this.container.addChild(this.netGraphic);
  }

  private syncElectricNet(): void {
    this.netBtnContainer.removeChildren();
    this.netProgressBar.clear();

    const unlocked = gameStore.isElectricNetUnlocked();
    const net = gameStore.electricNet;

    if (!unlocked) {
      this.netStatusText.text =
        "Automated winch net: lower into the water and collect hauls of fish!";
      const btn = createUiButton({
        width: 280,
        height: 68,
        label: "🔒 Unlock in Blueprints",
        sublabel: "Available at Home (120g)",
        variant: "neutral",
        fontSize: 17,
        onClick: () => {
          eventBus.emit("scene:request", "home");
        },
      });
      this.netBtnContainer.addChild(btn);
      return;
    }

    const netCfg = CONFIG.FISHING_NET_LEVELS[gameStore.stats.fishingNetLevel - 1];
    const speedCfg =
      CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel];

    if (net.ready) {
      this.netStatusText.text = `✨ Net raised! Caught ${net.pendingFish} fresh fish!`;
      this.netProgressBar.roundRect(0, 0, 340, 14, 7).fill(0x2ecc71);
      const btn = createUiButton({
        width: 280,
        height: 68,
        label: `🐟 Collect ${net.pendingFish} Fish!`,
        variant: "green",
        fontSize: 20,
        onClick: () => {
          gameStore.collectElectricNet();
        },
      });
      this.netBtnContainer.addChild(btn);
    } else if (net.active) {
      const rem = Math.max(0, net.durationSec - net.elapsedSec);
      const pct = clamp(net.elapsedSec / net.durationSec, 0, 1);
      this.netStatusText.text = `⚡ Net lowered underwater · ${formatTimer(rem)} left`;

      this.netProgressBar.roundRect(0, 0, 340, 14, 7).fill(0x07131f);
      if (pct > 0.01) {
        this.netProgressBar.roundRect(0, 0, 340 * pct, 14, 7).fill(0x38bdf8);
      }

      const btn = createUiButton({
        width: 280,
        height: 68,
        label: "⚡ Catching Fish...",
        sublabel: "Safe to visit other locations",
        disabled: true,
        variant: "blue",
        fontSize: 18,
      });
      this.netBtnContainer.addChild(btn);
    } else {
      this.netStatusText.text = `Lv.${gameStore.stats.fishingNetLevel} Net · ${netCfg.fishMin}–${netCfg.fishMax} fish in ${speedCfg.durationSec}s`;
      const btn = createUiButton({
        width: 280,
        height: 68,
        label: `⚡ Lower Net (−${CONFIG.ENERGY_COST_NET} ⚡)`,
        sublabel: "Auto-rises when full",
        variant: "green",
        fontSize: 19,
        onClick: () => {
          gameStore.startElectricNet();
        },
      });
      this.netBtnContainer.addChild(btn);
    }
  }

  private startFishing(): void {
    if (this.fishingActive) return;
    if (!gameStore.spendEnergy(CONFIG.ENERGY_COST_FISHING)) return;

    this.fishingActive = true;
    this.markerPos = 0;
    this.markerDir = 1;
    this.autoFailRemaining = CONFIG.FISHING_AUTOFAIL_SEC;
    this.zoneStart =
      CONFIG.FISHING_ZONE_MIN +
      Math.random() * (CONFIG.FISHING_ZONE_MAX_START - CONFIG.FISHING_ZONE_MIN);

    this.castBtnContainer.visible = false;
    this.activeRodContainer.visible = true;
    eventBus.emit("sfx", "splash");
    this.drawFishingBar();
  }

  private stopFishing(): void {
    this.fishingActive = false;
    this.castBtnContainer.visible = true;
    this.activeRodContainer.visible = false;
  }

  private attemptCatch(): void {
    if (!this.fishingActive) return;

    const zoneEnd = this.zoneStart + CONFIG.FISHING_ZONE_WIDTH;
    const zoneCenter = this.zoneStart + CONFIG.FISHING_ZONE_WIDTH / 2;
    const perfectHalf = CONFIG.FISHING_PERFECT_WIDTH / 2;

    const inPerfect =
      this.markerPos >= zoneCenter - perfectHalf &&
      this.markerPos <= zoneCenter + perfectHalf;
    const inZone = this.markerPos >= this.zoneStart && this.markerPos <= zoneEnd;

    this.stopFishing();

    if (inPerfect) {
      gameStore.addItem("fish", 2);
      eventBus.emit("sfx", "perfect");
      eventBus.emit("floatingText", {
        text: "⭐ PERFECT! +2 🐟",
        x: 655,
        y: 440,
        color: "#ffe28a",
      });
    } else if (inZone) {
      gameStore.addItem("fish", 1);
      eventBus.emit("sfx", "catch");
      eventBus.emit("floatingText", {
        text: "+1 🐟 Fish",
        x: 655,
        y: 440,
        color: "#7dd3fc",
      });
    } else {
      eventBus.emit("sfx", "error");
      eventBus.emit("notify", { text: "Missed! Try again.", tone: "red" });
    }
  }

  private drawFishingBar(): void {
    const barW = 420;
    const barH = 34;

    const zX = (this.zoneStart / 100) * barW;
    const zW = (CONFIG.FISHING_ZONE_WIDTH / 100) * barW;
    this.zoneGraphic.clear();
    this.zoneGraphic
      .rect(zX, 2, zW, barH - 4)
      .fill({ color: 0x2ecc71, alpha: 0.52 });

    const pCenter = this.zoneStart + CONFIG.FISHING_ZONE_WIDTH / 2;
    const pW = (CONFIG.FISHING_PERFECT_WIDTH / 100) * barW;
    const pX = (pCenter / 100) * barW - pW / 2;
    this.perfectGraphic.clear();
    this.perfectGraphic
      .rect(pX, 2, pW, barH - 4)
      .fill({ color: 0xf4d060, alpha: 0.78 });

    const mX = (this.markerPos / 100) * (barW - 8) + 2;
    this.markerGraphic.clear();
    this.markerGraphic.roundRect(mX, 0, 6, barH, 3).fill(0xffffff);

    // Remaining time thin bar under main bar
    const timePct = clamp(this.autoFailRemaining / CONFIG.FISHING_AUTOFAIL_SEC, 0, 1);
    this.autoFailBar.clear();
    this.autoFailBar.roundRect(0, 42, barW, 8, 4).fill(0x07131f);
    this.autoFailBar
      .roundRect(0, 42, barW * timePct, 8, 4)
      .fill(timePct > 0.3 ? 0x4ca3e0 : 0xe74c3c);
  }

  public override handleSpaceKey(): void {
    if (this.fishingActive) {
      this.attemptCatch();
    } else {
      this.startFishing();
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.animClock += dt;

    // Drifting sky cloud & birds
    this.skyCloud.x += 13 * dt;
    if (this.skyCloud.x > GAME_CONSTANTS.width + 60) {
      this.skyCloud.x = -this.skyCloud.width - 40;
    }

    this.birds.x += 45 * dt;
    this.birds.y = this.birdsBaseY + Math.sin(this.animClock * 1.5) * 9;
    if (this.birds.x > GAME_CONSTANTS.width + 60) {
      this.birds.x = -this.birds.width - 60;
      this.birdsBaseY = 85 + Math.random() * 85;
    }

    // Gentle lakeside reeds swaying in the breeze
    for (const r of this.swayReeds) {
      r.target.rotation = Math.sin(this.animClock * 1.9 + r.phase) * r.amp;
    }

    // Gentle animated ripples on calm lake water
    this.waterLayer.clear();
    for (let i = 0; i < 4; i++) {
      const phase = (this.animClock * 0.42 + i * 0.25) % 1;
      const rx = 780 + i * 260;
      const ry = 805 + (i % 2) * 42;
      const radius = 14 + phase * 62;
      this.waterLayer
        .ellipse(rx, ry, radius, radius * 0.26)
        .stroke({ color: 0xfff4c8, width: 2, alpha: (1 - phase) * 0.5 });
    }

    // Electric net underwater glow dropping right from the wooden pier winch
    this.netGraphic.clear();
    if (gameStore.electricNet.active) {
      const pulse = 0.5 + 0.5 * Math.sin(this.animClock * 8);
      this.netGraphic
        .moveTo(1255, 535)
        .lineTo(1255, 825)
        .stroke({ color: 0x7dd3fc, width: 3.5, alpha: 0.9 });
      this.netGraphic
        .ellipse(1255, 825, 86 + pulse * 14, 24 + pulse * 5)
        .stroke({ color: 0x38bdf8, width: 3, alpha: 0.55 + pulse * 0.4 });
    }

    // Manual fishing minigame 60fps Ticker update
    if (this.fishingActive) {
      this.markerPos += this.markerDir * CONFIG.FISHING_MARKER_SPEED * dt;
      if (this.markerPos >= 98) {
        this.markerPos = 98;
        this.markerDir = -1;
      } else if (this.markerPos <= 0) {
        this.markerPos = 0;
        this.markerDir = 1;
      }

      this.autoFailRemaining -= dt;
      if (this.autoFailRemaining <= 0) {
        this.stopFishing();
        eventBus.emit("sfx", "error");
        eventBus.emit("notify", { text: "The fish got away...", tone: "red" });
        return;
      }

      this.drawFishingBar();
    }
  }
}
