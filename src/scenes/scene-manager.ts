import { Container } from "pixi.js";
import { LOCATIONS } from "../constants";
import { eventBus } from "../core";
import { gameStore } from "../systems";
import type { LocationId } from "../types";
import type { CurtainTransition } from "../ui";
import type { BaseScene } from "./base-scene";
import { FarmScene } from "./farm-scene";
import { FishingScene } from "./fishing-scene";
import { HomeScene } from "./home-scene";
import { MarketScene } from "./market-scene";
import { MineScene } from "./mine-scene";

export class SceneManager {
  public readonly container = new Container();
  private activeScene: BaseScene | null = null;
  private curtain: CurtainTransition;

  constructor(curtain: CurtainTransition) {
    this.curtain = curtain;

    eventBus.on("scene:request", (target) => this.travelTo(target));
    eventBus.on("sleep:request", () => this.sleepTransition());
    eventBus.on("reset:confirmed", () => {
      gameStore.reset();
      this.mountScene("home");
    });
  }

  public mountScene(id: LocationId): void {
    if (this.activeScene) {
      this.container.removeChild(this.activeScene.container);
      this.activeScene.destroy();
      this.activeScene = null;
    }

    gameStore.currentLocation = id;
    this.activeScene = this.createScene(id);
    this.container.addChild(this.activeScene.container);
    eventBus.emit("scene:changed", id);
  }

  public travelTo(id: LocationId): void {
    if (this.curtain.isRunning()) return;
    if (id === gameStore.currentLocation) return;

    const meta = LOCATIONS.find((l) => l.id === id);
    const label = meta ? `${meta.emoji} Traveling to ${meta.name}...` : "Traveling...";
    eventBus.emit("sfx", "teleport");
    eventBus.emit("modal:close", undefined);
    eventBus.emit("tooltip:hide", undefined);

    this.curtain.play(label, () => {
      this.mountScene(id);
    });
  }

  public sleepTransition(): void {
    if (this.curtain.isRunning()) return;
    const nextDay = gameStore.stats.day + 1;
    eventBus.emit("modal:close", undefined);
    eventBus.emit("tooltip:hide", undefined);

    this.curtain.play(`🌙 Resting... Day ${nextDay}`, () => {
      gameStore.sleep();
      this.mountScene("home");
    });
  }

  public handleSpaceKey(): void {
    this.activeScene?.handleSpaceKey();
  }

  public update(deltaMs: number): void {
    this.activeScene?.update(deltaMs);
  }

  private createScene(id: LocationId): BaseScene {
    switch (id) {
      case "home":
        return new HomeScene();
      case "mine":
        return new MineScene();
      case "farm":
        return new FarmScene();
      case "fishing":
        return new FishingScene();
      case "market":
        return new MarketScene();
    }
  }
}
