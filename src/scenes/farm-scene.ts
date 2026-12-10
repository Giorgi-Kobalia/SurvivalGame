import { Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { FarmerVisual } from "../art";
import { CONFIG, GAME_CONSTANTS, ITEMS, THEME } from "../constants";
import { eventBus } from "../core";
import { makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { createUiButton, drawPanel, TEXT_RESOLUTION } from "../ui";
import { BaseScene } from "./base-scene";

interface PlotVisual {
  container: Container;
  sprite: Sprite;
  badge: Container;
  ready: boolean;
}

export class FarmScene extends BaseScene {
  private sky: Sprite;
  private windmill: Sprite;
  private scarecrow: Sprite;
  private farmer: FarmerVisual;
  private farmerBadge = new Container();
  private farmerBadgeBg = new Graphics();
  private farmerBadgeText: Text;
  private plotsLayer = new Container();
  private plots: PlotVisual[] = [];
  private harvestAllContainer = new Container();
  private animClock = 0;
  private scarecrowShakeTimer = 0;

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

    // Scarecrow (shown if upgraded — clickable with straw & crow sound!)
    this.scarecrow = new Sprite(Assets.get("farm_stickman"));
    this.scarecrow.anchor.set(0.5, 1);
    this.scarecrow.position.set(350 + 102, 300 + 345);
    this.scarecrow.visible = false;
    makeInteractive({
      target: this.scarecrow,
      onClick: () => {
        this.scarecrowShakeTimer = 0.65;
        eventBus.emit("sfx", "scarecrow");
        eventBus.emit("notify", {
          text: "Scarecrow guards the crops (−1 growth day)!",
          tone: "gold",
        });
      },
      tooltip: () => ({
        text: "Scarecrow",
        subtext: "Protects crops and speeds up growth by 1 day",
      }),
      hoverScale: 1.03,
    });
    this.container.addChild(this.scarecrow);

    // Animated storybook Farmer standing firmly on the meadow beside Plot #1
    this.farmer = new FarmerVisual();
    this.farmer.container.position.set(220, 778);
    this.farmer.container.visible = false;
    makeInteractive({
      target: this.farmer.container,
      onClick: () => {
        const lvl = gameStore.stats.farmGnomeLevel;
        if (lvl <= 0) return;
        const crops = CONFIG.FARM_GNOME_LEVELS[lvl - 1].crops;
        eventBus.emit("sfx", "farmer_voice");
        eventBus.emit("notify", {
          text: `Farmer Lv.${lvl}: brings +${crops} fresh crops every morning!`,
          tone: "green",
        });
      },
      tooltip: () => {
        const lvl = gameStore.stats.farmGnomeLevel;
        if (lvl <= 0) return null;
        const crops = CONFIG.FARM_GNOME_LEVELS[lvl - 1].crops;
        return {
          text: `Farmhand (Lv.${lvl})`,
          subtext: `Delivers +${crops} random crops each morning when you sleep`,
        };
      },
      hoverScale: 1.03,
    });
    this.container.addChild(this.farmer.container);

    // Sleek rustic wooden badge above the Farmer
    this.farmerBadgeText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 14,
        fontWeight: "bold",
        fill: "#e6f7d8",
      },
    });
    this.farmerBadgeText.resolution = TEXT_RESOLUTION;
    this.farmerBadgeText.anchor.set(0.5);
    this.farmerBadge.addChild(this.farmerBadgeBg, this.farmerBadgeText);
    this.farmerBadge.position.set(226, 810);
    this.farmerBadge.visible = false;
    this.container.addChild(this.farmerBadge);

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

    // Scarecrow & Farmer
    this.scarecrow.visible = gameStore.stats.farmScarecrow;
    const hasFarmer = gameStore.stats.farmGnomeLevel > 0;
    this.farmer.container.visible = hasFarmer;
    this.farmerBadge.visible = hasFarmer;
    if (hasFarmer) {
      const crops = CONFIG.FARM_GNOME_LEVELS[gameStore.stats.farmGnomeLevel - 1].crops;
      this.farmerBadgeText.text = `+${crops} crops/day`;
      const bw = Math.max(98, this.farmerBadgeText.width + 22);
      const bh = 28;
      drawPanel(this.farmerBadgeBg, bw, bh, 9, 0x2d4d25, 0x86c466, 1.6, 0.94);
      this.farmerBadgeBg.position.set(-bw / 2, -bh / 2);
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

      // Hand-drawn iron padlock (locked) or golden medieval star sparkle (harvest-ready)
      const badge = new Container();
      const badgeG = new Graphics();
      if (isLocked) {
        // Little wrought-iron medieval padlock
        badgeG
          .moveTo(-6, -12)
          .arc(0, -12, 6, Math.PI, Math.PI * 2)
          .stroke({ color: 0x5c534c, width: 3 });
        badgeG
          .roundRect(-9, -12, 18, 14, 3)
          .fill(0x4a423c)
          .stroke({ color: 0xb88635, width: 1.4 });
        badgeG.circle(0, -6, 2.2).fill(0xe8bc48);
      } else if (crop && crop.stage >= 3) {
        // Warm golden 4-point harvest star sparkle
        badgeG
          .poly([0, -14, 3.5, -3.5, 14, 0, 3.5, 3.5, 0, 14, -3.5, 3.5, -14, 0, -3.5, -3.5])
          .fill(0xffe27a)
          .stroke({ color: 0x8f5914, width: 1.5 });
        badgeG.circle(0, 0, 3).fill(0xfffbe0);
      }
      badge.addChild(badgeG);
      badge.position.set(0, -sprite.height - 16);

      plotContainer.addChild(sprite, badge);

      if (isLocked) {
        sprite.alpha = 0.32;
        sprite.tint = 0x888888;
        makeInteractive({
          target: plotContainer,
          onClick: () => {
            eventBus.emit("notify", {
              text: "Unlock more farm plots in Home Blueprints!",
              tone: "gold",
            });
          },
          tooltip: () => ({
            text: `Locked Plot #${i + 1}`,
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
                text: `Empty Plot #${plotIdx + 1}`,
                subtext: `Click to plant seeds (−${CONFIG.ENERGY_COST_PLANT} Energy)`,
              };
            }
            if (c.stage >= 3) {
              return {
                text: `${ITEMS[c.type].name} — Ready!`,
                subtext: "Click to harvest",
              };
            }
            const daysLeft = Math.max(
              1,
              gameStore.getGrowDays(c.type) - (gameStore.stats.day - c.dayPlanted)
            );
            return {
              text: `${ITEMS[c.type].name} (Stage ${c.stage}/3)`,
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
        label: `Harvest All (${readyCount})`,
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
      if (gameStore.harvestCrop(index) && plot) {
        eventBus.emit("floatingText", {
          text: `+1 ${name}`,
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
        text: `${ITEMS[crop.type].name} growing... ~${daysLeft} day${daysLeft > 1 ? "s" : ""} left (sleep to advance day)`,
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

    // Subtle scarecrow breeze sway + playful wobble when clicked
    if (this.scarecrow.visible) {
      let shake = 0;
      if (this.scarecrowShakeTimer > 0) {
        this.scarecrowShakeTimer = Math.max(0, this.scarecrowShakeTimer - dt);
        shake = Math.sin(this.scarecrowShakeTimer * 28) * 0.14 * (this.scarecrowShakeTimer / 0.65);
      }
      this.scarecrow.rotation = Math.sin(this.animClock * 1.8) * 0.03 + shake;
    }

    // Animate storybook Farmer tending his sprout
    if (this.farmer.container.visible) {
      this.farmer.update(deltaMs);
    }

    // Pulse ready-to-harvest crops
    for (const plot of this.plots) {
      if (plot.ready) {
        const pulse = 0.5 + 0.5 * Math.sin(this.animClock * 5);
        const r = Math.round(230 + pulse * 25);
        const g = Math.round(230 + pulse * 25);
        const b = Math.round(170 + pulse * 85);
        plot.sprite.tint = (r << 16) | (g << 8) | b;
        plot.badge.y = -plot.sprite.height - 18 + Math.sin(this.animClock * 4) * 5;
      }
    }
  }
}
