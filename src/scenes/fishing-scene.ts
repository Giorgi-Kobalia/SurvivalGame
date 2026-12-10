import { AnimatedSprite, Assets, Container, Graphics, Sprite } from "pixi.js";
import {
  createItemIcon,
  EmptyPierSpotVisual,
  FishermanHutVisual,
  FishermanVisual,
  TackleBoxVisual,
} from "../art";
import { CONFIG, GAME_CONSTANTS } from "../constants";
import { eventBus } from "../core";
import { clamp, createAnimatedSprite, formatTimer, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { createUiButton, RusticTimerBadge } from "../ui";
import { BaseScene } from "./base-scene";

export class FishingScene extends BaseScene {
  // Ambient sky, hut & water layers
  private skyCloud: Sprite;
  private birds: AnimatedSprite;
  private birdsBaseY = 105;
  private swayReeds: Array<{ target: Container; phase: number; amp: number }> = [];
  private waterLayer = new Graphics();
  private playerCastLine = new Graphics();
  private animClock = 0;

  // Scenic props on bank & pier
  private hut: FishermanHutVisual;
  private tackleBox: TackleBoxVisual;
  private emptyPierSpot: EmptyPierSpotVisual;
  private fisherman: FishermanVisual;
  private fishermanTimer: RusticTimerBadge;

  // Vertical Fishing Mini-Game (right side over the water)
  private fishingHud = new Container();
  private gaugeWaterCol = new Graphics();
  private zoneGraphic = new Graphics();
  private perfectGraphic = new Graphics();
  private markerGraphic = new Graphics();
  private autoFailBar = new Graphics();
  private bubblesGraphic = new Graphics();
  private fishingHudAlpha = 0;

  private readonly colX = 32;
  private readonly colY = 30;
  private readonly colW = 44;
  private readonly colH = 382;

  private fishingActive = false;
  private markerPos = 0; // 0 (bottom) .. 100 (top)
  private markerDir = 1;
  private zoneStart = 30;
  private autoFailRemaining = CONFIG.FISHING_AUTOFAIL_SEC;

  constructor() {
    super();

    this.addBackground("bg_fishing");

    // 1. Drifting sky cloud & flying birds
    this.skyCloud = new Sprite(Assets.get("home_sky"));
    this.skyCloud.alpha = 0.88;
    this.skyCloud.position.set(180, 82);
    this.container.addChild(this.skyCloud);

    this.birds = createAnimatedSprite("home_birds_sheet", 0.14);
    this.birds.position.set(-140, this.birdsBaseY);
    this.container.addChild(this.birds);

    // 2. Gently swaying shoreline reeds on far bank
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

    // 3. Lake water ripples & player active cast line
    this.container.addChild(this.waterLayer, this.playerCastLine);

    // 4. Cozy Fisherman's Hut on the grassy bank beside the pier
    this.hut = new FishermanHutVisual(true);
    this.hut.container.position.set(405, 622);
    this.hut.container.scale.set(0.96);
    this.container.addChild(this.hut.container);

    // 5. Interactive Tackle Box with fishing rods & bait sitting on the pier
    this.tackleBox = new TackleBoxVisual();
    this.tackleBox.container.position.set(785, 678);
    makeInteractive({
      target: this.tackleBox.container,
      onClick: () => {
        if (this.fishingActive) {
          this.attemptCatch();
        } else {
          this.startFishing();
        }
      },
      tooltip: () => {
        const rodLvl = gameStore.stats.fishingRodLevel;
        const rodCfg = CONFIG.FISHING_ROD_LEVELS[rodLvl];
        return this.fishingActive
          ? {
              text: "Line Cast!",
              subtext: "Click the vertical gauge or press Space to catch!",
            }
          : {
              text: `Fishing Tackle Box (Rod Lv.${rodLvl + 1})`,
              subtext: `Click to cast (−${CONFIG.ENERGY_COST_FISHING} Energy) · ${rodCfg.fishNormal} Fish (${rodCfg.fishPerfect} on Perfect!)`,
            };
      },
      hoverScale: 1.04,
    });
    this.tackleBox.container.on("pointerover", () => this.tackleBox.setHovered(true));
    this.tackleBox.container.on("pointerout", () => this.tackleBox.setHovered(false));
    this.container.addChild(this.tackleBox.container);

    // 6. Empty pier spot (shown before Fisherman is hired)
    this.emptyPierSpot = new EmptyPierSpotVisual();
    this.emptyPierSpot.container.position.set(1345, 668);
    makeInteractive({
      target: this.emptyPierSpot.container,
      onClick: () => {
        eventBus.emit("sfx", "click");
        eventBus.emit("notify", {
          text: "Hire the Fisherman in Home Blueprints (120g)!",
          tone: "gold",
        });
      },
      tooltip: () => ({
        text: "Fisherman's Spot",
        subtext: "Hire a Fisherman in Home Blueprints to catch fish automatically",
      }),
      hoverScale: 1.04,
    });
    this.container.addChild(this.emptyPierSpot.container);

    // 7. Hired Fisherman helper (replaces Electric Fishing Net!)
    this.fisherman = new FishermanVisual();
    this.fisherman.container.position.set(1345, 668);
    makeInteractive({
      target: this.fisherman.container,
      onClick: () => this.handleFishermanClick(),
      tooltip: () => {
        const lvl = gameStore.stats.fishingNetLevel;
        if (lvl <= 0) return null;
        const cfg = CONFIG.FISHING_NET_LEVELS[lvl - 1];
        const spd = CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel];
        if (gameStore.electricNet.ready && gameStore.electricNet.pendingFish > 0) {
          return {
            text: `Fisherman's Basket (${gameStore.electricNet.pendingFish} Fish)`,
            subtext: "Click to collect fish into your inventory",
          };
        }
        return {
          text: `Fisherman (Lv.${lvl})`,
          subtext: `Auto-catches ${cfg.fishMin}–${cfg.fishMax} fish every ${spd.durationSec}s`,
        };
      },
      hoverScale: 1.02,
    });
    this.container.addChild(this.fisherman.container);

    // Compact rustic timer badge tucked neatly under the Fisherman's boots
    this.fishermanTimer = new RusticTimerBadge({
      accentColor: 0x6ec0c7,
      compact: true,
    });
    this.fishermanTimer.container.position.set(1345, 704);
    this.container.addChild(this.fishermanTimer.container);

    // 8. Vertical Fishing Mini-Game Gauge on the right side over the water
    this.buildVerticalFishingGauge();
    this.container.addChild(this.fishingHud);

    // 9. Travel signpost on the left meadow
    this.addPointer(52, 512);

    this.subscribe(eventBus.on("fishing:changed", () => this.syncFisherman()));
    this.subscribe(eventBus.on("state:changed", () => this.syncFisherman()));
    this.subscribe(
      eventBus.on("fishing:worker-catch", () => {
        this.fisherman.triggerCatchAnimation();
      })
    );

    this.syncFisherman();
  }

  private buildVerticalFishingGauge(): void {
    this.fishingHud.position.set(1620, 178);
    this.fishingHud.visible = false;
    this.fishingHud.alpha = 0;

    const frameW = 98;
    const frameH = 442;

    // Warm carved timber vertical frame (matching wooden pier & signpost)
    const frame = new Graphics();
    // Soft drop shadow on water
    frame.roundRect(4, 6, frameW, frameH, 16).fill({ color: 0x163033, alpha: 0.35 });
    // Outer dark timber casing
    frame.roundRect(0, 0, frameW, frameH, 16).fill(0x3a2110);
    // Warm inner wood border
    frame.roundRect(4, 4, frameW - 8, frameH - 8, 12).fill(0x5c361a);
    frame.roundRect(0, 0, frameW, frameH, 16).stroke({ color: 0xc29032, width: 2.2 });

    // Corner brass rivets
    const rivets = [
      [12, 12],
      [frameW - 12, 12],
      [12, frameH - 12],
      [frameW - 12, frameH - 12],
    ];
    for (const [rx, ry] of rivets) {
      frame.circle(rx, ry, 3.2).fill(0xe6ba4c);
      frame.circle(rx - 0.8, ry - 0.8, 1.1).fill(0xfff3c4);
    }

    // Hand-drawn storybook fish emblem at top of vertical gauge
    const headerIcon = createItemIcon("fish", 24);
    headerIcon.position.set(this.colX + this.colW / 2, 16);

    // Deep turquoise water column backdrop inside gauge
    this.gaugeWaterCol
      .roundRect(this.colX, this.colY, this.colW, this.colH, 10)
      .fill(0x1b454c)
      .stroke({ color: 0x2f6b73, width: 2 });

    // Clicking anywhere on the vertical gauge also attempts catch!
    const gaugeHit = new Graphics()
      .roundRect(0, 0, frameW, frameH, 16)
      .fill({ color: 0xffffff, alpha: 0.001 });
    gaugeHit.eventMode = "static";
    gaugeHit.cursor = "pointer";
    gaugeHit.on("pointertap", (e) => {
      e.stopPropagation();
      this.attemptCatch();
    });

    // Warm storybook Catch button neatly below the vertical gauge
    const catchBtn = createUiButton({
      width: 146,
      height: 52,
      label: "CATCH!",
      sublabel: "Space / Click",
      variant: "terracotta",
      fontSize: 18,
      onClick: () => this.attemptCatch(),
    });
    catchBtn.position.set((frameW - 146) / 2, frameH + 14);

    this.fishingHud.addChild(
      frame,
      headerIcon,
      this.gaugeWaterCol,
      this.bubblesGraphic,
      this.zoneGraphic,
      this.perfectGraphic,
      this.markerGraphic,
      this.autoFailBar,
      gaugeHit,
      catchBtn
    );
  }

  private handleFishermanClick(): void {
    if (gameStore.electricNet.ready && gameStore.electricNet.pendingFish > 0) {
      eventBus.emit("sfx", "fisherman_voice");
      gameStore.collectElectricNet();
      return;
    }
    const lvl = gameStore.stats.fishingNetLevel;
    if (lvl > 0) {
      const cfg = CONFIG.FISHING_NET_LEVELS[lvl - 1];
      const spd = CONFIG.FISHING_NET_SPEED_LEVELS[gameStore.stats.fishingNetSpeedLevel];
      eventBus.emit("sfx", "fisherman_voice");
      eventBus.emit("notify", {
        text: `Fisherman Lv.${lvl}: catches ${cfg.fishMin}–${cfg.fishMax} fish every ${spd.durationSec}s`,
        tone: "gold",
      });
    }
  }

  private syncFisherman(): void {
    const hired = gameStore.isElectricNetUnlocked();
    this.fisherman.container.visible = hired;
    this.fishermanTimer.container.visible = hired;
    this.emptyPierSpot.container.visible = !hired;

    if (!hired) return;

    const net = gameStore.electricNet;
    const hasPending = net.ready && net.pendingFish > 0;
    this.fisherman.setHasPendingFish(hasPending);

    if (hasPending) {
      this.fishermanTimer.updateState(`+${net.pendingFish} Fish`, 1, { ready: true });
    } else {
      const dur = Math.max(1, net.durationSec);
      const rem = Math.max(0, dur - net.elapsedSec);
      const pct = clamp(net.elapsedSec / dur, 0, 1);
      this.fishermanTimer.updateState(formatTimer(rem), pct, {
        accentColor: 0x6ec0c7,
      });
    }
  }

  private startFishing(): void {
    if (this.fishingActive) return;
    if (!gameStore.spendEnergy(CONFIG.ENERGY_COST_FISHING)) return;

    this.fishingActive = true;
    this.markerPos = 0;
    this.markerDir = 1;
    this.autoFailRemaining = CONFIG.FISHING_AUTOFAIL_SEC;
    const rodCfg = CONFIG.FISHING_ROD_LEVELS[gameStore.stats.fishingRodLevel];
    const maxStart = Math.max(CONFIG.FISHING_ZONE_MIN, 88 - rodCfg.zoneWidth);
    this.zoneStart =
      CONFIG.FISHING_ZONE_MIN + Math.random() * (maxStart - CONFIG.FISHING_ZONE_MIN);

    this.fishingHud.visible = true;
    eventBus.emit("sfx", "splash");
    this.drawFishingGauge();
  }

  private stopFishing(): void {
    this.fishingActive = false;
  }

  private attemptCatch(): void {
    if (!this.fishingActive) return;

    const rodCfg = CONFIG.FISHING_ROD_LEVELS[gameStore.stats.fishingRodLevel];
    const zoneEnd = this.zoneStart + rodCfg.zoneWidth;
    const zoneCenter = this.zoneStart + rodCfg.zoneWidth / 2;
    const perfectHalf = rodCfg.perfectWidth / 2;

    const inPerfect =
      this.markerPos >= zoneCenter - perfectHalf &&
      this.markerPos <= zoneCenter + perfectHalf;
    const inZone = this.markerPos >= this.zoneStart && this.markerPos <= zoneEnd;

    this.stopFishing();

    if (inPerfect) {
      gameStore.addItem("fish", rodCfg.fishPerfect);
      eventBus.emit("sfx", "perfect");
      eventBus.emit("floatingText", {
        text: `PERFECT! +${rodCfg.fishPerfect} Fish`,
        x: 1520,
        y: 440,
        color: "#ffe28a",
      });
    } else if (inZone) {
      gameStore.addItem("fish", rodCfg.fishNormal);
      eventBus.emit("sfx", "catch");
      eventBus.emit("floatingText", {
        text: `+${rodCfg.fishNormal} Fish`,
        x: 1520,
        y: 440,
        color: "#a8f0e8",
      });
    } else {
      eventBus.emit("sfx", "fish_miss");
      eventBus.emit("notify", { text: "Missed! The fish slipped away.", tone: "red" });
    }
  }

  private drawFishingGauge(): void {
    const x = this.colX + 3;
    const w = this.colW - 6;
    const bottomY = this.colY + this.colH;
    const rodCfg = CONFIG.FISHING_ROD_LEVELS[gameStore.stats.fishingRodLevel];

    // Helper: map 0..100 (bottom -> top) to Y pixel coordinate
    const pctToY = (pct: number) => bottomY - (pct / 100) * this.colH;

    // 1. Sage-green catch zone (vertical slice scaled by Rod level)
    const zTopY = pctToY(this.zoneStart + rodCfg.zoneWidth);
    const zH = (rodCfg.zoneWidth / 100) * this.colH;
    this.zoneGraphic.clear();
    this.zoneGraphic
      .roundRect(x, zTopY, w, zH, 6)
      .fill({ color: 0x62b868, alpha: 0.72 })
      .stroke({ color: 0x9ce89e, width: 1.4, alpha: 0.85 });

    // 2. Warm golden Perfect center band (wider at higher Rod levels)
    const pCenter = this.zoneStart + rodCfg.zoneWidth / 2;
    const pH = (rodCfg.perfectWidth / 100) * this.colH;
    const pTopY = pctToY(pCenter + rodCfg.perfectWidth / 2);
    this.perfectGraphic.clear();
    this.perfectGraphic
      .roundRect(x + 1, pTopY, w - 2, pH, 4)
      .fill({ color: 0xf4d060, alpha: 0.92 });

    // 3. Animated vertical bobber/fish slider marker
    const mY = clamp(pctToY(this.markerPos), this.colY + 8, bottomY - 8);
    this.markerGraphic.clear();
    // Crisp horizontal indicator bar with flanking pointer triangles
    this.markerGraphic
      .roundRect(this.colX - 4, mY - 4.5, this.colW + 8, 9, 4)
      .fill(0xfff8e2)
      .stroke({ color: 0x3a2110, width: 1.8 });
    // Red bobber center dot
    this.markerGraphic.circle(this.colX + this.colW / 2, mY, 3.8).fill(0xc94a32);
    // Flanking pointer arrowheads
    this.markerGraphic
      .poly([this.colX - 11, mY - 5, this.colX - 3, mY, this.colX - 11, mY + 5])
      .fill(0xf4d060);
    this.markerGraphic
      .poly([
        this.colX + this.colW + 11,
        mY - 5,
        this.colX + this.colW + 3,
        mY,
        this.colX + this.colW + 11,
        mY + 5,
      ])
      .fill(0xf4d060);

    // 4. Vertical remaining-time strip neatly tucked along left of column
    const timePct = clamp(this.autoFailRemaining / CONFIG.FISHING_AUTOFAIL_SEC, 0, 1);
    const barX = 13;
    const barW = 9;
    this.autoFailBar.clear();
    this.autoFailBar
      .roundRect(barX, this.colY, barW, this.colH, 4)
      .fill(0x1f1209)
      .stroke({ color: 0x7d5824, width: 1 });
    const fillH = Math.max(0, Math.round((this.colH - 2) * timePct));
    if (fillH > 2) {
      this.autoFailBar
        .rect(barX + 1, bottomY - 1 - fillH, barW - 2, fillH)
        .fill(timePct > 0.32 ? 0xe8b948 : 0xd1523e);
    }

    // 5. Gentle rising bubbles inside the water column
    this.bubblesGraphic.clear();
    for (let i = 0; i < 4; i++) {
      const bPhase = (this.animClock * 0.35 + i * 0.27) % 1;
      const bx = this.colX + 10 + ((i * 11) % (this.colW - 20)) + Math.sin(this.animClock * 2 + i) * 3;
      const by = bottomY - 8 - bPhase * (this.colH - 16);
      this.bubblesGraphic
        .circle(bx, by, 2.2 + (i % 2))
        .fill({ color: 0xc2eff2, alpha: (1 - bPhase) * 0.35 });
    }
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

    // Update hut chimney smoke, tackle box hover glow & Fisherman animation
    this.hut.update(deltaMs);
    this.tackleBox.update(deltaMs);
    if (this.fisherman.container.visible) {
      this.fisherman.update(deltaMs);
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

    // Smooth fade in/out for vertical fishing gauge
    const hudTarget = this.fishingActive ? 1 : 0;
    this.fishingHudAlpha += (hudTarget - this.fishingHudAlpha) * Math.min(1, dt * 12);
    this.fishingHud.alpha = this.fishingHudAlpha;
    if (!this.fishingActive && this.fishingHudAlpha < 0.02) {
      this.fishingHud.visible = false;
    }

    // Draw active player fishing line & bobber into foreground lake water while minigame is active
    this.playerCastLine.clear();
    if (this.fishingActive) {
      const bobX = 1095;
      const bobY = 822 + Math.sin(this.animClock * 8) * 3.5;
      // Line from tackle box rod tip arcing out to bobber in front of the pier
      this.playerCastLine
        .moveTo(847, 540)
        .quadraticCurveTo(995, 560, bobX, bobY - 4)
        .stroke({ color: 0xfaf2dc, width: 1.8, alpha: 0.9 });
      // Animated splash rings around player bobber
      const splashP = (this.animClock * 1.35) % 1;
      const sr = 10 + splashP * 38;
      this.playerCastLine
        .ellipse(bobX, bobY + 4, sr, sr * 0.28)
        .stroke({ color: 0xfff8d6, width: 2.2, alpha: (1 - splashP) * 0.8 });
      // Classic red-and-cream bobber
      this.playerCastLine.circle(bobX, bobY, 7.5).fill(0xf7ecd2);
      this.playerCastLine
        .moveTo(bobX - 7.5, bobY)
        .arc(bobX, bobY, 7.5, Math.PI, Math.PI * 2)
        .closePath()
        .fill(0xc94a32);
    }

    // Manual vertical fishing minigame 60fps Ticker update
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
        eventBus.emit("sfx", "fish_miss");
        eventBus.emit("notify", { text: "The fish got away...", tone: "red" });
        return;
      }

      this.drawFishingGauge();
    }
  }
}
