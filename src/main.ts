import { Application, Assets, Container, Graphics } from "pixi.js";
import { GAME_CONSTANTS, LOCATIONS, THEME } from "./constants";
import { eventBus } from "./core";
import { fitToScreen } from "./functions";
import { ALL_ASSETS_MANIFEST } from "./manifests";
import { SceneManager } from "./scenes";
import { gameStore } from "./systems";
import {
  CurtainTransition,
  FloatingTextLayer,
  HudOverlay,
  ModalManager,
  NotificationBanner,
  TooltipLayer,
} from "./ui";

const app = new Application();
const worldContainer = new Container();

const mountEl = document.getElementById("app");
const loadingScreen = document.getElementById("loading-screen");
const loadingBar = document.getElementById("loading-bar-fill");
const loadingText = document.getElementById("loading-text");

function handleResize(): void {
  fitToScreen({
    container: worldContainer,
    designWidth: GAME_CONSTANTS.width,
    designHeight: GAME_CONSTANTS.height,
    padding: 0.985,
  });
}

async function startGame(): Promise<void> {
  Assets.addBundle("game", ALL_ASSETS_MANIFEST);

  try {
    await Assets.loadBundle("game", (progress) => {
      const pct = Math.round(progress * 100);
      if (loadingBar) loadingBar.style.width = `${pct}%`;
      if (loadingText) loadingText.textContent = `Loading world assets... ${pct}%`;
    });

    await app.init({
      resizeTo: window,
      resolution: Math.max(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      backgroundColor: THEME.bgDark,
      antialias: true,
    });

    mountEl?.appendChild(app.canvas);
    globalThis.__PIXI_APP__ = app;

    // Mask world to exact 1830x920 design bounds so clouds/birds/carts stay inside frame
    const worldMask = new Graphics()
      .roundRect(0, 0, GAME_CONSTANTS.width, GAME_CONSTANTS.height, 8)
      .fill(0xffffff);
    worldContainer.addChild(worldMask);
    worldContainer.mask = worldMask;

    // Subtle golden outer border around viewport
    const frameBorder = new Graphics()
      .roundRect(0, 0, GAME_CONSTANTS.width, GAME_CONSTANTS.height, 8)
      .stroke({ color: 0x5c3e18, width: 3 });

    // Load persisted game progress
    gameStore.load();

    // Instantiate core UI & Scene layers
    const curtain = new CurtainTransition();
    const sceneManager = new SceneManager(curtain);
    const floatingText = new FloatingTextLayer();
    const hud = new HudOverlay();
    const modalManager = new ModalManager();
    const tooltipLayer = new TooltipLayer();
    const notifications = new NotificationBanner();

    worldContainer.addChild(
      sceneManager.container,
      floatingText.container,
      hud.container,
      modalManager.container,
      tooltipLayer.container,
      notifications.container,
      frameBorder,
      curtain.container
    );

    app.stage.addChild(worldContainer);

    // Mount initial scene
    sceneManager.mountScene("home");

    // Responsive fit-to-screen
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    handleResize();

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (curtain.isRunning()) return;

      if (e.code === "Escape") {
        if (modalManager.isOpen()) {
          modalManager.close();
        } else {
          hud.toggleInventory(false);
        }
        return;
      }

      if (e.code === "KeyI" && !modalManager.isOpen()) {
        hud.toggleInventory();
        return;
      }

      if (e.code === "KeyM" && !modalManager.isOpen()) {
        eventBus.emit("modal:open", { type: "teleports" });
        return;
      }

      if (e.code === "Space" && !modalManager.isOpen()) {
        e.preventDefault();
        sceneManager.handleSpaceKey();
        return;
      }

      if (!modalManager.isOpen()) {
        const digitMatch = /^Digit([1-5])$/.exec(e.code);
        if (digitMatch) {
          const idx = Number(digitMatch[1]) - 1;
          const loc = LOCATIONS[idx];
          if (loc) {
            eventBus.emit("scene:request", loc.id);
          }
        }
      }
    });

    // Main PixiJS v8 Ticker loop (clamped deltaMS for tab-switch safety)
    app.ticker.maxFPS = 60;
    app.ticker.add((ticker) => {
      const dtMs = Math.min(ticker.deltaMS, 100);
      gameStore.update(dtMs);
      sceneManager.update(dtMs);
      hud.update(dtMs);
      floatingText.update(dtMs);
      notifications.update(dtMs);
      curtain.update(dtMs);
    });

    // Fade out loading screen
    if (loadingScreen) {
      loadingScreen.classList.add("hidden");
      setTimeout(() => loadingScreen.remove(), 400);
    }
  } catch (err) {
    console.error("Failed to start Survival Game:", err);
    if (loadingText) {
      loadingText.textContent = "Failed to load game assets. Please refresh.";
    }
  }
}

void startGame();
