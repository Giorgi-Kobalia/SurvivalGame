import { Assets, Container, Sprite } from "pixi.js";
import { GAME_CONSTANTS } from "../constants";
import { eventBus } from "../core";
import { makeInteractive } from "../functions";

export abstract class BaseScene {
  public readonly container = new Container();
  protected unsubscribers: Array<() => void> = [];

  protected addBackground(assetKey: string): Sprite {
    const bg = new Sprite(Assets.get(assetKey));
    bg.width = GAME_CONSTANTS.width;
    bg.height = GAME_CONSTANTS.height;
    this.container.addChild(bg);
    return bg;
  }

  protected addPointer(x: number, y: number): Sprite {
    const pointer = new Sprite(Assets.get("pointer"));
    pointer.anchor.set(0.5);
    pointer.position.set(x + pointer.width / 2, y + pointer.height / 2);
    makeInteractive({
      target: pointer,
      onClick: () => {
        eventBus.emit("sfx", "click");
        eventBus.emit("modal:open", { type: "teleports" });
      },
      tooltip: () => ({
        text: "🧭 Travel Signpost",
        subtext: "Click to travel to another location (or press 1–5)",
      }),
      hoverScale: 1.06,
    });
    this.container.addChild(pointer);
    return pointer;
  }

  protected subscribe(unsub: () => void): void {
    this.unsubscribers.push(unsub);
  }

  public abstract update(deltaMs: number): void;

  public handleSpaceKey(): void {
    // Override in scenes that react to Space
  }

  public destroy(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.container.destroy({ children: true });
  }
}
