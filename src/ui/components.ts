import { Container, Graphics, Text } from "pixi.js";
import { THEME } from "../constants";
import { eventBus } from "../core";

export const TEXT_RESOLUTION = Math.max(
  typeof window !== "undefined" ? window.devicePixelRatio || 1 : 2,
  2
);

function adjustColor(hex: number, factor: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

export interface WoodPanelOptions {
  radius?: number;
  fillColor?: number;
  borderColor?: number;
  borderWidth?: number;
  fillAlpha?: number;
  planks?: boolean;
  grain?: boolean;
  rivets?: boolean;
  brackets?: boolean;
  shadow?: boolean;
}

/**
 * Draws a handcrafted medieval-village wooden plank panel with subtle plank
 * seams, organic wood-grain curves (matching pointer.png), carved bevels,
 * and antique brass rivets or forged corner brackets.
 */
export function drawWoodPanel(
  g: Graphics,
  width: number,
  height: number,
  options: WoodPanelOptions = {}
): Graphics {
  const {
    radius = 10,
    fillColor = 0x4b2c16,
    borderColor = 0xb88635,
    borderWidth = 2,
    fillAlpha = 0.98,
    planks = true,
    grain = true,
    rivets = true,
    brackets = false,
    shadow = true,
  } = options;

  const safeR = Math.min(radius, Math.max(3, Math.min(width, height) * 0.36));
  const darkWood = adjustColor(fillColor, 0.66);
  const lightWood = adjustColor(fillColor, 1.24);
  const grainDark = adjustColor(fillColor, 0.74);

  g.clear();

  // 1. Soft grounding shadow
  if (shadow) {
    g.roundRect(0, 3, width, height, safeR).fill({ color: 0x120802, alpha: 0.4 });
  }

  // 2. Main carved oak base
  g.roundRect(0, 0, width, height, safeR).fill({
    color: fillColor,
    alpha: fillAlpha,
  });

  // 3. Horizontal plank seams (like rustic village boards)
  if (planks && height >= 40) {
    const plankHeight = height > 220 ? 58 : height > 90 ? 44 : 32;
    const count = Math.floor(height / plankHeight);
    for (let i = 1; i < count; i++) {
      const py = Math.round((height / count) * i);
      g.moveTo(4, py).lineTo(width - 4, py).stroke({
        color: darkWood,
        width: 1.4,
        alpha: 0.55,
      });
      g.moveTo(4, py + 1.5).lineTo(width - 4, py + 1.5).stroke({
        color: lightWood,
        width: 1,
        alpha: 0.18,
      });
    }
  }

  // 4. Organic wood-grain arcs (echoing pointer.png wood texture!)
  if (grain && width >= 44 && height >= 26) {
    const lines = Math.min(7, Math.max(2, Math.floor(height / 36)));
    for (let i = 0; i < lines; i++) {
      const y = ((i + 0.5) / lines) * height;
      const amp = ((i % 2 === 0 ? 1 : -1) * Math.min(10, height * 0.14));
      const mx1 = width * (0.28 + ((i * 19) % 15) * 0.01);
      const mx2 = width * (0.68 + ((i * 13) % 12) * 0.01);
      g.moveTo(6, y)
        .quadraticCurveTo(mx1, y + amp, width * 0.52, y)
        .quadraticCurveTo(mx2, y - amp * 0.85, width - 6, y + amp * 0.25)
        .stroke({ color: grainDark, width: 1.5, alpha: 0.34 });
    }
    // Subtle lighter grain highlight sweep near top
    g.moveTo(10, Math.min(12, height * 0.28))
      .quadraticCurveTo(
        width * 0.5,
        Math.min(7, height * 0.16),
        width - 10,
        Math.min(13, height * 0.3)
      )
      .stroke({ color: lightWood, width: 1.4, alpha: 0.2 });
  }

  // 5. Subtle carved top bevel highlight & bottom lip shadow
  const innerPad = Math.max(2.5, borderWidth + 0.8);
  if (width > innerPad * 4 && height > innerPad * 4) {
    g.moveTo(safeR, innerPad)
      .lineTo(width - safeR, innerPad)
      .stroke({ color: 0xffe8ba, width: 1.4, alpha: 0.22 });
    g.moveTo(safeR, height - innerPad)
      .lineTo(width - safeR, height - innerPad)
      .stroke({ color: 0x170b04, width: 1.8, alpha: 0.36 });
  }

  // 6. Outer carved walnut + antique brass trim
  if (borderWidth > 0) {
    g.roundRect(0, 0, width, height, safeR).stroke({
      color: borderColor,
      width: borderWidth,
    });
  }

  // 7. Forged corner brackets (for chests & modals) or hammered brass rivets
  if (brackets && width >= 120 && height >= 80) {
    const bLen = Math.min(22, Math.min(width, height) * 0.12);
    const bThick = 5;
    const iron = 0x3b3530;
    const ironHi = 0x696058;
    const corners: Array<[number, number, number, number]> = [
      [2, 2, 1, 1],
      [width - 2, 2, -1, 1],
      [2, height - 2, 1, -1],
      [width - 2, height - 2, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      g.poly([
        cx,
        cy,
        cx + dx * bLen,
        cy,
        cx + dx * bLen,
        cy + dy * bThick,
        cx + dx * bThick,
        cy + dy * bThick,
        cx + dx * bThick,
        cy + dy * bLen,
        cx,
        cy + dy * bLen,
      ]).fill(iron);
      g.circle(cx + dx * 6.5, cy + dy * 6.5, 2.5).fill(0xd9a844);
      g.circle(cx + dx * 6.5 - 0.6, cy + dy * 6.5 - 0.6, 0.9).fill(0xfff4c4);
      g.moveTo(cx + dx * 2, cy + dy * 2)
        .lineTo(cx + dx * (bLen - 3), cy + dy * 2)
        .stroke({ color: ironHi, width: 1, alpha: 0.55 });
    }
  } else if (rivets && width >= 36 && height >= 28) {
    const inset = Math.min(9, Math.max(6, Math.min(width, height) * 0.18));
    const studs = [
      [inset, inset],
      [width - inset, inset],
      [inset, height - inset],
      [width - inset, height - inset],
    ];
    for (const [rx, ry] of studs) {
      g.circle(rx, ry + 0.7, 2.3).fill({ color: 0x1a0c04, alpha: 0.55 });
      g.circle(rx, ry, 2.1).fill(0xc99a3e);
      g.circle(rx - 0.6, ry - 0.6, 0.8).fill(0xfff1be);
    }
  }

  return g;
}

/**
 * Draws warm aged village parchment / vellum paper with soft border & subtle lines.
 */
export function drawParchmentPanel(
  g: Graphics,
  width: number,
  height: number,
  radius = 10,
  borderColor = 0xa87c42
): Graphics {
  const safeR = Math.min(radius, Math.max(3, Math.min(width, height) * 0.36));
  g.clear();
  // Warm aged parchment base
  g.roundRect(0, 0, width, height, safeR).fill(0xf3e4c3);
  // Subtle aged inner margin shadow
  g.roundRect(3, 3, width - 6, height - 6, Math.max(2, safeR - 2)).stroke({
    color: 0xd9be8a,
    width: 3,
    alpha: 0.55,
  });
  // Delicate stitched/ruled inner decorative line
  g.roundRect(6, 6, width - 12, height - 12, Math.max(2, safeR - 3)).stroke({
    color: 0xc29e65,
    width: 1,
    alpha: 0.6,
  });
  // Outer border
  g.roundRect(0, 0, width, height, safeR).stroke({
    color: borderColor,
    width: 1.8,
  });
  return g;
}

/**
 * Draws a recessed carved wooden compartment for Inventory slots.
 */
export function drawWoodSlot(
  g: Graphics,
  size: number,
  options: { filled: boolean; edible?: boolean; hovered?: boolean }
): Graphics {
  const { filled, edible = false, hovered = false } = options;
  const r = 8;
  g.clear();

  const fillCol = hovered
    ? 0x5c361a
    : filled
      ? 0x452712
      : 0x29160a;
  const rimCol = hovered
    ? 0xffe28a
    : filled
      ? edible
        ? 0x7cb35d
        : 0xb88635
      : 0x5c3a1d;

  // Recessed dark slot pocket
  g.roundRect(0, 0, size, size, r).fill({ color: fillCol, alpha: filled ? 0.96 : 0.78 });

  // Inner top carved shadow for recessed depth
  g.roundRect(2, 2, size - 4, 10, 5).fill({ color: 0x140a04, alpha: filled ? 0.34 : 0.45 });

  // Subtle wood grain inside slot
  g.moveTo(7, size * 0.62)
    .quadraticCurveTo(size * 0.5, size * 0.56, size - 7, size * 0.64)
    .stroke({ color: 0x1f0f06, width: 1.2, alpha: 0.3 });

  // Subtle inner warm glow if filled
  if (filled) {
    g.circle(size / 2, size / 2 + 2, size * 0.34).fill({
      color: edible ? 0x9cd98c : 0xffdf9e,
      alpha: hovered ? 0.14 : 0.08,
    });
  }

  // Carved rim
  g.roundRect(0, 0, size, size, r).stroke({
    color: rimCol,
    width: hovered ? 2.2 : filled ? 1.7 : 1.2,
  });

  // Tiny brass corner pins on filled slots
  if (filled) {
    g.circle(6, 6, 1.4).fill(0xd4a448);
    g.circle(size - 6, 6, 1.4).fill(0xd4a448);
  }

  return g;
}

/**
 * Default panel helper — upgraded to render warm textured medieval wood!
 */
export function drawPanel(
  g: Graphics,
  width: number,
  height: number,
  radius = 10,
  fillColor: number = THEME.panelDark,
  borderColor: number = THEME.goldBorder,
  borderWidth = 2,
  fillAlpha = 0.96
): Graphics {
  return drawWoodPanel(g, width, height, {
    radius,
    fillColor,
    borderColor,
    borderWidth,
    fillAlpha,
    planks: height >= 42,
    grain: true,
    rivets: width >= 40 && height >= 30,
    shadow: true,
  });
}

export type ButtonVariant =
  | "gold"
  | "blue"
  | "green"
  | "red"
  | "neutral"
  | "parchment"
  | "terracotta";

export interface UiButtonOptions {
  width: number;
  height: number;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeColor?: string;
  disabled?: boolean;
  variant?: ButtonVariant;
  fontSize?: number;
  icon?: Container;
  onClick?: () => void;
}

const VARIANT_PALETTE: Record<
  ButtonVariant,
  { fill: number; hover: number; border: number; text: string; sub: string }
> = {
  gold: {
    fill: 0x5c3619,
    hover: 0x784822,
    border: 0xc99738,
    text: "#fff0b8",
    sub: "#e0be86",
  },
  blue: {
    // Cozy lakeside weathered teal timber
    fill: 0x265259,
    hover: 0x336b74,
    border: 0x73b6bd,
    text: "#e6f7f9",
    sub: "#b7dde2",
  },
  green: {
    // Meadow sage painted wood
    fill: 0x325729,
    hover: 0x427036,
    border: 0x82ba63,
    text: "#ebf9de",
    sub: "#c2deae",
  },
  red: {
    // Warm medieval crimson-terracotta timber
    fill: 0x75281e,
    hover: 0x963427,
    border: 0xd66b58,
    text: "#ffe5df",
    sub: "#f0b8ac",
  },
  terracotta: {
    fill: 0x8f4124,
    hover: 0xad502d,
    border: 0xe3945f,
    text: "#fff3de",
    sub: "#f5cea8",
  },
  parchment: {
    fill: 0xf2e1bc,
    hover: 0xfbedd0,
    border: 0xa3743e,
    text: "#3a210f",
    sub: "#6b4726",
  },
  neutral: {
    fill: 0x3d2514,
    hover: 0x54341d,
    border: 0x946a34,
    text: "#f2dcb0",
    sub: "#cfa978",
  },
};

export function createUiButton(options: UiButtonOptions): Container {
  const {
    width,
    height,
    label,
    sublabel,
    badge,
    badgeColor = "#92de84",
    disabled = false,
    variant = "gold",
    fontSize = 18,
    icon,
    onClick,
  } = options;

  const palette = VARIANT_PALETTE[variant];
  const root = new Container();

  const bg = new Graphics();
  const drawBg = (hovered: boolean) => {
    if (variant === "parchment") {
      drawParchmentPanel(
        bg,
        width,
        height,
        10,
        hovered && !disabled ? 0xc2542d : palette.border
      );
      if (hovered && !disabled) {
        bg.roundRect(1, 1, width - 2, height - 2, 9).fill({ color: 0xffffff, alpha: 0.25 });
      }
      return;
    }

    drawWoodPanel(bg, width, height, {
      radius: 10,
      fillColor: hovered && !disabled ? palette.hover : palette.fill,
      borderColor: hovered && !disabled ? THEME.goldBright : palette.border,
      borderWidth: hovered && !disabled ? 2.4 : 1.8,
      planks: height >= 64,
      grain: true,
      rivets: width >= 70 && height >= 36,
      shadow: true,
    });
  };
  drawBg(false);
  root.addChild(bg);

  if (icon) {
    icon.position.set(width / 2, height * 0.28);
    root.addChild(icon);
  }

  const labelText = new Text({
    text: label,
    style: {
      fontFamily: THEME.fontFamily,
      fontSize,
      fontWeight: "bold",
      fill: palette.text,
      align: "center",
      wordWrap: true,
      wordWrapWidth: width - 18,
    },
  });
  labelText.resolution = TEXT_RESOLUTION;
  labelText.anchor.set(0.5);
  const labelY = icon
    ? sublabel
      ? height * 0.56
      : height * 0.72
    : sublabel
      ? height * 0.36
      : height / 2;
  labelText.position.set(width / 2, labelY);
  root.addChild(labelText);

  if (sublabel) {
    const subText = new Text({
      text: sublabel,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fill: palette.sub,
        align: "center",
        wordWrap: true,
        wordWrapWidth: width - 16,
      },
    });
    subText.resolution = TEXT_RESOLUTION;
    subText.anchor.set(0.5);
    subText.position.set(width / 2, icon ? height * 0.8 : height * 0.72);
    root.addChild(subText);
  }

  if (badge) {
    const badgeText = new Text({
      text: badge,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 12,
        fontWeight: "bold",
        fill: badgeColor,
      },
    });
    badgeText.resolution = TEXT_RESOLUTION;
    badgeText.anchor.set(1, 0);
    badgeText.position.set(width - 10, 7);
    root.addChild(badgeText);
  }

  if (disabled) {
    root.alpha = 0.48;
    root.eventMode = "none";
  } else {
    root.eventMode = "static";
    root.cursor = "pointer";
    root.on("pointerover", () => {
      drawBg(true);
      eventBus.emit("sfx", "hover");
    });
    root.on("pointerout", () => {
      drawBg(false);
    });
    root.on("pointertap", (e) => {
      e.stopPropagation();
      eventBus.emit("sfx", "click");
      onClick?.();
    });
  }

  return root;
}

// ==================== RUSTIC TIMER BADGE ====================

export interface RusticTimerOptions {
  accentColor?: number;
  compact?: boolean;
}

/**
 * Handcrafted carved-oak timer plaque with wood grain, side brass nails,
 * and a smooth circular radial clock dial.
 */
export class RusticTimerBadge {
  public readonly container = new Container();
  private bg = new Graphics();
  private dial = new Graphics();
  private label: Text;
  private accentColor: number;
  private compact: boolean;
  private lastSignature = "";

  constructor(options: RusticTimerOptions = {}) {
    this.accentColor = options.accentColor ?? 0xe8b042;
    this.compact = options.compact ?? false;

    this.label = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: this.compact ? 14 : 16,
        fontWeight: "bold",
        fill: "#fff3d1",
      },
    });
    this.label.resolution = TEXT_RESOLUTION;
    this.label.anchor.set(0, 0.5);

    this.container.addChild(this.bg, this.dial, this.label);
  }

  public updateState(
    text: string,
    progress: number,
    options?: { ready?: boolean; accentColor?: number }
  ): void {
    const ready = options?.ready ?? false;
    const accent = options?.accentColor ?? (ready ? 0x78cf6b : this.accentColor);
    const p = Math.max(0, Math.min(1, progress));
    const sig = `${text}|${Math.round(p * 100)}|${ready ? 1 : 0}|${accent}`;
    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    this.label.text = text;
    this.label.style.fill = ready ? "#ebffe4" : "#fff3d1";

    const h = this.compact ? 34 : 40;
    const dialR = this.compact ? 9.5 : 11.5;
    const dialCX = h * 0.5 + 3;
    const dialCY = h * 0.5;
    const textX = dialCX + dialR + 9;
    const padRight = this.compact ? 15 : 18;
    const w = Math.max(this.compact ? 92 : 122, Math.ceil(textX + this.label.width + padRight));

    // Textured carved oak plaque centered at (0, 0)
    drawWoodPanel(this.bg, w, h, {
      radius: 12,
      fillColor: ready ? 0x2f5727 : 0x4a2c15,
      borderColor: ready ? 0x8cd97e : 0xc49235,
      borderWidth: 1.8,
      planks: false,
      grain: true,
      rivets: false,
      shadow: true,
    });
    this.bg.position.set(-w / 2, -h / 2);

    // Side brass nail on the right edge
    this.bg.circle(w - 7, h / 2, 1.8).fill(0xd9a844);
    this.bg.circle(w - 7.5, h / 2 - 0.5, 0.7).fill(0xfff4c4);

    // Radial progress clock dial on the left
    const cx = -w / 2 + dialCX;
    const cy = -h / 2 + dialCY;
    this.dial.clear();
    this.dial.circle(cx, cy, dialR).fill({ color: 0x211208, alpha: 0.94 });
    this.dial
      .circle(cx, cy, dialR)
      .stroke({ color: ready ? 0x5c9c50 : 0x8a5e26, width: 2.2 });

    if (ready) {
      this.dial.circle(cx, cy, dialR - 3).fill(accent);
    } else if (p > 0.01) {
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + Math.PI * 2 * p;
      this.dial
        .moveTo(cx, cy)
        .arc(cx, cy, dialR - 1.5, startAngle, endAngle)
        .closePath()
        .fill({ color: accent, alpha: 0.94 });
      this.dial.circle(cx, cy, dialR * 0.4).fill(0x362010);
    }
    this.dial.circle(cx, cy, 1.8).fill(0xffe49e);

    this.label.position.set(-w / 2 + textX, 0);
  }
}
