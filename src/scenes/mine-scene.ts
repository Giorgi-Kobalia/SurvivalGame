import { AnimatedSprite, Assets, Container, Graphics, Sprite } from "pixi.js";
import { MinerGnomeVisual } from "../art";
import { CONFIG, GAME_CONSTANTS } from "../constants";
import { eventBus } from "../core";
import { clamp, createAnimatedSprite, formatTimer, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { RusticTimerBadge } from "../ui";
import { BaseScene } from "./base-scene";

interface CartVisual {
  container: Container;
  idleSprite: Sprite;
  goingAnim: AnimatedSprite;
  returnAnim: AnimatedSprite;
  baseX: number;
}

export class MineScene extends BaseScene {
  private sky: Sprite;
  private cartsLayer = new Container();
  private carts: CartVisual[] = [];
  private cartHitArea = new Graphics();

  private gnome: MinerGnomeVisual;
  private gnomeTimer: RusticTimerBadge;
  private cartTimer: RusticTimerBadge;

  private lastCartCount = -1;
  private cartRollSoundTimer = 0;

  constructor() {
    super();

    this.addBackground("bg_mine");

    // Drifting sky cloud
    this.sky = new Sprite(Assets.get("mine_sky"));
    this.sky.position.set(-120, 150);
    this.container.addChild(this.sky);

    // Mine tunnel back layer (behind carts)
    const mineBack = new Sprite(Assets.get("mine_back"));
    mineBack.position.set(930, 50);
    this.container.addChild(mineBack);

    // Carts container (sandwiched between mineBack and mineFront!)
    this.container.addChild(this.cartsLayer);

    // Mine tunnel front facade (in front of carts so they enter the cave!)
    const mineFront = new Sprite(Assets.get("mine_front"));
    mineFront.position.set(1330, 270);
    this.container.addChild(mineFront);

    // Clickable track hit area over carts
    this.cartHitArea
      .rect(435, 530, 680, 200)
      .fill({ color: 0xffffff, alpha: 0.001 });
    makeInteractive({
      target: this.cartHitArea,
      onClick: () => gameStore.startMineRun(),
      tooltip: () => {
        const lvl = CONFIG.MINE_LEVELS[gameStore.stats.mineLevel];
        if (gameStore.mine.active) {
          const rem = Math.max(
            0,
            (gameStore.mine.totalMs - gameStore.mine.elapsedMs) / 1000
          );
          return {
            text: "Carts Mining...",
            subtext: `${formatTimer(rem)} remaining`,
          };
        }
        return {
          text: `Send ${lvl.carts} Ore Cart${lvl.carts > 1 ? "s" : ""}`,
          subtext: `Costs ${CONFIG.ENERGY_COST_MINING} Energy · Yields ${lvl.oreMin}–${lvl.oreMax} Ore`,
        };
      },
      hoverScale: 1,
    });
    this.container.addChild(this.cartHitArea);

    // Animated storybook Miner Gnome right beside the protruding mine cliff face!
    this.gnome = new MinerGnomeVisual();
    this.gnome.container.position.set(1432, 855);
    makeInteractive({
      target: this.gnome.container,
      onClick: () => {
        const lvl = gameStore.stats.minerLevel;
        if (lvl <= 0) return;
        const ore = CONFIG.MINE_MINER_LEVELS[lvl - 1].ore;
        eventBus.emit("sfx", "gnome_voice");
        eventBus.emit("notify", {
          text: `Miner Gnome Lv.${lvl}: mines +${ore} Ore every ${CONFIG.MINE_MINER_CD_SEC}s`,
          tone: "gold",
        });
      },
      tooltip: () => {
        const lvl = gameStore.stats.minerLevel;
        if (lvl <= 0) return null;
        const ore = CONFIG.MINE_MINER_LEVELS[lvl - 1].ore;
        return {
          text: `Miner Gnome (Lv.${lvl})`,
          subtext: `Auto-mines +${ore} Ore every ${CONFIG.MINE_MINER_CD_SEC}s`,
        };
      },
      hoverScale: 1.03,
    });
    this.container.addChild(this.gnome.container);

    // Compact rustic timer badge tucked neatly under the Gnome's boots
    this.gnomeTimer = new RusticTimerBadge({
      accentColor: 0xe8b948,
      compact: true,
    });
    this.gnomeTimer.container.position.set(1435, 888);
    this.container.addChild(this.gnomeTimer.container);

    // Sleek rustic cart-run timer badge centered above the tracks
    this.cartTimer = new RusticTimerBadge({
      accentColor: 0xf2c95c,
    });
    this.cartTimer.container.position.set(GAME_CONSTANTS.width / 2, 468);
    this.cartTimer.container.visible = false;
    this.container.addChild(this.cartTimer.container);

    // Travel pointer
    this.addPointer(75, 360);

    this.subscribe(eventBus.on("mine:changed", () => this.syncMineVisuals()));
    this.subscribe(eventBus.on("state:changed", () => this.syncMineVisuals()));
    this.rebuildCarts();
    this.syncMineVisuals();
  }

  private rebuildCarts(): void {
    const count = gameStore.getActiveCartCount();
    if (count === this.lastCartCount) return;
    this.lastCartCount = count;

    this.cartsLayer.removeChildren();
    this.carts = [];

    const baseBottomY = 724; // 540 + 184
    const cartW = 222;

    for (let i = 0; i < count; i++) {
      const c = new Container();
      const baseX = 435 + i * cartW;
      c.position.set(baseX, baseBottomY);

      const idleSprite = new Sprite(Assets.get("mine_cart"));
      idleSprite.anchor.set(0, 1);

      const goingAnim = createAnimatedSprite("mine_cart_sheet", 0.25);
      goingAnim.anchor.set(0, 1);
      goingAnim.visible = false;

      const returnAnim = createAnimatedSprite("mine_cart_full_sheet", 0.25);
      returnAnim.anchor.set(0, 1);
      returnAnim.visible = false;

      c.addChild(idleSprite, goingAnim, returnAnim);
      this.cartsLayer.addChild(c);
      this.carts.push({ container: c, idleSprite, goingAnim, returnAnim, baseX });
    }
  }

  private syncMineVisuals(): void {
    this.rebuildCarts();

    // Update gnome visibility & sleek radial countdown badge
    const hasGnome = gameStore.stats.minerLevel > 0;
    this.gnome.container.visible = hasGnome;
    this.gnomeTimer.container.visible = hasGnome;
    if (hasGnome) {
      const ore = CONFIG.MINE_MINER_LEVELS[gameStore.stats.minerLevel - 1].ore;
      const cd = CONFIG.MINE_MINER_CD_SEC;
      const rem = Math.max(0, gameStore.mine.minerCountdown);
      const pct = clamp(1 - rem / cd, 0, 1);
      this.gnomeTimer.updateState(`${Math.ceil(rem)}s · +${ore}`, pct);
    }

    // Update cart positions & sprites (mineFront becomes solid rock at worldX = 1500)
    const m = gameStore.mine;
    const travelDist = 1160;
    for (const cart of this.carts) {
      cart.container.x = cart.baseX + m.cartProgress * travelDist;
      const isGoing = m.active && m.phase === "going";
      const isHidden = m.active && m.phase === "mining";
      const isReturning = m.active && m.phase === "returning";

      cart.idleSprite.visible = !m.active;
      cart.goingAnim.visible = isGoing;
      cart.returnAnim.visible = isReturning;
      cart.container.visible = !isHidden;
    }

    // Sleek rustic cart run timer
    if (m.active) {
      this.cartTimer.container.visible = true;
      const remSec = Math.max(0, (m.totalMs - m.elapsedMs) / 1000);
      const pct = m.totalMs > 0 ? clamp(m.elapsedMs / m.totalMs, 0, 1) : 0;
      this.cartTimer.updateState(formatTimer(remSec), pct);
    } else {
      this.cartTimer.container.visible = false;
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.sky.x += 22 * dt;
    if (this.sky.x > GAME_CONSTANTS.width + 60) {
      this.sky.x = -this.sky.width - 40;
    }

    if (this.gnome.container.visible) {
      this.gnome.update(deltaMs);
    }

    // Play rhythmic steel rail rolling clacks ONLY while carts are actively rolling
    const m = gameStore.mine;
    if (m.active && (m.phase === "going" || m.phase === "returning")) {
      const intervalMs = Math.max(150, Math.round(m.travelMs / 10));
      this.cartRollSoundTimer += deltaMs;
      if (this.cartRollSoundTimer >= intervalMs) {
        this.cartRollSoundTimer = 0;
        eventBus.emit("sfx", "cart_tick");
      }
    } else {
      this.cartRollSoundTimer = 0;
    }
  }
}
