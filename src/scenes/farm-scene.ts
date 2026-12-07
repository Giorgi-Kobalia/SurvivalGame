import { Assets, Container, Sprite, Text } from "pixi.js";
import { CONFIG, CROP_EMOJI, GAME_CONSTANTS, ITEMS, THEME } from "../constants";
import { eventBus } from "../core";
import { createAnimatedSprite, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { createUiButton } from "../ui";
import { BaseScene } from "./base-scene";

interface PlotVisual {
  container: Container;
  sprite: Sprite;
  badge: Text;
  ready: boolean;
}

export class FarmScene extends BaseScene {
  private sky: Sprite;
  private windmill: Sprite;
  private scarecrow: Sprite;
  private farmGnomeContainer = new Container();
  private farmGnomeLabel: Text;
  private plotsLayer = new Container();
  private plots: PlotVisual[] = [];
  private harvestAllContainer = new Container();
  private animClock = 0;

  constructor() {
    super();

    this.addBackground("bg_farm");

    // Windmill (rotates continuously around its center!)
    this.windmill = new Sprite(Assets.get("farm_windmill"));
    this.windmill.anchor.set(0.5);
    this.windmill.position.set(1270 + 52, 310 + 49);
    this.container.addChild(this.windmill);

    // Drifting sky cloud (right-to-left like original)
    this.sky = new Sprite(Assets.get("farm_sky"));
    this.sky.position.set(1300, 80);
    this.container.addChild(this.sky);

    // Scarecrow (shown if upgraded)
    this.scarecrow = new Sprite(Assets.get("farm_stickman"));
    this.scarecrow.anchor.set(0.5, 1);
    this.scarecrow.position.set(350 + 102, 300 + 345);
    this.scarecrow.visible = false;
    this.container.addChild(this.scarecrow);

    // Farmer Gnome (shown if hired)
    const gnomeSprite = createAnimatedSprite("mine_cart_full_sheet", 0.1);
    const sc = 82 / gnomeSprite.texture.width;
    gnomeSprite.scale.set(sc);
    gnomeSprite.position.set(0, 22);

    this.farmGnomeLabel = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 15,
        fontWeight: "bold",
        fill: "#d6ffe0",
        stroke: { color: "#140a03", width: 4 },
      },
    });
    this.farmGnomeLabel.resolution = 2;
    this.farmGnomeLabel.anchor.set(0.5, 0);
    this.farmGnomeLabel.position.set(41, 0);

    this.farmGnomeContainer.addChild(gnomeSprite, this.farmGnomeLabel);
    this.farmGnomeContainer.position.set(155, 540);
    this.farmGnomeContainer.visible = false;
    this.container.addChild(this.farmGnomeContainer);

    // Plots layer
    this.container.addChild(this.plotsLayer);

    // Harvest All convenience button container
    this.harvestAllContainer.position.set(780, 505);
    this.container.addChild(this.harvestAllContainer);

    // Travel pointer (original right: 205, top: 375)
    this.addPointer(GAME_CONSTANTS.width - 205 - 162, 375);

    this.subscribe(eventBus.on("farm:changed", () => this.rebuildPlots()));
    this.subscribe(eventBus.on("state:changed", () => this.rebuildPlots()));

    this.rebuildPlots();
  }

  private rebuildPlots(): void {
    this.plotsLayer.removeChildren();
    this.plots = [];

    // Scarecrow & Farmer gnome
    this.scarecrow.visible = gameStore.stats.farmScarecrow;
    const hasFarmer = gameStore.stats.farmGnomeLevel > 0;
    this.farmGnomeContainer.visible = hasFarmer;
    if (hasFarmer) {
      const crops = CONFIG.FARM_GNOME_LEVELS[gameStore.stats.farmGnomeLevel - 1].crops;
      this.farmGnomeLabel.text = `🧑‍🌾 +${crops}/day`;
    }

    const unlockedSlots = gameStore.getUnlockedFarmSlots();
    const totalSlots = CONFIG.FARM_SLOTS;
    const areaLeft = 350;
    const areaWidth = 1100;
    const stepX = areaWidth / totalSlots;
    const groundY = 786;

    for (let i = 0; i < totalSlots; i++) {
      const isLocked = i >= unlockedSlots;
      const crop = gameStore.farm[i];
      const cx = areaLeft + stepX * (i + 0.5);

      const plotContainer = new Container();
      plotContainer.position.set(cx, groundY);

      let assetKey = "farm_seed";
      if (!isLocked && crop) {
        assetKey = `farm_${crop.type}${crop.stage}`;
      }

      const sprite = new Sprite(Assets.get(assetKey));
      sprite.anchor.set(0.5, 1);

      const badge = new Text({
        text: isLocked ? "🔒" : crop && crop.stage >= 3 ? "✨" : "",
        style: {
          fontSize: isLocked ? 24 : 26,
          fill: "#ffe28a",
          stroke: { color: "#140a03", width: 4 },
        },
      });
      badge.resolution = 2;
      badge.anchor.set(0.5, 1);
      badge.position.set(0, -sprite.height - 8);

      plotContainer.addChild(sprite, badge);

      if (isLocked) {
        sprite.alpha = 0.32;
        sprite.tint = 0x888888;
        makeInteractive({
          target: plotContainer,
          onClick: () => {
            eventBus.emit("notify", {
              text: "🔒 Unlock more farm plots in Home Blueprints!",
              tone: "gold",
            });
          },
          tooltip: () => ({
            text: `🔒 Locked Plot #${i + 1}`,
            subtext: "Unlock in Home Blueprints",
          }),
          hoverScale: 1.02,
        });
      } else {
        const plotIdx = i;
        makeInteractive({
          target: plotContainer,
          onClick: () => this.handlePlotClick(plotIdx),
          tooltip: () => {
            const c = gameStore.farm[plotIdx];
            if (!c) {
              return {
                text: `🌱 Empty Plot #${plotIdx + 1}`,
                subtext: `Click to plant seeds (−${CONFIG.ENERGY_COST_PLANT} ⚡)`,
              };
            }
            if (c.stage >= 3) {
              return {
                text: `${CROP_EMOJI[c.type]} ${ITEMS[c.type].name} — Ready!`,
                subtext: "Click to harvest",
              };
            }
            const daysLeft = Math.max(
              1,
              gameStore.getGrowDays(c.type) - (gameStore.stats.day - c.dayPlanted)
            );
            return {
              text: `${CROP_EMOJI[c.type]} ${ITEMS[c.type].name} (Stage ${c.stage}/3)`,
              subtext: `Ready in ~${daysLeft} day${daysLeft > 1 ? "s" : ""} (sleep at Home)`,
            };
          },
          hoverScale: 1.07,
        });
      }

      this.plotsLayer.addChild(plotContainer);
      this.plots.push({
        container: plotContainer,
        sprite,
        badge,
        ready: !isLocked && crop !== null && crop.stage >= 3,
      });
    }

    // Harvest All button if 2+ ready crops
    this.harvestAllContainer.removeChildren();
    const readyCount = gameStore.getReadyCropCount();
    if (readyCount >= 2) {
      const btn = createUiButton({
        width: 240,
        height: 52,
        label: `🌾 Harvest All (${readyCount})`,
        variant: "green",
        fontSize: 18,
        onClick: () => {
          gameStore.harvestAllReady();
        },
      });
      this.harvestAllContainer.addChild(btn);
    }
  }

  private handlePlotClick(index: number): void {
    const crop = gameStore.farm[index];
    if (!crop) {
      eventBus.emit("sfx", "click");
      eventBus.emit("modal:open", { type: "seed-picker", plotIndex: index });
    } else if (crop.stage >= 3) {
      const plot = this.plots[index];
      const name = ITEMS[crop.type].name;
      const emoji = CROP_EMOJI[crop.type];
      if (gameStore.harvestCrop(index) && plot) {
        eventBus.emit("floatingText", {
          text: `${emoji} +1 ${name}`,
          x: plot.container.x,
          y: plot.container.y - 160,
          color: "#a8f5b2",
        });
      }
    } else {
      const daysLeft = Math.max(
        1,
        gameStore.getGrowDays(crop.type) - (gameStore.stats.day - crop.dayPlanted)
      );
      eventBus.emit("notify", {
        text: `${CROP_EMOJI[crop.type]} Growing... ~${daysLeft} day${daysLeft > 1 ? "s" : ""} left (sleep to advance day)`,
        tone: "gold",
      });
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.animClock += dt;

    // Spin windmill smoothly
    this.windmill.rotation -= 2.1 * dt;

    // Drift cloud right-to-left
    this.sky.x -= 24 * dt;
    if (this.sky.x + this.sky.width < -60) {
      this.sky.x = GAME_CONSTANTS.width + 60;
    }

    // Subtle scarecrow breeze sway
    if (this.scarecrow.visible) {
      this.scarecrow.rotation = Math.sin(this.animClock * 1.8) * 0.03;
    }

    // Subtle farmer gnome bob
    if (this.farmGnomeContainer.visible) {
      this.farmGnomeContainer.y = 540 + Math.sin(this.animClock * 3) * 4;
    }

    // Pulse ready-to-harvest crops
    for (const plot of this.plots) {
      if (plot.ready) {
        const pulse = 0.5 + 0.5 * Math.sin(this.animClock * 5);
        const r = Math.round(230 + pulse * 25);
        const g = Math.round(230 + pulse * 25);
        const b = Math.round(170 + pulse * 85);
        plot.sprite.tint = (r << 16) | (g << 8) | b;
        plot.badge.y = -plot.sprite.height - 10 + Math.sin(this.animClock * 4) * 5;
      }
    }
  }
}
