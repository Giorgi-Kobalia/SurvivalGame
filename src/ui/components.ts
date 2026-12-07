import { Container, Graphics, Text } from "pixi.js";
import { THEME } from "../constants";
import { eventBus } from "../core";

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
  g.clear();
  g.roundRect(0, 0, width, height, radius).fill({
    color: fillColor,
    alpha: fillAlpha,
  });
  if (borderWidth > 0) {
    g.roundRect(0, 0, width, height, radius).stroke({
      color: borderColor,
      width: borderWidth,
    });
  }
  return g;
}

export type ButtonVariant = "gold" | "blue" | "green" | "red" | "neutral";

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
  onClick?: () => void;
}

const VARIANT_PALETTE: Record<
  ButtonVariant,
  { fill: number; hover: number; border: number; text: string }
> = {
  gold: {
    fill: 0x4a2812,
    hover: 0x6b3c1b,
    border: 0xc8961e,
    text: "#f4d060",
  },
  blue: {
    fill: 0x18426e,
    hover: 0x225c96,
    border: 0x4ca3e0,
    text: "#d6eeff",
  },
  green: {
    fill: 0x1b4d2b,
    hover: 0x266b3c,
    border: 0x4cc46e,
    text: "#d6ffe0",
  },
  red: {
    fill: 0x6e1c1c,
    hover: 0x992828,
    border: 0xd9534f,
    text: "#ffd6d6",
  },
  neutral: {
    fill: 0x2f1d10,
    hover: 0x472c18,
    border: 0x8a6020,
    text: "#f0d8a8",
  },
};

export function createUiButton(options: UiButtonOptions): Container {
  const {
    width,
    height,
    label,
    sublabel,
    badge,
    badgeColor = "#6fcf6f",
    disabled = false,
    variant = "gold",
    fontSize = 18,
    onClick,
  } = options;

  const palette = VARIANT_PALETTE[variant];
  const root = new Container();

  const bg = new Graphics();
  const drawBg = (hovered: boolean) => {
    drawPanel(
      bg,
      width,
      height,
      10,
      hovered && !disabled ? palette.hover : palette.fill,
      hovered && !disabled ? THEME.goldBright : palette.border,
      hovered && !disabled ? 2.5 : 1.8,
      1
    );
  };
  drawBg(false);
  root.addChild(bg);

  const labelText = new Text({
    text: label,
    style: {
      fontFamily: THEME.fontFamily,
      fontSize,
      fontWeight: "bold",
      fill: palette.text,
      align: "center",
      wordWrap: true,
      wordWrapWidth: width - 16,
    },
  });
  labelText.resolution = 2;
  labelText.anchor.set(0.5);
  labelText.position.set(width / 2, sublabel ? height * 0.37 : height / 2);
  root.addChild(labelText);

  if (sublabel) {
    const subText = new Text({
      text: sublabel,
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fill: "#d4b07a",
        align: "center",
        wordWrap: true,
        wordWrapWidth: width - 14,
      },
    });
    subText.resolution = 2;
    subText.anchor.set(0.5);
    subText.position.set(width / 2, height * 0.72);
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
    badgeText.resolution = 2;
    badgeText.anchor.set(1, 0);
    badgeText.position.set(width - 8, 5);
    root.addChild(badgeText);
  }

  if (disabled) {
    root.alpha = 0.42;
    root.eventMode = "none";
  } else {
    root.eventMode = "static";
    root.cursor = "pointer";
    root.on("pointerover", () => {
      drawBg(true);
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
