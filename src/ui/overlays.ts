import { Container, Graphics, Text } from "pixi.js";
import { GAME_CONSTANTS, THEME } from "../constants";
import { eventBus } from "../core";
import { clamp, easeInOutQuad } from "../functions";
import { drawPanel, TEXT_RESOLUTION } from "./components";

// ==================== NOTIFICATION TOAST ====================

export class NotificationBanner {
  public readonly container = new Container();
  private bg = new Graphics();
  private label: Text;
  private remainingMs = 0;
  private visibleTarget = 0;

  constructor() {
    this.label = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 20,
        fontWeight: "bold",
        fill: THEME.goldHex,
      },
    });
    this.label.resolution = TEXT_RESOLUTION;
    this.label.anchor.set(0.5);

    this.container.addChild(this.bg, this.label);
    this.container.position.set(GAME_CONSTANTS.width / 2, 108);
    this.container.alpha = 0;
    this.container.visible = false;
    this.container.eventMode = "none";

    eventBus.on("notify", ({ text, tone = "gold" }) => this.show(text, tone));
  }

  public show(text: string, tone: "gold" | "green" | "red" = "gold"): void {
    const border =
      tone === "green"
        ? 0x7cb35d
        : tone === "red"
          ? 0xd16654
          : THEME.goldBorder;
    const textColor =
      tone === "green" ? "#d6f7cb" : tone === "red" ? "#ffd2c7" : THEME.goldHex;

    this.label.text = text;
    this.label.style.fill = textColor;

    const padX = 30;
    const w = Math.max(260, this.label.width + padX * 2);
    const h = 46;

    drawPanel(this.bg, w, h, 16, 0x2b180b, border, 2, 0.96);
    this.bg.position.set(-w / 2, -h / 2);

    this.remainingMs = 2600;
    this.visibleTarget = 1;
    this.container.visible = true;
  }

  public update(deltaMs: number): void {
    if (this.remainingMs > 0) {
      this.remainingMs -= deltaMs;
      if (this.remainingMs <= 0) {
        this.visibleTarget = 0;
      }
    }

    const speed = deltaMs * 0.008;
    if (this.container.alpha < this.visibleTarget) {
      this.container.alpha = Math.min(1, this.container.alpha + speed);
    } else if (this.container.alpha > this.visibleTarget) {
      this.container.alpha = Math.max(0, this.container.alpha - speed);
      if (this.container.alpha <= 0.01) {
        this.container.visible = false;
      }
    }

    this.container.y = 104 + (1 - this.container.alpha) * -12;
  }
}

// ==================== FLOATING TEXT ====================

interface FloatingItem {
  text: Text;
  ageMs: number;
  durationMs: number;
  startY: number;
}

export class FloatingTextLayer {
  public readonly container = new Container();
  private items: FloatingItem[] = [];

  constructor() {
    this.container.eventMode = "none";
    eventBus.on("floatingText", ({ text, x, y, color = "#ffe28a" }) => {
      this.spawn(text, x, y, color);
    });
  }

  public spawn(text: string, x: number, y: number, color = "#ffe28a"): void {
    const t = new Text({
      text,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 26,
        fontWeight: "bold",
        fill: color,
        stroke: { color: "#211106", width: 5 },
      },
    });
    t.resolution = TEXT_RESOLUTION;
    t.anchor.set(0.5);
    t.position.set(x, y);
    this.container.addChild(t);
    this.items.push({ text: t, ageMs: 0, durationMs: 1350, startY: y });
  }

  public update(deltaMs: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.ageMs += deltaMs;
      const p = clamp(item.ageMs / item.durationMs, 0, 1);
      item.text.y = item.startY - p * 75;
      item.text.alpha = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
      if (p >= 1) {
        this.container.removeChild(item.text);
        item.text.destroy();
        this.items.splice(i, 1);
      }
    }
  }
}

// ==================== TOOLTIP LAYER ====================

export class TooltipLayer {
  public readonly container = new Container();
  private bg = new Graphics();
  private titleText: Text;
  private subText: Text;

  constructor() {
    this.titleText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fontWeight: "bold",
        fill: THEME.goldHex,
      },
    });
    this.titleText.resolution = TEXT_RESOLUTION;

    this.subText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fill: "#e2c391",
      },
    });
    this.subText.resolution = TEXT_RESOLUTION;

    this.container.addChild(this.bg, this.titleText, this.subText);
    this.container.visible = false;
    this.container.eventMode = "none";

    eventBus.on("tooltip:show", ({ text, subtext, x, y }) =>
      this.show(text, subtext, x, y)
    );
    eventBus.on("tooltip:hide", () => this.hide());
  }

  public show(text: string, subtext: string | undefined, x: number, y: number): void {
    this.titleText.text = text;
    this.titleText.position.set(12, 8);

    const hasSub = Boolean(subtext);
    this.subText.visible = hasSub;
    this.subText.text = subtext ?? "";
    this.subText.position.set(12, 30);

    const w = Math.max(this.titleText.width, hasSub ? this.subText.width : 0) + 24;
    const h = hasSub ? 54 : 36;

    drawPanel(this.bg, w, h, 9, 0x241409, THEME.goldBorder, 1.5, 0.96);

    const tx = clamp(x + 18, 12, GAME_CONSTANTS.width - w - 12);
    const ty = clamp(y - h - 14, 12, GAME_CONSTANTS.height - h - 12);
    this.container.position.set(tx, ty);
    this.container.visible = true;
  }

  public hide(): void {
    this.container.visible = false;
  }
}

// ==================== BROWN FOOTPRINTS TRAVEL TRANSITION ====================

interface FootprintNode {
  container: Container;
  dustRing: Graphics;
  baseX: number;
  baseY: number;
  appearAt: number; // 0..1 progress threshold
  stamped: boolean;
}

/**
 * Warm rustic brown travel transition where invisible traveler boot footprints
 * stamp one-by-one along a gentle winding path across the screen like a storybook map!
 */
export class CurtainTransition {
  public readonly container = new Container();
  private blocker = new Graphics();
  private backdrop = new Container();
  private contentLayer = new Container();
  private footprintsLayer = new Container();
  private footprints: FootprintNode[] = [];
  private centerText: Text;
  private subtitleText: Text;

  private active = false;
  private isSleepMode = false;
  private elapsedMs = 0;

  // Snappy, warm 3-stage timing (~2.35s): fade in brown -> footprints walk -> fade out
  private readonly fadeInMs = 380;
  private readonly walkMs = 1520;
  private readonly fadeOutMs = 420;

  private midpointFired = false;
  private onMidpoint: (() => void) | null = null;
  private onComplete: (() => void) | null = null;

  constructor() {
    const w = GAME_CONSTANTS.width;
    const h = GAME_CONSTANTS.height;

    this.blocker
      .rect(0, 0, w, h)
      .fill({ color: 0x000000, alpha: 0.001 });
    this.blocker.eventMode = "static";

    // Warm storybook brown leather/parchment backdrop (no harsh pure black!)
    const bg = new Graphics();
    bg.rect(0, 0, w, h).fill(0x3a2313);
    // Soft warm inner chestnut glow
    bg.ellipse(w / 2, h / 2, w * 0.48, h * 0.44).fill({ color: 0x4d301b, alpha: 0.65 });
    bg.ellipse(w / 2, h / 2, w * 0.3, h * 0.28).fill({ color: 0x5c3a21, alpha: 0.35 });
    // Subtle aged parchment-map wood-grain fibers
    for (let i = 0; i < 6; i++) {
      const gy = 110 + i * 140;
      bg.moveTo(60, gy)
        .quadraticCurveTo(w * 0.32, gy + (i % 2 === 0 ? 18 : -18), w * 0.62, gy)
        .quadraticCurveTo(w * 0.82, gy + (i % 2 === 0 ? -14 : 14), w - 60, gy)
        .stroke({ color: 0x29170b, width: 1.6, alpha: 0.24 });
    }
    // Decorative stitched medieval map border & corner brass medallions
    bg.roundRect(28, 28, w - 56, h - 56, 18).stroke({
      color: 0xb88635,
      width: 2.2,
      alpha: 0.55,
    });
    bg.roundRect(38, 38, w - 76, h - 76, 14).stroke({
      color: 0xd4a86a,
      width: 1,
      alpha: 0.28,
    });
    const studs = [
      [52, 52],
      [w - 52, 52],
      [52, h - 52],
      [w - 52, h - 52],
    ];
    for (const [sx, sy] of studs) {
      bg.circle(sx, sy, 5).fill({ color: 0xb88635, alpha: 0.65 });
      bg.circle(sx - 1, sy - 1, 1.8).fill({ color: 0xffe9a8, alpha: 0.7 });
    }
    this.backdrop.addChild(bg);

    // Destination title
    this.centerText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 38,
        fontWeight: "bold",
        fill: "#f7dfa0",
        letterSpacing: 2.5,
      },
    });
    this.centerText.resolution = TEXT_RESOLUTION;
    this.centerText.anchor.set(0.5);
    this.centerText.position.set(w / 2, h / 2 - 108);

    // Subtle trail caption underneath footprints
    this.subtitleText = new Text({
      text: "Following the woodland trail...",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 16,
        fontStyle: "italic",
        fill: "#cfa876",
        letterSpacing: 1,
      },
    });
    this.subtitleText.resolution = TEXT_RESOLUTION;
    this.subtitleText.anchor.set(0.5);
    this.subtitleText.position.set(w / 2, h / 2 + 115);

    // Build 9 alternating left/right boot footprints along a soft curved path
    this.buildFootprintsPath(w / 2, h / 2 + 12);

    this.contentLayer.addChild(
      this.centerText,
      this.footprintsLayer,
      this.subtitleText
    );
    this.container.addChild(this.blocker, this.backdrop, this.contentLayer);
    this.container.visible = false;
  }

  private createBootPrintGraphic(isLeft: boolean): Graphics {
    const g = new Graphics();
    const mirror = isLeft ? -1 : 1;

    // Soft earthy depression shadow slightly offset
    g.ellipse(12, 2 + mirror * 1, 14, 9).fill({ color: 0x221208, alpha: 0.45 });
    g.ellipse(-12, 2 + mirror * 1, 8.5, 7).fill({ color: 0x221208, alpha: 0.45 });

    // Main front sole (pointing right, slightly curved like a real boot print!)
    g.ellipse(10, 0, 14, 9).fill(0xd9b382);
    // Toe taper highlight
    g.ellipse(16, mirror * -1.2, 8, 6.2).fill(0xe3c296);
    // Narrow arch bridge
    g.roundRect(-5, -4, 11, 8, 3).fill(0xd9b382);
    // Rounded boot heel
    g.ellipse(-13, 0, 8.5, 7).fill(0xd4ac78);
    // Subtle inner tread indentation
    g.ellipse(10, 0, 9, 4.8).fill({ color: 0xc29864, alpha: 0.55 });
    g.ellipse(-13, 0, 4.8, 3.8).fill({ color: 0xc29864, alpha: 0.55 });

    return g;
  }

  private buildFootprintsPath(centerX: number, centerY: number): void {
    this.footprintsLayer.removeChildren();
    this.footprints = [];

    const count = 9;
    const totalSpan = 740;
    const startX = centerX - totalSpan / 2;
    const stepX = totalSpan / (count - 1);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const isLeft = i % 2 === 0;
      const x = startX + i * stepX;
      // Gentle S-curve woodland path + left/right stride offset
      const curveY = Math.sin(t * Math.PI * 1.45 - 0.3) * 28;
      const strideOffset = isLeft ? -22 : 22;
      const y = centerY + curveY + strideOffset;

      // Tangent angle of the curve + natural outward foot turn
      const dCurve = Math.cos(t * Math.PI * 1.45 - 0.3) * 28 * (Math.PI * 1.45 / totalSpan);
      const angle = Math.atan(dCurve) + (isLeft ? -0.14 : 0.14);

      const node = new Container();
      node.position.set(x, y);
      node.rotation = angle;
      node.alpha = 0;

      const dustRing = new Graphics();
      const print = this.createBootPrintGraphic(isLeft);
      node.addChild(dustRing, print);
      this.footprintsLayer.addChild(node);

      this.footprints.push({
        container: node,
        dustRing,
        baseX: x,
        baseY: y,
        appearAt: i / (count + 0.6),
        stamped: false,
      });
    }
  }

  public isRunning(): boolean {
    return this.active;
  }

  public play(
    label: string,
    onMidpoint: () => void,
    onComplete?: () => void
  ): void {
    if (this.active) return;
    this.active = true;
    this.elapsedMs = 0;
    this.midpointFired = false;
    this.onMidpoint = onMidpoint;
    this.onComplete = onComplete ?? null;

    this.centerText.text = label;
    this.isSleepMode = label.toLowerCase().includes("resting");
    this.subtitleText.text = this.isSleepMode
      ? "Night falls softly over the valley..."
      : "Following the woodland trail...";

    for (const fp of this.footprints) {
      fp.container.alpha = 0;
      fp.container.scale.set(0.75);
      fp.dustRing.clear();
      fp.stamped = false;
    }

    this.backdrop.alpha = 0;
    this.contentLayer.alpha = 0;
    this.container.visible = true;
  }

  private updateFootprints(walkProgress: number): void {
    for (const fp of this.footprints) {
      const localAge = (walkProgress - fp.appearAt) / 0.14;
      if (localAge <= 0) {
        fp.container.alpha = 0;
        fp.dustRing.clear();
        continue;
      }

      if (!fp.stamped) {
        fp.stamped = true;
        if (!this.isSleepMode) {
          eventBus.emit("sfx", "footstep");
        }
      }

      // Crisp stamp-down pop when the invisible traveler steps!
      const popT = clamp(localAge, 0, 1);
      const scale = 1.22 - 0.22 * easeInOutQuad(popT);
      fp.container.scale.set(scale);

      // Slowly fade earlier footprints behind the walker like fading tracks
      const fadeBehind = clamp(1 - Math.max(0, walkProgress - fp.appearAt - 0.22) * 0.95, 0.34, 1);
      fp.container.alpha = easeInOutQuad(popT) * fadeBehind;

      // Subtle expanding earth-dust ring right on footstep impact
      fp.dustRing.clear();
      if (localAge < 1.8) {
        const ringP = clamp(localAge / 1.8, 0, 1);
        const rx = 18 + ringP * 20;
        const ry = 10 + ringP * 12;
        fp.dustRing
          .ellipse(0, 0, rx, ry)
          .stroke({ color: 0xe8c99b, width: 1.8, alpha: (1 - ringP) * 0.45 });
      }
    }
  }

  public update(deltaMs: number): void {
    if (!this.active) return;

    this.elapsedMs += deltaMs;

    const t1 = this.fadeInMs;
    const t2 = t1 + this.walkMs;
    const t3 = t2 + this.fadeOutMs;

    if (this.elapsedMs < t1) {
      // 1. Warm brown screen fades smoothly in
      const p = easeInOutQuad(clamp(this.elapsedMs / this.fadeInMs, 0, 1));
      this.backdrop.alpha = p;
      this.contentLayer.alpha = p;
      this.updateFootprints(0);
    } else if (this.elapsedMs < t2) {
      // 2. Fully opaque brown backdrop — swap scene & animate walking footprints!
      this.backdrop.alpha = 1;
      this.contentLayer.alpha = 1;
      if (!this.midpointFired) {
        this.midpointFired = true;
        this.onMidpoint?.();
      }
      const walkP = clamp((this.elapsedMs - t1) / this.walkMs, 0, 1);
      this.updateFootprints(walkP);
    } else if (this.elapsedMs < t3) {
      // 3. Fade smoothly out into the destination scene
      const p = 1 - easeInOutQuad(clamp((this.elapsedMs - t2) / this.fadeOutMs, 0, 1));
      this.backdrop.alpha = p;
      this.contentLayer.alpha = p;
    } else {
      this.active = false;
      this.backdrop.alpha = 0;
      this.contentLayer.alpha = 0;
      this.container.visible = false;
      this.onComplete?.();
    }
  }
}
