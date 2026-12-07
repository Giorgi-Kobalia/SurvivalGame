import { AnimatedSprite, Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { CONFIG, GAME_CONSTANTS, THEME } from "../constants";
import { eventBus } from "../core";
import { createAnimatedSprite, formatTimer, makeInteractive } from "../functions";
import { gameStore } from "../systems";
import { drawPanel } from "../ui";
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

  private gnomeContainer = new Container();
  private gnomeTimerText: Text;

  private timerContainer = new Container();
  private timerBg = new Graphics();
  private timerProgress = new Graphics();
  private timerText: Text;

  private lastCartCount = -1;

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
            text: "⛏️ Carts Mining...",
            subtext: `${formatTimer(rem)} remaining`,
          };
        }
        return {
          text: `🚃 Send ${lvl.carts} Ore Cart${lvl.carts > 1 ? "s" : ""}`,
          subtext: `Costs ${CONFIG.ENERGY_COST_MINING} ⚡ · Yields ${lvl.oreMin}–${lvl.oreMax} Ore`,
        };
      },
      hoverScale: 1,
    });
    this.container.addChild(this.cartHitArea);

    // Gnome auto-miner visual
    this.gnomeTimerText = new Text({
      text: "10s",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 17,
        fontWeight: "bold",
        fill: THEME.goldHex,
      },
    });
    this.gnomeTimerText.resolution = 2;
    this.buildGnome();
    this.container.addChild(this.gnomeContainer);

    // Mine countdown timer badge
    this.timerText = new Text({
      text: "",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 28,
        fontWeight: "bold",
        fill: THEME.goldHex,
        letterSpacing: 2,
      },
    });
    this.timerText.resolution = 2;
    this.timerText.anchor.set(0.5, 0);
    this.timerText.position.set(100, 8);

    this.timerContainer.addChild(this.timerBg, this.timerProgress, this.timerText);
    this.timerContainer.position.set(GAME_CONSTANTS.width / 2 - 100, 446);
    this.timerContainer.visible = false;
    this.container.addChild(this.timerContainer);

    // Travel pointer
    this.addPointer(75, 360);

    this.subscribe(eventBus.on("mine:changed", () => this.syncMineVisuals()));
    this.subscribe(eventBus.on("state:changed", () => this.syncMineVisuals()));
    this.rebuildCarts();
    this.syncMineVisuals();
  }

  private buildGnome(): void {
    this.gnomeContainer.position.set(200, 326);

    const pillBg = new Graphics();
    drawPanel(pillBg, 96, 30, 8, 0x180e05, THEME.goldBorder, 1.6, 0.92);
    this.gnomeTimerText.anchor.set(0.5);
    this.gnomeTimerText.position.set(48, 15);

    const gnomeCart = createAnimatedSprite("mine_cart_full_sheet", 0.14);
    const sc = 84 / gnomeCart.texture.width;
    gnomeCart.scale.set(sc);
    gnomeCart.position.set(6, 36);

    this.gnomeContainer.addChild(pillBg, this.gnomeTimerText, gnomeCart);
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

    // Update gnome visibility & countdown
    const hasGnome = gameStore.stats.minerLevel > 0;
    this.gnomeContainer.visible = hasGnome;
    if (hasGnome) {
      const ore = CONFIG.MINE_MINER_LEVELS[gameStore.stats.minerLevel - 1].ore;
      this.gnomeTimerText.text = `⛏️ ${Math.ceil(gameStore.mine.minerCountdown)}s (+${ore})`;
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

    // Timer badge
    if (m.active) {
      this.timerContainer.visible = true;
      drawPanel(this.timerBg, 200, 62, 10, THEME.panelDark, THEME.goldBorder, 2, 0.95);
      const remSec = Math.max(0, (m.totalMs - m.elapsedMs) / 1000);
      this.timerText.text = formatTimer(remSec);

      const pct = m.totalMs > 0 ? Math.min(1, m.elapsedMs / m.totalMs) : 0;
      this.timerProgress.clear();
      this.timerProgress.roundRect(14, 46, 172, 8, 4).fill(0x120903);
      this.timerProgress.roundRect(14, 46, 172 * pct, 8, 4).fill(0xf4d060);
    } else {
      this.timerContainer.visible = false;
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.sky.x += 22 * dt;
    if (this.sky.x > GAME_CONSTANTS.width + 60) {
      this.sky.x = -this.sky.width - 40;
    }
  }
}
