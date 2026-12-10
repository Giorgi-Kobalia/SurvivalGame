import { AnimatedSprite, Assets, Container, Graphics, Sprite } from "pixi.js";
import { HomePetsVisual } from "../art";
import { GAME_CONSTANTS, RECIPES } from "../constants";
import { eventBus } from "../core";
import { createAnimatedSprite, formatTimer, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { RusticTimerBadge } from "../ui";
import { BaseScene } from "./base-scene";

interface SteamPuff {
  g: Graphics;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
}

export class HomeScene extends BaseScene {
  private sky: Sprite;
  private birds: AnimatedSprite;
  private fire: AnimatedSprite;
  private boiler: Sprite;
  private pets: HomePetsVisual;
  private cookingTimer: RusticTimerBadge;
  private steamLayer = new Container();
  private steamPuffs: SteamPuff[] = [];
  private steamSpawnTimer = 0;
  private pulseClock = 0;

  constructor() {
    super();

    this.addBackground("bg_home");

    // Drifting sky cloud
    this.sky = new Sprite(Assets.get("home_sky"));
    this.sky.position.set(962, 100);
    this.container.addChild(this.sky);

    // Flying animated birds
    this.birds = createAnimatedSprite("home_birds_sheet", 0.14);
    this.birds.position.set(-135, 130);
    this.container.addChild(this.birds);

    // Trees foreground/midground
    const trees = new Sprite(Assets.get("home_trees"));
    trees.position.set(132, 80);
    this.container.addChild(trees);

    // Hammock (Sleep)
    const hammock = new Sprite(Assets.get("home_hammock"));
    hammock.anchor.set(0.5);
    hammock.position.set(265 + hammock.width / 2, 580 + hammock.height / 2);
    makeInteractive({
      target: hammock,
      onClick: () => {
        eventBus.emit("sfx", "sleep");
        eventBus.emit("sleep:request", undefined);
      },
      tooltip: () => ({
        text: "Hammock — Sleep",
        subtext: `Advance to Day ${gameStore.stats.day + 1}, restore 100 Energy & grow crops`,
      }),
      hoverScale: 1,
    });
    this.container.addChild(hammock);

    // Blueprint (Upgrades)
    const blueprint = new Sprite(Assets.get("home_blueprint"));
    blueprint.anchor.set(0.5);
    blueprint.position.set(1500 + blueprint.width / 2, 490 + blueprint.height / 2);
    makeInteractive({
      target: blueprint,
      onClick: () => {
        eventBus.emit("sfx", "click");
        eventBus.emit("modal:open", { type: "upgrades" });
      },
      tooltip: () => ({
        text: "Blueprints — Upgrades",
        subtext: "Upgrade Mine, Farm & Fisherman",
      }),
      hoverScale: 1.07,
    });
    this.container.addChild(blueprint);

    // Fire underneath boiler (animated spritesheet)
    this.fire = createAnimatedSprite("home_fire_sheet", 0.18);
    this.fire.position.set(818, 655);
    this.fire.visible = false;
    this.container.addChild(this.fire);

    // Steam particles layer
    this.container.addChild(this.steamLayer);

    // Boiler (Cooking)
    this.boiler = new Sprite(Assets.get("home_boiler"));
    this.boiler.anchor.set(0.5);
    this.boiler.position.set(740 + this.boiler.width / 2, 540 + this.boiler.height / 2);
    makeInteractive({
      target: this.boiler,
      onClick: () => this.handleBoilerClick(),
      tooltip: () => {
        if (gameStore.cooking.ready && gameStore.cooking.recipeId) {
          const r = RECIPES[gameStore.cooking.recipeId];
          return {
            text: `${r.name} Ready!`,
            subtext: "Click to collect into your inventory",
          };
        }
        if (gameStore.cooking.active && gameStore.cooking.recipeId) {
          const r = RECIPES[gameStore.cooking.recipeId];
          return {
            text: `Cooking ${r.name}...`,
            subtext: `${formatTimer(gameStore.cooking.remainingSec)} remaining`,
          };
        }
        return {
          text: "Cooking Boiler",
          subtext: "Click to craft meals from crops & fish",
        };
      },
      hoverScale: 1.05,
    });
    this.container.addChild(this.boiler);

    // Sleek rustic timer badge above boiler
    this.cookingTimer = new RusticTimerBadge({
      accentColor: 0xe89b35,
    });
    this.cookingTimer.container.position.set(842, 496);
    this.cookingTimer.container.visible = false;
    this.container.addChild(this.cookingTimer.container);

    // Playful Dog & Cat chasing a yarn ball on the sunny front lawn (individually clickable!)
    this.pets = new HomePetsVisual();
    this.pets.container.position.set(1205, 832);
    makeInteractive({
      target: this.pets.dogTarget,
      onClick: () => {
        eventBus.emit("sfx", "dog_bark");
        this.pets.triggerDogPet();
      },
      tooltip: () => ({
        text: "Farm Dog",
        subtext: "Click to pet!",
      }),
      hoverScale: 1.06,
    });
    makeInteractive({
      target: this.pets.catTarget,
      onClick: () => {
        eventBus.emit("sfx", "cat_meow");
        this.pets.triggerCatPet();
      },
      tooltip: () => ({
        text: "Village Cat",
        subtext: "Click to pet!",
      }),
      hoverScale: 1.06,
    });
    this.container.addChild(this.pets.container);

    // Travel pointer
    this.addPointer(70, 510);

    this.subscribe(eventBus.on("cooking:changed", () => this.syncCookingVisuals()));
    this.syncCookingVisuals();
  }

  private handleBoilerClick(): void {
    if (gameStore.cooking.ready) {
      gameStore.collectCooking();
    } else if (gameStore.cooking.active) {
      eventBus.emit("notify", {
        text: `Still cooking (${formatTimer(gameStore.cooking.remainingSec)})...`,
        tone: "gold",
      });
    } else {
      eventBus.emit("sfx", "click");
      eventBus.emit("modal:open", { type: "recipes" });
    }
  }

  private syncCookingVisuals(): void {
    const c = gameStore.cooking;
    this.fire.visible = c.active;

    if (c.active) {
      this.cookingTimer.container.visible = true;
      const recipe = c.recipeId ? RECIPES[c.recipeId] : null;
      const pct = c.totalSec > 0 ? 1 - c.remainingSec / c.totalSec : 0;
      this.cookingTimer.updateState(
        `${recipe?.name ?? "Cooking"} ${formatTimer(c.remainingSec)}`,
        pct,
        { accentColor: 0xe89b35 }
      );
      this.boiler.tint = 0xffffff;
    } else if (c.ready) {
      this.cookingTimer.container.visible = true;
      const recipe = c.recipeId ? RECIPES[c.recipeId] : null;
      this.cookingTimer.updateState(`${recipe?.name ?? "Dish"} Ready!`, 1, {
        ready: true,
      });
    } else {
      this.cookingTimer.container.visible = false;
      this.boiler.tint = 0xffffff;
    }
  }

  private spawnSteam(): void {
    const g = new Graphics();
    const r = 6 + Math.random() * 8;
    g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.4 });
    g.position.set(820 + Math.random() * 44, 558);
    this.steamLayer.addChild(g);
    this.steamPuffs.push({
      g,
      age: 0,
      maxAge: 1100 + Math.random() * 500,
      vx: (Math.random() - 0.5) * 18,
      vy: -38 - Math.random() * 20,
    });
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;

    // Gentle cloud drift
    this.sky.x += 12 * dt;
    if (this.sky.x > GAME_CONSTANTS.width + 40) {
      this.sky.x = -this.sky.width - 20;
    }

    // Birds fly across sky
    this.birds.x += 44 * dt;
    if (this.birds.x > GAME_CONSTANTS.width + 40) {
      this.birds.x = -this.birds.width - 40;
    }

    // Animate playful Dog & Cat in the yard
    this.pets.update(deltaMs);

    // Pulse boiler when dish is ready
    if (gameStore.cooking.ready) {
      this.pulseClock += dt * 4.5;
      const glow = 0.5 + 0.5 * Math.sin(this.pulseClock);
      const c = Math.round(215 + glow * 40);
      this.boiler.tint = (255 << 16) | (c << 8) | Math.round(180 + glow * 60);
    }

    // Steam particles while cooking
    if (gameStore.cooking.active) {
      this.steamSpawnTimer += deltaMs;
      if (this.steamSpawnTimer >= 220) {
        this.steamSpawnTimer = 0;
        this.spawnSteam();
      }
    }

    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const p = this.steamPuffs[i];
      p.age += deltaMs;
      const t = p.age / p.maxAge;
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      p.g.scale.set(1 + t * 1.4);
      p.g.alpha = Math.max(0, 0.5 * (1 - t));
      if (t >= 1) {
        this.steamLayer.removeChild(p.g);
        p.g.destroy();
        this.steamPuffs.splice(i, 1);
      }
    }
  }
}
