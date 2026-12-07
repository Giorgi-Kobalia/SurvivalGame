import { Container, Graphics, Text } from "pixi.js";
import { GAME_CONSTANTS, THEME } from "../constants";
import { eventBus } from "../core";
import { clamp, easeInOutQuad } from "../functions";
import { drawPanel } from "./components";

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
        fontSize: 21,
        fontWeight: "bold",
        fill: THEME.goldHex,
      },
    });
    this.label.resolution = 2;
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
        ? 0x4cc46e
        : tone === "red"
          ? 0xe05252
          : THEME.goldBorder;
    const textColor =
      tone === "green" ? "#b7f7c4" : tone === "red" ? "#ffb8b8" : THEME.goldHex;

    this.label.text = text;
    this.label.style.fill = textColor;

    const padX = 32;
    const w = Math.max(260, this.label.width + padX * 2);
    const h = 48;

    drawPanel(this.bg, w, h, 24, 0x241306, border, 2, 0.96);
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
        stroke: { color: "#120903", width: 5 },
      },
    });
    t.resolution = 2;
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
    this.titleText.resolution = 2;

    this.subText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fill: "#d4b07a",
      },
    });
    this.subText.resolution = 2;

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

    drawPanel(this.bg, w, h, 8, 0x1d0f05, THEME.goldBorder, 1.5, 0.96);

    const tx = clamp(x + 18, 12, GAME_CONSTANTS.width - w - 12);
    const ty = clamp(y - h - 14, 12, GAME_CONSTANTS.height - h - 12);
    this.container.position.set(tx, ty);
    this.container.visible = true;
  }

  public hide(): void {
    this.container.visible = false;
  }
}

// ==================== CURTAIN TRANSITION ====================

export class CurtainTransition {
  public readonly container = new Container();
  private leftPanel = new Graphics();
  private rightPanel = new Graphics();
  private cardContainer = new Container();
  private cardBg = new Graphics();
  private accentTop = new Graphics();
  private accentBottom = new Graphics();
  private progressBar = new Graphics();
  private cardWidth = 460;
  private centerText: Text;
  private blocker = new Graphics();

  private active = false;
  private elapsedMs = 0;

  // Unhurried 5-stage timing (~3.25s): close -> fadeIn -> hold (with progress) -> fadeOut -> open
  private readonly closeMs = 750;
  private readonly titleInMs = 320;
  private readonly holdMs = 1150;
  private readonly titleOutMs = 280;
  private readonly openMs = 750;

  private midpointFired = false;
  private onMidpoint: (() => void) | null = null;
  private onComplete: (() => void) | null = null;

  constructor() {
    const halfW = GAME_CONSTANTS.width / 2 + 12;
    const h = GAME_CONSTANTS.height;

    this.blocker
      .rect(0, 0, GAME_CONSTANTS.width, h)
      .fill({ color: 0x000000, alpha: 0.001 });
    this.blocker.eventMode = "static";

    // Solid pure black curtains with no side borders
    this.leftPanel.rect(0, 0, halfW, h).fill(0x000000);
    this.rightPanel.rect(0, 0, halfW, h).fill(0x000000);

    // Centered ornamental banner (only appears once curtains are fully shut!)
    this.centerText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 36,
        fontWeight: "bold",
        fill: THEME.goldHex,
        letterSpacing: 3,
      },
    });
    this.centerText.resolution = 2;
    this.centerText.anchor.set(0.5);

    this.cardContainer.position.set(GAME_CONSTANTS.width / 2, h / 2);
    this.cardContainer.addChild(
      this.cardBg,
      this.accentTop,
      this.accentBottom,
      this.progressBar,
      this.centerText
    );
    this.cardContainer.alpha = 0;

    this.container.addChild(
      this.blocker,
      this.leftPanel,
      this.rightPanel,
      this.cardContainer
    );
    this.container.visible = false;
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
    const cardW = Math.max(480, this.centerText.width + 120);
    const cardH = 128;
    this.cardWidth = cardW;

    this.centerText.position.set(0, -10);

    drawPanel(this.cardBg, cardW, cardH, 16, 0x221206, THEME.goldBorder, 2.5, 0.98);
    this.cardBg.position.set(-cardW / 2, -cardH / 2);

    this.accentTop.clear();
    this.accentTop
      .moveTo(-cardW * 0.34, -cardH / 2 + 16)
      .lineTo(cardW * 0.34, -cardH / 2 + 16)
      .stroke({ color: THEME.goldBorder, width: 1.5, alpha: 0.7 });

    this.accentBottom.clear();
    this.accentBottom
      .moveTo(-cardW * 0.34, cardH / 2 - 14)
      .lineTo(cardW * 0.34, cardH / 2 - 14)
      .stroke({ color: THEME.goldBorder, width: 1.5, alpha: 0.45 });

    this.drawProgress(0);

    this.cardContainer.alpha = 0;
    this.cardContainer.scale.set(0.92);
    this.container.visible = true;
    this.applyPositions(0);
  }

  private drawProgress(progress: number): void {
    const barW = this.cardWidth * 0.64;
    const barH = 8;
    const x = -barW / 2;
    const y = 24;
    this.progressBar.clear();
    this.progressBar
      .roundRect(x, y, barW, barH, 4)
      .fill({ color: 0x100803, alpha: 0.9 })
      .stroke({ color: 0x7d5824, width: 1 });
    if (progress > 0.01) {
      this.progressBar
        .roundRect(x + 1, y + 1, (barW - 2) * clamp(progress, 0, 1), barH - 2, 3)
        .fill(THEME.gold);
    }
  }

  private applyPositions(closedProgress: number): void {
    const halfW = GAME_CONSTANTS.width / 2 + 12;
    this.leftPanel.x = -halfW + halfW * closedProgress;
    this.rightPanel.x = GAME_CONSTANTS.width - halfW * closedProgress;
  }

  public update(deltaMs: number): void {
    if (!this.active) return;

    this.elapsedMs += deltaMs;

    const t1 = this.closeMs;
    const t2 = t1 + this.titleInMs;
    const t3 = t2 + this.holdMs;
    const t4 = t3 + this.titleOutMs;
    const t5 = t4 + this.openMs;

    if (this.elapsedMs < t1) {
      // 1. Curtains closing — banner stays completely hidden
      const p = easeInOutQuad(clamp(this.elapsedMs / this.closeMs, 0, 1));
      this.applyPositions(p);
      this.cardContainer.alpha = 0;
    } else if (this.elapsedMs < t2) {
      // 2. Curtains fully closed — swap scene & fade banner in
      this.applyPositions(1);
      if (!this.midpointFired) {
        this.midpointFired = true;
        this.onMidpoint?.();
      }
      const p = easeInOutQuad(clamp((this.elapsedMs - t1) / this.titleInMs, 0, 1));
      this.cardContainer.alpha = p;
      this.cardContainer.scale.set(0.92 + 0.08 * p);
      this.drawProgress(0);
    } else if (this.elapsedMs < t3) {
      // 3. Hold banner while travel progress bar fills smoothly
      this.applyPositions(1);
      this.cardContainer.alpha = 1;
      this.cardContainer.scale.set(1);
      const holdP = clamp((this.elapsedMs - t2) / this.holdMs, 0, 1);
      this.drawProgress(easeInOutQuad(holdP));
    } else if (this.elapsedMs < t4) {
      // 4. Fade banner completely out BEFORE curtains open
      this.applyPositions(1);
      this.drawProgress(1);
      const p = easeInOutQuad(clamp((this.elapsedMs - t3) / this.titleOutMs, 0, 1));
      this.cardContainer.alpha = 1 - p;
      this.cardContainer.scale.set(1 + 0.03 * p);
    } else if (this.elapsedMs < t5) {
      // 5. Curtains opening cleanly
      this.cardContainer.alpha = 0;
      const p = 1 - easeInOutQuad(clamp((this.elapsedMs - t4) / this.openMs, 0, 1));
      this.applyPositions(p);
    } else {
      this.active = false;
      this.cardContainer.alpha = 0;
      this.container.visible = false;
      this.onComplete?.();
    }
  }
}
