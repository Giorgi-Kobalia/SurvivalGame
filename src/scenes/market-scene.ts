import { AnimatedSprite, Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { GAME_CONSTANTS, ITEMS, THEME } from "../constants";
import { eventBus } from "../core";
import { createAnimatedSprite, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { drawPanel } from "../ui";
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

export class MarketScene extends BaseScene {
  // Sky layer
  private skyNear: Sprite;
  private skyFar: Sprite;
  private birds: AnimatedSprite;
  private birdsBaseY = 122;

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

    // 4. Warm flickering lantern glow & floating sunset dust motes around stall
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

    // 5. Stall hover highlight + clickable stall area (no separate "Open Market" button!)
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
        eventBus.emit("sfx", "click");
        eventBus.emit("modal:open", { type: "market" });
      },
      tooltip: () => ({
        text: "🛒 Village Market Stall",
        subtext: "Click the stall to sell goods & buy supplies",
      }),
      hoverScale: 1,
    });
    stallHit.on("pointerover", () => {
      this.stallHovered = true;
    });
    stallHit.on("pointerout", () => {
      this.stallHovered = false;
    });
    this.container.addChild(stallHit);

    // 6. Floating Daily Hot Deal banner above the awning (also clickable)
    const bannerBg = new Graphics();
    drawPanel(bannerBg, 360, 44, 12, 0x452205, 0xff9d42, 2, 0.94);
    this.hotDealText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fontWeight: "bold",
        fill: "#ffd28a",
      },
    });
    this.hotDealText.resolution = 2;
    this.hotDealText.anchor.set(0.5);
    this.hotDealText.position.set(180, 22);

    this.hotDealBanner.addChild(bannerBg, this.hotDealText);
    this.hotDealBanner.position.set(1030, 286);
    makeInteractive({
      target: this.hotDealBanner,
      onClick: () => {
        eventBus.emit("sfx", "click");
        eventBus.emit("modal:open", { type: "market" });
      },
      hoverScale: 1.03,
    });
    this.container.addChild(this.hotDealBanner);

    // 7. Travel signpost on the left
    const pointer = this.addPointer(70, 490);
    this.swayItems.push({
      target: pointer,
      phase: 0.4,
      speed: 1.35,
      amplitude: 0.012,
      baseRotation: 0,
    });

    // 8. Foreground parallax swaying dark-teal bushes at bottom corners
    const fgBushes = new Container();
    this.addForegroundBush(fgBushes, 75, 935, 165, 118, 0.2);
    this.addForegroundBush(fgBushes, 305, 945, 125, 82, 1.5);
    this.addForegroundBush(fgBushes, 1755, 935, 175, 124, 2.4);
    this.addForegroundBush(fgBushes, 1555, 945, 118, 76, 3.6);
    this.container.addChild(fgBushes);

    this.subscribe(eventBus.on("state:changed", () => this.syncHotDeal()));
    this.syncHotDeal();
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
      // Stem
      g.moveTo(0, 0).lineTo(0, -14).stroke({ color: 0x3b5324, width: 2.2 });
      // 3-petal peach flower matching home.jpg & farm.jpg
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
    // Flat dark-teal rounded bush silhouette matching farm.jpg
    g.ellipse(0, -ry * 0.45, rx, ry).fill(0x13302a);
    // Subtle lighter-green leaf veins matching farm.jpg bushes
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
    this.hotDealText.text = `🔥 Hot Deal: ${hot.emoji} ${hot.name} (${boosted}g, +25%)`;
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
