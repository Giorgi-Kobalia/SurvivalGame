import { AnimatedSprite, Assets, type Container, type Spritesheet } from "pixi.js";
import { eventBus } from "../core";

export interface InteractiveOptions {
  target: Container;
  onClick: () => void;
  tooltip?: () => { text: string; subtext?: string } | null;
  hoverScale?: number;
  hoverTint?: number;
}

export function makeInteractive({
  target,
  onClick,
  tooltip,
  hoverScale = 1.04,
}: InteractiveOptions): void {
  const baseScaleX = target.scale.x;
  const baseScaleY = target.scale.y;

  target.eventMode = "static";
  target.cursor = "pointer";

  const toWorld = (e: { getLocalPosition: (c: Container) => { x: number; y: number }; global: { x: number; y: number } }) => {
    const world = globalThis.__PIXI_APP__?.stage.children[0] as Container | undefined;
    if (world) return e.getLocalPosition(world);
    return target.parent ? e.getLocalPosition(target.parent) : { x: e.global.x, y: e.global.y };
  };

  target.on("pointerover", (e) => {
    target.scale.set(baseScaleX * hoverScale, baseScaleY * hoverScale);
    eventBus.emit("sfx", "hover");
    if (tooltip) {
      const tip = tooltip();
      if (tip) {
        const local = toWorld(e);
        eventBus.emit("tooltip:show", {
          text: tip.text,
          subtext: tip.subtext,
          x: local.x,
          y: local.y,
        });
      }
    }
  });

  target.on("pointermove", (e) => {
    if (tooltip) {
      const tip = tooltip();
      if (tip) {
        const local = toWorld(e);
        eventBus.emit("tooltip:show", {
          text: tip.text,
          subtext: tip.subtext,
          x: local.x,
          y: local.y,
        });
      }
    }
  });

  target.on("pointerout", () => {
    target.scale.set(baseScaleX, baseScaleY);
    if (tooltip) {
      eventBus.emit("tooltip:hide", undefined);
    }
  });

  target.on("pointertap", () => {
    if (tooltip) {
      eventBus.emit("tooltip:hide", undefined);
    }
    onClick();
  });
}

export function createAnimatedSprite(
  sheetKey: string,
  animationSpeed = 0.15
): AnimatedSprite {
  const sheet = Assets.get<Spritesheet>(sheetKey);
  const frames = sheet.animations["frames"];
  const anim = new AnimatedSprite(frames);
  anim.animationSpeed = animationSpeed;
  anim.play();
  return anim;
}
