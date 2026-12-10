import { Container, Graphics, Text } from "pixi.js";
import { THEME } from "../constants";
import { TEXT_RESOLUTION } from "../ui";

interface SmokePuff {
  g: Graphics;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
}

/**
 * Cozy lakeside Fisherman's Hut drawn in the exact soft flat-gouache style of
 * homeItems/trees.png, with brick chimney, puffing smoke, draped fishing net,
 * hanging cork buoys, wooden fish sign, and tucked pine-teal bushes.
 * Origin (0, 0) is at the bottom-center of the hut.
 */
export class FishermanHutVisual {
  public readonly container = new Container();
  private smokeLayer = new Container();
  private smokePuffs: SmokePuff[] = [];
  private smokeTimer = 0;

  constructor(animateSmoke = true) {
    // 1. Soft ground shadow on meadow grass
    const shadow = new Graphics();
    shadow.ellipse(4, 4, 156, 24).fill({ color: 0x3b4d1f, alpha: 0.32 });
    this.container.addChild(shadow);

    // Smoke layer behind roof peak
    this.container.addChild(this.smokeLayer);

    const g = new Graphics();

    // 2. Chimney behind roof
    g.roundRect(46, -242, 30, 62, 4).fill(0x9e4b2b);
    g.roundRect(42, -248, 38, 11, 3.5).fill(0x7d391f);
    // Little brick flecks
    g.roundRect(52, -226, 9, 4, 1.5).fill(0xb8623d);
    g.roundRect(61, -214, 8, 4, 1.5).fill(0xb8623d);

    // 3. Main cottage body (warm cream plaster & timber planks matching trees.png house)
    // Stone foundation
    g.roundRect(-130, -14, 256, 16, 6).fill(0x70685d);
    // Main left-front cream wall
    g.poly([-126, -12, -126, -138, -28, -220, 48, -138, 48, -12]).fill(0xffebc2);
    // Right side extension (wooden boathouse annex)
    g.roundRect(44, -138, 80, 126, 4).fill(0xf5dca8);
    // Subtle plaster bricks on front wall (just like Home house!)
    g.roundRect(-108, -42, 16, 6, 3).fill(0xedd09d);
    g.roundRect(-94, -32, 12, 5, 2.5).fill(0xedd09d);
    g.roundRect(14, -110, 14, 5.5, 2.5).fill(0xedd09d);
    // Vertical wood siding lines on side annex
    for (let x = 58; x <= 114; x += 14) {
      g.moveTo(x, -132).lineTo(x, -14).stroke({ color: 0xd9b980, width: 1.5 });
    }

    // 4. Sloped rounded warm sienna roof (matching Home house roof!)
    // Back/right roof slope
    g.poly([-28, -224, 122, -206, 144, -126, 42, -126]).fill(0x9c521b);
    // Roof shingle highlight dashes (exact trees.png detail!)
    g.moveTo(52, -182).lineTo(56, -172).stroke({ color: 0xc97b34, width: 2.5 });
    g.moveTo(62, -180).lineTo(66, -170).stroke({ color: 0xc97b34, width: 2.5 });
    g.moveTo(92, -162).lineTo(96, -152).stroke({ color: 0xc97b34, width: 2.5 });
    g.moveTo(116, -148).lineTo(120, -138).stroke({ color: 0xc97b34, width: 2.5 });

    // Front gable roof overhang (thick rounded warm timber)
    g.moveTo(-142, -122)
      .lineTo(-28, -228)
      .lineTo(58, -124)
      .stroke({ color: 0xab5c20, width: 22, cap: "round", join: "round" });
    g.moveTo(-140, -124)
      .lineTo(-28, -228)
      .lineTo(56, -126)
      .stroke({ color: 0x914a16, width: 4, cap: "round", join: "round" });

    // 5. Cozy paned window with warm interior glow
    g.roundRect(-102, -108, 42, 46, 5).fill(0x995520);
    g.roundRect(-97, -103, 32, 36, 3).fill(0xffdc96);
    g.moveTo(-81, -103).lineTo(-81, -67).stroke({ color: 0x995520, width: 3.5 });
    g.moveTo(-97, -85).lineTo(-65, -85).stroke({ color: 0x995520, width: 3.5 });
    // Sill
    g.roundRect(-106, -63, 50, 7, 3).fill(0x7d4316);

    // 6. Rustic plank wooden door & steps
    g.roundRect(-36, -102, 46, 90, 4).fill(0x8c4c1b);
    for (let dy = -86; dy <= -26; dy += 16) {
      g.moveTo(-34, dy).lineTo(8, dy).stroke({ color: 0x6b3812, width: 1.8 });
    }
    // Doorknob
    g.circle(0, -56, 3.2).fill(0xffe7a8);
    // Wooden doorstep
    g.roundRect(-42, -12, 58, 9, 3).fill(0x5e3819);
    g.roundRect(-46, -4, 66, 8, 3).fill(0x4d2d14);

    // 7. Little wooden fish emblem hanging above the door!
    g.ellipse(-13, -126, 18, 8).fill(0x588d94);
    g.poly([-29, -126, -38, -133, -36, -126, -38, -119]).fill(0x48777d);
    g.circle(-2, -127, 2).fill(0xfff0c4);

    // 8. Draped fishing net & hanging red-and-cream buoys on the right boathouse wall
    for (let i = 0; i < 4; i++) {
      const ny = -108 + i * 16;
      g.moveTo(52, ny)
        .quadraticCurveTo(85, ny + 14, 118, ny + 2)
        .stroke({ color: 0x876b4a, width: 1.6, alpha: 0.78 });
    }
    for (let i = 0; i < 4; i++) {
      const nx = 60 + i * 16;
      g.moveTo(nx, -110)
        .quadraticCurveTo(nx + 4, -76, nx - 2, -46)
        .stroke({ color: 0x876b4a, width: 1.5, alpha: 0.72 });
    }
    // Two cute cork/painted buoys hanging on rope
    g.moveTo(64, -122).lineTo(64, -104).stroke({ color: 0x6e4720, width: 2 });
    g.circle(64, -97, 8).fill(0xc94d32);
    g.rect(56, -99, 16, 4).fill(0xfaf0d7);

    g.moveTo(106, -122).lineTo(106, -96).stroke({ color: 0x6e4720, width: 2 });
    g.circle(106, -89, 7).fill(0x4f8c94);
    g.rect(99, -91, 14, 3.5).fill(0xfaf0d7);

    // 9. Dark pine-teal storybook bushes tucked at both corners (exact trees.png / farm.jpg style!)
    // Left bush
    g.ellipse(-122, -12, 34, 24).fill(0x112e28);
    g.moveTo(-136, 4).lineTo(-142, -18).stroke({ color: 0x245448, width: 2, alpha: 0.7 });
    g.moveTo(-122, 4).lineTo(-122, -26).stroke({ color: 0x245448, width: 2, alpha: 0.7 });
    g.moveTo(-108, 4).lineTo(-102, -18).stroke({ color: 0x245448, width: 2, alpha: 0.7 });

    // Right bush
    g.ellipse(122, -10, 32, 22).fill(0x112e28);
    g.moveTo(110, 4).lineTo(106, -16).stroke({ color: 0x245448, width: 2, alpha: 0.7 });
    g.moveTo(124, 4).lineTo(126, -24).stroke({ color: 0x245448, width: 2, alpha: 0.7 });
    g.moveTo(136, 4).lineTo(142, -14).stroke({ color: 0x245448, width: 2, alpha: 0.7 });

    this.container.addChild(g);

    if (!animateSmoke) {
      // Static preview puff for World Map thumbnails
      const staticSmoke = new Graphics();
      staticSmoke.circle(64, -264, 9).fill({ color: 0xfff8e6, alpha: 0.55 });
      staticSmoke.circle(74, -280, 12).fill({ color: 0xfff8e6, alpha: 0.35 });
      this.smokeLayer.addChild(staticSmoke);
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.smokeTimer += deltaMs;
    if (this.smokeTimer >= 620) {
      this.smokeTimer = 0;
      const puff = new Graphics();
      puff.circle(0, 0, 7 + Math.random() * 5).fill({ color: 0xfff7e3, alpha: 0.45 });
      puff.position.set(60 + (Math.random() - 0.5) * 8, -252);
      this.smokeLayer.addChild(puff);
      this.smokePuffs.push({
        g: puff,
        age: 0,
        maxAge: 2600 + Math.random() * 700,
        vx: 10 + Math.random() * 10,
        vy: -22 - Math.random() * 10,
      });
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += deltaMs;
      const t = p.age / p.maxAge;
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      p.g.scale.set(1 + t * 1.8);
      p.g.alpha = Math.max(0, 0.48 * (1 - t));
      if (t >= 1) {
        this.smokeLayer.removeChild(p.g);
        p.g.destroy();
        this.smokePuffs.splice(i, 1);
      }
    }
  }
}

/**
 * Interactive wooden Tackle Box with bamboo fishing rods, bobbers, bait tin,
 * and coiled rope sitting right on the wooden pier. Clicking it starts the
 * manual fishing mini-game (just like clicking the mine cart in the Mine).
 * Origin (0, 0) is at the bottom-center of the tackle box on the pier planks.
 */
export class TackleBoxVisual {
  public readonly container = new Container();
  private glowRing = new Graphics();
  private hoverAlpha = 0;
  private hovered = false;

  constructor() {
    // Subtle warm golden hover halo beneath the tackle box
    this.glowRing
      .ellipse(4, -10, 74, 24)
      .fill({ color: 0xffe082, alpha: 0.28 })
      .stroke({ color: 0xffe28a, width: 2.5, alpha: 0.85 });
    this.glowRing.alpha = 0;
    this.container.addChild(this.glowRing);

    const g = new Graphics();

    // Pier shadow
    g.ellipse(4, 2, 64, 13).fill({ color: 0x45240e, alpha: 0.38 });

    // Two bamboo fishing rods leaning gracefully out behind the tackle box
    // Rod 1 (longer, leaning right-up)
    g.moveTo(-26, -8)
      .quadraticCurveTo(18, -74, 62, -138)
      .stroke({ color: 0x996528, width: 5.5, cap: "round" });
    g.moveTo(-24, -10)
      .quadraticCurveTo(18, -74, 62, -138)
      .stroke({ color: 0xc99342, width: 2, cap: "round" });
    // Dangling fishing line & tiny red bobber from Rod 1 tip
    g.moveTo(62, -138).lineTo(66, -88).stroke({ color: 0xf7ecd2, width: 1.4, alpha: 0.85 });
    g.circle(66, -84, 5).fill(0xf7ecd2);
    g.moveTo(61, -84).arc(66, -84, 5, Math.PI, Math.PI * 2).closePath().fill(0xc94a32);

    // Rod 2 (shorter, leaning left-up)
    g.moveTo(24, -10)
      .quadraticCurveTo(-8, -68, -44, -118)
      .stroke({ color: 0x855520, width: 4.8, cap: "round" });
    g.moveTo(-44, -118).lineTo(-47, -76).stroke({ color: 0xf7ecd2, width: 1.3, alpha: 0.8 });
    g.circle(-47, -73, 4).fill(0x5da4b0);

    // Coiled rope sitting beside the box on the right
    g.ellipse(46, -6, 15, 7).fill(0xc49c62);
    g.ellipse(46, -11, 13, 6).fill(0xd6b176);
    g.ellipse(46, -15, 10, 4.5).fill(0xc49c62);
    g.ellipse(46, -15, 5, 2.2).fill(0x7d582c);

    // Open wooden tackle box lid propped behind the chest
    g.poly([-44, -44, 34, -44, 28, -76, -38, -76]).fill(0x754119);
    g.poly([-39, -47, 29, -47, 25, -71, -35, -71]).fill(0x5c3213);
    // Compartments inside lid with colorful lures & bobbers
    g.circle(-20, -58, 5.5).fill(0xc94a32);
    g.circle(-20, -56, 3.5).fill(0xfaf0d7);
    g.ellipse(0, -58, 9, 4).fill(0x69b06e);
    g.circle(18, -58, 4.5).fill(0xe8be56);

    // Main rustic wooden tackle box chest
    g.roundRect(-44, -46, 78, 46, 6).fill(0x8f5222);
    // Plank shading & wood grain
    g.roundRect(-42, -44, 74, 14, 4).fill(0xa3612c);
    g.moveTo(-42, -30).lineTo(32, -30).stroke({ color: 0x693914, width: 2 });
    g.moveTo(-42, -16).lineTo(32, -16).stroke({ color: 0x693914, width: 1.8 });
    // Iron corner straps & brass latch
    g.roundRect(-44, -46, 8, 46, 3).fill(0x4a4540);
    g.roundRect(26, -46, 8, 46, 3).fill(0x4a4540);
    g.roundRect(-10, -48, 12, 12, 3).fill(0xd9a838);
    g.circle(-4, -42, 2.2).fill(0x4a2c12);

    // Little bait tin sitting in front-left of the tackle box
    g.roundRect(-64, -22, 22, 22, 4).fill(0x607c80);
    g.ellipse(-53, -22, 11, 3.5).fill(0x89a8ad);
    g.roundRect(-61, -15, 16, 9, 2).fill(0xf2e1bc);
    // Tiny worm/fish doodle on bait tin label
    g.moveTo(-58, -11).quadraticCurveTo(-53, -14, -48, -10).stroke({ color: 0xb85230, width: 2 });

    this.container.addChild(g);
  }

  public setHovered(hovered: boolean): void {
    this.hovered = hovered;
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    const target = this.hovered ? 1 : 0;
    this.hoverAlpha += (target - this.hoverAlpha) * Math.min(1, dt * 10);
    this.glowRing.alpha = this.hoverAlpha;
  }
}

/**
 * Small weathered wooden stool + bucket + rustic "Hire Fisherman" wooden sign
 * shown on the outer pier before the player hires the Fisherman in Blueprints.
 */
export class EmptyPierSpotVisual {
  public readonly container = new Container();

  constructor() {
    const g = new Graphics();

    // Shadow
    g.ellipse(0, 2, 46, 10).fill({ color: 0x45240e, alpha: 0.34 });

    // Little three-legged wooden fishing stool
    g.moveTo(-14, -24).lineTo(-20, 0).stroke({ color: 0x6b3b17, width: 5, cap: "round" });
    g.moveTo(14, -24).lineTo(20, 0).stroke({ color: 0x6b3b17, width: 5, cap: "round" });
    g.moveTo(0, -24).lineTo(0, 2).stroke({ color: 0x572e11, width: 4.5, cap: "round" });
    g.ellipse(0, -26, 22, 7).fill(0x9c5e2b);
    g.ellipse(0, -28, 20, 5.5).fill(0xb37139);

    // Empty overturned wooden bucket next to stool
    g.poly([24, -22, 44, -22, 48, 0, 20, 0]).fill(0x7d4c24);
    g.moveTo(22, -14).lineTo(46, -14).stroke({ color: 0x4a4540, width: 2.5 });
    g.moveTo(21, -5).lineTo(47, -5).stroke({ color: 0x4a4540, width: 2.5 });

    // Small rustic hanging wooden plaque
    g.roundRect(-52, -74, 112, 32, 7).fill({ color: 0x3b2210, alpha: 0.92 });
    g.roundRect(-52, -74, 112, 32, 7).stroke({ color: 0xb88635, width: 1.6 });

    const label = new Text({
      text: "Hire Fisherman",
      style: {
        fontFamily: THEME.fontFamily,
        fontSize: 13,
        fontWeight: "bold",
        fill: "#f4d998",
      },
    });
    label.resolution = TEXT_RESOLUTION;
    label.anchor.set(0.5);
    label.position.set(4, -58);

    this.container.addChild(g, label);
  }
}

