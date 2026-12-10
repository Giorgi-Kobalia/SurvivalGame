import { AnimatedSprite, Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { MarketVendorVisual, VillagerVisual } from "../art";
import { GAME_CONSTANTS, ITEMS, THEME } from "../constants";
import { eventBus } from "../core";
import { createAnimatedSprite, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { drawPanel, TEXT_RESOLUTION } from "../ui";
import { BaseScene } from "./base-scene";

interface SwayItem {
  target: Container;
  phase: number;
  speed: number;
  amplitude: number;
  baseRotation: number;
}

interface DustMote {
  g: Graphics;
  baseX: number;
  y: number;
  vy: number;
  phase: number;
  alphaMax: number;
}

interface RoadWaypoint {
  x: number;
  y: number;
  scale: number;
  pauseSec?: number;
}

interface StrollingVillager {
  visual: VillagerVisual;
  waypoints: RoadWaypoint[];
  segIndex: number;
  segProgress: number;
  pauseRemaining: number;
  speedPx: number;
  direction: 1 | -1;
}

export class MarketScene extends BaseScene {
  // Sky layer
  private skyNear: Sprite;
  private skyFar: Sprite;
  private birds: AnimatedSprite;
  private birdsBaseY = 122;

  // Merchant behind stall & townsfolk
  private vendor: MarketVendorVisual;
  private browsingWoman: VillagerVisual;
  private villagersLayer = new Container();
  private strollers: StrollingVillager[] = [];

  // Midground lantern & hover glow
  private lanternGlow = new Graphics();
  private stallHoverGlow = new Graphics();
  private stallHovered = false;
  private stallGlowAlpha = 0;

  // Floating particles & swaying foliage
  private swayItems: SwayItem[] = [];
  private dustMotes: DustMote[] = [];

  // Daily Hot Deal banner
  private hotDealBanner = new Container();
  private hotDealText: Text;
  private clock = 0;

  constructor() {
    super();

    // 1. Base background layer
    this.addBackground("bg_market");

    // 2. Sky parallax layer (two clouds + flying birds from Home)
    this.skyFar = new Sprite(Assets.get("farm_sky"));
    this.skyFar.scale.set(0.55);
    this.skyFar.alpha = 0.72;
    this.skyFar.position.set(1180, 148);
    this.container.addChild(this.skyFar);

    this.skyNear = new Sprite(Assets.get("home_sky"));
    this.skyNear.alpha = 0.9;
    this.skyNear.position.set(240, 88);
    this.container.addChild(this.skyNear);

    this.birds = createAnimatedSprite("home_birds_sheet", 0.14);
    this.birds.position.set(-140, this.birdsBaseY);
    this.container.addChild(this.birds);

    // 3. Meadow swaying grass tufts & tiny peach wildflowers
    const foliageLayer = new Container();
    this.addSwayingMeadowDetails(foliageLayer);
    this.container.addChild(foliageLayer);

    // 4. Jovial Village Merchant standing right behind the market counter!
    this.vendor = new MarketVendorVisual();
    this.vendor.container.position.set(1235, 624);
    this.vendor.container.scale.set(1.16);
    this.container.addChild(this.vendor.container);

    // 5. Warm flickering lantern glow & floating sunset dust motes around stall
    this.lanternGlow.position.set(1008, 544);
    this.container.addChild(this.lanternGlow);

    const motesLayer = new Container();
    for (let i = 0; i < 14; i++) {
      const g = new Graphics();
      const r = 2 + Math.random() * 2.4;
      g.circle(0, 0, r).fill(0xffe699);
      const baseX = 940 + Math.random() * 520;
      const y = 360 + Math.random() * 380;
      g.position.set(baseX, y);
      motesLayer.addChild(g);
      this.dustMotes.push({
        g,
        baseX,
        y,
        vy: 8 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        alphaMax: 0.35 + Math.random() * 0.4,
      });
    }
    this.container.addChild(motesLayer);

    // 6. Stall hover highlight + clickable stall area
    this.stallHoverGlow
      .roundRect(948, 358, 518, 412, 18)
      .fill({ color: 0xffdf80, alpha: 0.14 })
      .stroke({ color: THEME.goldBright, width: 3, alpha: 0.75 });
    this.stallHoverGlow.alpha = 0;
    this.stallHoverGlow.eventMode = "none";
    this.container.addChild(this.stallHoverGlow);

    const stallHit = new Graphics()
      .roundRect(948, 358, 518, 412, 18)
      .fill({ color: 0xffffff, alpha: 0.001 });
    makeInteractive({
      target: stallHit,
      onClick: () => {
        eventBus.emit("sfx", "vendor_greet");
        eventBus.emit("modal:open", { type: "market" });
      },
      tooltip: () => ({
        text: "Village Market Stall",
        subtext: "Click the stall to sell goods & buy supplies",
      }),
      hoverScale: 1,
    });
    stallHit.on("pointerover", () => {
      this.stallHovered = true;
      this.vendor.setExcited(true);
    });
    stallHit.on("pointerout", () => {
      this.stallHovered = false;
      this.vendor.setExcited(false);
    });
    this.container.addChild(stallHit);

    // 7. Lively townsfolk browsing & strolling along the curved village market path
    this.villagersLayer.sortableChildren = true;
    this.browsingWoman = new VillagerVisual("woman_basket");
    this.browsingWoman.container.position.set(888, 768);
    this.browsingWoman.container.scale.set(1.06);
    this.browsingWoman.container.zIndex = 768;
    this.browsingWoman.setFacing(1);
    this.browsingWoman.setWalking(0);
    makeInteractive({
      target: this.browsingWoman.container,
      onClick: () => {
        eventBus.emit("sfx", "villager_chat");
      },
      tooltip: () => ({
        text: "Townswoman",
        subtext: "Browsing fresh produce at the stall",
      }),
      hoverScale: 1.03,
    });
    this.villagersLayer.addChild(this.browsingWoman.container);

    // Winding dirt road path matching market.jpg's exact curve!
    const roadPath: RoadWaypoint[] = [
      { x: 960, y: 632, scale: 0.82 },
      { x: 765, y: 668, scale: 0.9 },
      { x: 725, y: 745, scale: 0.99 },
      { x: 845, y: 825, scale: 1.09 },
      { x: 1095, y: 862, scale: 1.14, pauseSec: 3.4 },
      { x: 1415, y: 858, scale: 1.13, pauseSec: 2.6 },
      { x: 1690, y: 816, scale: 1.07 },
      { x: 1875, y: 770, scale: 1.02 },
    ];

    const townsman = new VillagerVisual("townsman_parcel");
    makeInteractive({
      target: townsman.container,
      onClick: () => eventBus.emit("sfx", "villager_chat"),
      hoverScale: 1.03,
    });
    this.villagersLayer.addChild(townsman.container);
    this.strollers.push({
      visual: townsman,
      waypoints: roadPath,
      segIndex: 2,
      segProgress: 0.35,
      pauseRemaining: 0,
      speedPx: 64,
      direction: 1,
    });

    const maiden = new VillagerVisual("maiden_cloak");
    makeInteractive({
      target: maiden.container,
      onClick: () => eventBus.emit("sfx", "villager_chat"),
      hoverScale: 1.03,
    });
    this.villagersLayer.addChild(maiden.container);
    this.strollers.push({
      visual: maiden,
      waypoints: roadPath,
      segIndex: 5,
      segProgress: 0.65,
      pauseRemaining: 0,
      speedPx: 54,
      direction: -1,
    });

    this.container.addChild(this.villagersLayer);

    // 8. Floating Daily Hot Deal banner above the awning (also clickable)
    const bannerBg = new Graphics();
    drawPanel(bannerBg, 360, 44, 12, 0x522e14, 0xd49642, 2, 0.96);
    this.hotDealText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fontWeight: "bold",
        fill: "#ffe4a8",
      },
    });
    this.hotDealText.resolution = TEXT_RESOLUTION;
    this.hotDealText.anchor.set(0.5);
    this.hotDealText.position.set(180, 22);

    this.hotDealBanner.addChild(bannerBg, this.hotDealText);
    this.hotDealBanner.position.set(1030, 286);
    makeInteractive({
      target: this.hotDealBanner,
      onClick: () => {
        eventBus.emit("sfx", "vendor_greet");
        eventBus.emit("modal:open", { type: "market" });
      },
      hoverScale: 1.03,
    });
    this.container.addChild(this.hotDealBanner);

    // 9. Travel signpost on the left
    const pointer = this.addPointer(70, 490);
    this.swayItems.push({
      target: pointer,
      phase: 0.4,
      speed: 1.35,
      amplitude: 0.012,
      baseRotation: 0,
    });

    // 10. Foreground parallax swaying dark-teal bushes at bottom corners
    const fgBushes = new Container();
    this.addForegroundBush(fgBushes, 75, 935, 165, 118, 0.2);
    this.addForegroundBush(fgBushes, 305, 945, 125, 82, 1.5);
    this.addForegroundBush(fgBushes, 1755, 935, 175, 124, 2.4);
    this.addForegroundBush(fgBushes, 1555, 945, 118, 76, 3.6);
    this.container.addChild(fgBushes);

    this.subscribe(eventBus.on("state:changed", () => this.syncHotDeal()));
    this.syncHotDeal();
    this.updateStrollers(0);
  }

  private addSwayingMeadowDetails(layer: Container): void {
    const grassSpots = [
      { x: 345, y: 660 },
      { x: 525, y: 710 },
      { x: 640, y: 635 },
      { x: 855, y: 675 },
      { x: 1580, y: 690 },
      { x: 1690, y: 635 },
      { x: 430, y: 805 },
      { x: 1495, y: 790 },
    ];

    grassSpots.forEach((pos, idx) => {
      const c = new Container();
      c.position.set(pos.x, pos.y);
      const g = new Graphics();
      g.moveTo(-7, 0).lineTo(-10, -16).stroke({ color: 0x3b5324, width: 2.5 });
      g.moveTo(0, 0).lineTo(1, -20).stroke({ color: 0x3b5324, width: 2.5 });
      g.moveTo(7, 0).lineTo(11, -15).stroke({ color: 0x3b5324, width: 2.5 });
      c.addChild(g);
      layer.addChild(c);
      this.swayItems.push({
        target: c,
        phase: idx * 0.9,
        speed: 2.1 + (idx % 3) * 0.3,
        amplitude: 0.08,
        baseRotation: 0,
      });
    });

    const flowerSpots = [
      { x: 245, y: 685 },
      { x: 775, y: 830 },
      { x: 808, y: 820 },
      { x: 1645, y: 675 },
      { x: 560, y: 785 },
    ];

    flowerSpots.forEach((pos, idx) => {
      const c = new Container();
      c.position.set(pos.x, pos.y);
      const g = new Graphics();
      g.moveTo(0, 0).lineTo(0, -14).stroke({ color: 0x3b5324, width: 2.2 });
      g.circle(-5, -18, 4.5).fill(0xf49f71);
      g.circle(5, -18, 4.5).fill(0xf49f71);
      g.circle(0, -21, 4.8).fill(0xf9b487);
      c.addChild(g);
      layer.addChild(c);
      this.swayItems.push({
        target: c,
        phase: idx * 1.3 + 0.5,
        speed: 2.4 + (idx % 2) * 0.4,
        amplitude: 0.1,
        baseRotation: 0,
      });
    });
  }

  private addForegroundBush(
    layer: Container,
    x: number,
    y: number,
    rx: number,
    ry: number,
    phase: number
  ): void {
    const bush = new Container();
    bush.position.set(x, y);

    const g = new Graphics();
    g.ellipse(0, -ry * 0.45, rx, ry).fill(0x13302a);
    for (let i = -3; i <= 3; i++) {
      const angle = (i / 3.8) * 1.1;
      const tx = Math.sin(angle) * rx * 0.72;
      const ty = -ry * 0.35 - Math.cos(angle) * ry * 0.85;
      g.moveTo(i * 12, 0).lineTo(tx, ty).stroke({
        color: 0x265448,
        width: 2,
        alpha: 0.7,
      });
    }

    bush.addChild(g);
    layer.addChild(bush);
    this.swayItems.push({
      target: bush,
      phase,
      speed: 1.45,
      amplitude: 0.028,
      baseRotation: 0,
    });
  }

  private syncHotDeal(): void {
    const hot = ITEMS[gameStore.stats.dailyHotItem];
    const boosted = gameStore.getItemSellPrice(hot.id);
    this.hotDealText.text = `Hot Deal: ${hot.name} (${boosted}g, +25%)`;
  }

  private updateStrollers(dt: number): void {
    for (const s of this.strollers) {
      const pts = s.waypoints;
      const fromIdx = s.direction === 1 ? s.segIndex : s.segIndex + 1;
      const toIdx = s.direction === 1 ? s.segIndex + 1 : s.segIndex;
      const p0 = pts[fromIdx];
      const p1 = pts[toIdx];

      if (s.pauseRemaining > 0) {
        s.pauseRemaining -= dt;
        s.visual.setWalking(0);
        // Face toward the market stall while paused to browse!
        s.visual.setFacing(s.visual.container.x < 1220 ? 1 : -1);
      } else {
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        s.segProgress += (s.speedPx * dt) / dist;

        if (s.segProgress >= 1) {
          s.segProgress = 0;
          if (p1.pauseSec && Math.random() < 0.7) {
            s.pauseRemaining = p1.pauseSec;
          }
          if (s.direction === 1) {
            if (s.segIndex < pts.length - 2) {
              s.segIndex++;
            } else {
              // Turn around smoothly off-screen on the right
              s.direction = -1;
            }
          } else {
            if (s.segIndex > 0) {
              s.segIndex--;
            } else {
              // Turn around at the back bend behind the stall
              s.direction = 1;
            }
          }
        }

        const curFrom = s.direction === 1 ? pts[s.segIndex] : pts[s.segIndex + 1];
        const curTo = s.direction === 1 ? pts[s.segIndex + 1] : pts[s.segIndex];
        const t = s.segProgress;
        const x = curFrom.x + (curTo.x - curFrom.x) * t;
        const y = curFrom.y + (curTo.y - curFrom.y) * t;
        const sc = curFrom.scale + (curTo.scale - curFrom.scale) * t;

        s.visual.container.position.set(x, y);
        s.visual.container.scale.set(sc);
        s.visual.container.zIndex = Math.round(y);
        s.visual.setFacing(curTo.x >= curFrom.x ? 1 : -1);
        s.visual.setWalking(1);
      }
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    // Parallax drifting clouds
    this.skyNear.x += 15 * dt;
    if (this.skyNear.x > GAME_CONSTANTS.width + 60) {
      this.skyNear.x = -this.skyNear.width - 40;
    }

    this.skyFar.x -= 19 * dt;
    if (this.skyFar.x + this.skyFar.width < -60) {
      this.skyFar.x = GAME_CONSTANTS.width + 60;
    }

    // Flying birds with gentle wave flight path
    this.birds.x += 48 * dt;
    this.birds.y = this.birdsBaseY + Math.sin(this.clock * 1.6) * 10;
    if (this.birds.x > GAME_CONSTANTS.width + 60) {
      this.birds.x = -this.birds.width - 60;
      this.birdsBaseY = 90 + Math.random() * 90;
    }

    // Animate vendor behind stall & browsing/strolling villagers
    this.vendor.update(deltaMs);
    this.browsingWoman.update(deltaMs);
    this.updateStrollers(dt);
    for (const s of this.strollers) {
      s.visual.update(deltaMs);
    }

    // Swaying bushes, wildflowers, grass tufts & signpost
    for (const item of this.swayItems) {
      item.target.rotation =
        item.baseRotation +
        Math.sin(this.clock * item.speed + item.phase) * item.amplitude;
    }

    // Warm flickering lantern halo
    const flicker =
      0.85 +
      0.1 * Math.sin(this.clock * 7.5) +
      0.05 * Math.sin(this.clock * 17.3);
    this.lanternGlow.clear();
    this.lanternGlow
      .circle(0, 0, 56 * flicker)
      .fill({ color: 0xffc857, alpha: 0.14 * flicker });
    this.lanternGlow
      .circle(0, 0, 28 * flicker)
      .fill({ color: 0xffe082, alpha: 0.28 * flicker });

    // Drifting golden sunset dust motes
    for (const m of this.dustMotes) {
      m.y -= m.vy * dt;
      if (m.y < 330) {
        m.y = 755;
        m.baseX = 940 + Math.random() * 520;
      }
      m.g.x = m.baseX + Math.sin(this.clock * 1.4 + m.phase) * 14;
      m.g.y = m.y;
      m.g.alpha =
        m.alphaMax * (0.45 + 0.55 * Math.sin(this.clock * 2.2 + m.phase));
    }

    // Smooth hover glow fade on market stall
    const targetGlow = this.stallHovered ? 1 : 0;
    this.stallGlowAlpha += (targetGlow - this.stallGlowAlpha) * Math.min(1, dt * 10);
    this.stallHoverGlow.alpha = this.stallGlowAlpha;

    // Gentle Hot Deal banner float
    this.hotDealBanner.y = 286 + Math.sin(this.clock * 2.6) * 4;
  }
}
