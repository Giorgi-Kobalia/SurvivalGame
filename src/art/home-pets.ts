import { Container, Graphics } from "pixi.js";

// ==================== PLAYFUL VILLAGE DOG ====================

class DogVisual {
  public readonly container = new Container();
  private flipGroup = new Container();
  private bodyGroup = new Container();
  private headGroup = new Container();
  private tailGroup = new Container();
  private earFront = new Container();
  private backLegFar = new Container();
  private backLegNear = new Container();
  private frontLegFar = new Container();
  private frontLegNear = new Container();

  private clock = 0;

  constructor() {
    // Ground shadow
    const shadow = new Graphics();
    shadow.ellipse(0, 2, 30, 8).fill({ color: 0x3b4d1f, alpha: 0.3 });
    this.container.addChild(shadow, this.flipGroup);

    // Legs (drawn from hip/shoulder y = -2 down to paw y = +18 so paws sit right on ground y = 0!)
    const makeLeg = (color: number, pawColor: number) => {
      const c = new Container();
      const g = new Graphics();
      g.roundRect(-4, -2, 8, 19, 4).fill(color);
      g.ellipse(1.5, 17, 5.5, 3.2).fill(pawColor);
      c.addChild(g);
      return c;
    };

    // Properly anchored at lower hips & shoulders under the belly (NOT at the top of the back!)
    this.backLegFar = makeLeg(0xb57b2d, 0xe3d1ae);
    this.backLegFar.position.set(-12, 1);
    this.frontLegFar = makeLeg(0xb57b2d, 0xe3d1ae);
    this.frontLegFar.position.set(14, 1);

    this.backLegNear = makeLeg(0xd99b43, 0xf7e8c8);
    this.backLegNear.position.set(-16, 2);
    this.frontLegNear = makeLeg(0xd99b43, 0xf7e8c8);
    this.frontLegNear.position.set(10, 2);

    // Body group (lifted 20px so paws at y=+20 touch ground y=0 cleanly!)
    this.bodyGroup.position.set(0, -20);

    // Wagging fluffy tail (behind rump)
    this.tailGroup.position.set(-20, -9);
    const tailG = new Graphics();
    tailG
      .moveTo(0, 0)
      .quadraticCurveTo(-13, -6, -15, -18)
      .stroke({ color: 0xc98a34, width: 7.5, cap: "round" });
    tailG
      .moveTo(-11, -12)
      .lineTo(-15, -19)
      .stroke({ color: 0xf7e8c8, width: 5, cap: "round" });
    this.tailGroup.addChild(tailG);
    this.bodyGroup.addChild(this.tailGroup);

    // Far legs behind torso
    this.bodyGroup.addChild(this.backLegFar, this.frontLegFar);

    // Plump golden-honey puppy torso + cream belly + terracotta neckerchief
    const torso = new Graphics();
    torso.roundRect(-22, -16, 44, 22, 11).fill(0xd99b43);
    // Warm cream chest & underside
    torso.ellipse(4, 1, 17, 6.5).fill(0xf7e8c8);
    // Cute brown spot on back
    torso.ellipse(-7, -10, 8.5, 5).fill(0xb87a2c);
    // Red village bandana & tiny brass tag
    torso.poly([12, -14, 22, -10, 17, 3, 10, -4]).fill(0xc2542d);
    torso.circle(19, -1, 2.8).fill(0xf2c95c);
    this.bodyGroup.addChild(torso);

    // Near legs in front of torso
    this.bodyGroup.addChild(this.backLegNear, this.frontLegNear);

    // Head group (joined smoothly to front neck/shoulders)
    this.headGroup.position.set(19, -13);
    const head = new Graphics();
    // Back ear
    head.ellipse(-2, -13, 5.5, 9).fill(0x7a421b);
    // Main round puppy head
    head.ellipse(2, -7, 13.5, 12.5).fill(0xd99b43);
    // Cream snout/muzzle
    head.ellipse(12, -4, 8.5, 6).fill(0xf7e8c8);
    // Dark brown button nose & happy mouth
    head.ellipse(18.5, -6, 3.6, 2.8).fill(0x472814);
    head
      .moveTo(12, -1.5)
      .quadraticCurveTo(15, 1.5, 17.5, -1.5)
      .stroke({ color: 0x5c341a, width: 1.6, cap: "round" });
    // Little pink happy tongue peeking when playing
    head.ellipse(14.5, 1.2, 2.6, 3.2).fill(0xeb8478);
    // Bright dark eye + warm eyebrow dot
    head.circle(7, -10.5, 2.5).fill(0x3a2010);
    head.circle(7.8, -11.3, 0.9).fill(0xffffff);
    head.ellipse(6, -15.5, 2.5, 1.4).fill(0xf7e8c8);

    // Floppy front chestnut ear (pivots so it bounces while running!)
    this.earFront.position.set(-4, -12);
    const earG = new Graphics();
    earG.ellipse(-2, 7, 6.2, 10).fill(0x8c5024);
    this.earFront.addChild(earG);

    this.headGroup.addChild(head, this.earFront);
    this.bodyGroup.addChild(this.headGroup);
    this.flipGroup.addChild(this.bodyGroup);
  }

  public setFacing(dir: 1 | -1): void {
    this.flipGroup.scale.x = dir;
  }

  public update(
    deltaMs: number,
    mode: "run" | "bow" | "idle",
    extraHop = 0
  ): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    // Tail always wags happily (faster when running or play-bowing!)
    const wagSpeed = mode === "idle" ? 9 : 18;
    const wagAmp = mode === "idle" ? 0.25 : 0.48;
    this.tailGroup.rotation = Math.sin(this.clock * wagSpeed) * wagAmp;

    if (mode === "run") {
      const cycle = this.clock * 11.5;
      const bound = Math.sin(cycle);
      const lift = Math.max(0, Math.cos(cycle)) * 7;

      this.bodyGroup.y = -20 - lift - extraHop;
      this.bodyGroup.rotation = bound * 0.14;
      this.frontLegNear.rotation = -bound * 0.65;
      this.frontLegFar.rotation = -Math.sin(cycle + 0.5) * 0.65;
      this.backLegNear.rotation = bound * 0.65;
      this.backLegFar.rotation = Math.sin(cycle + 0.5) * 0.65;
      this.headGroup.rotation = -bound * 0.08;
      this.earFront.rotation = 0.25 + Math.max(0, bound) * 0.45;
    } else if (mode === "bow") {
      // Adorable playful bow: chest low, rump high, tail wagging wildly!
      const bounce = Math.sin(this.clock * 8) * 2;
      this.bodyGroup.y = -16 + bounce - extraHop;
      this.bodyGroup.rotation = 0.22;
      this.frontLegNear.rotation = -0.6;
      this.frontLegFar.rotation = -0.5;
      this.backLegNear.rotation = -0.15;
      this.backLegFar.rotation = -0.1;
      this.headGroup.rotation = -0.26 + Math.sin(this.clock * 6) * 0.06;
      this.earFront.rotation = 0.2 + Math.sin(this.clock * 9) * 0.15;
    } else {
      const breath = Math.sin(this.clock * 3) * 1.2;
      this.bodyGroup.y = -20 + breath - extraHop;
      this.bodyGroup.rotation = 0;
      this.frontLegNear.rotation *= 0.85;
      this.frontLegFar.rotation *= 0.85;
      this.backLegNear.rotation *= 0.85;
      this.backLegFar.rotation *= 0.85;
      this.headGroup.rotation = Math.sin(this.clock * 2.1) * 0.06;
      this.earFront.rotation = 0.06 + Math.sin(this.clock * 2.6) * 0.06;
    }
  }
}

// ==================== PLAYFUL GINGER VILLAGE CAT ====================

class CatVisual {
  public readonly container = new Container();
  private flipGroup = new Container();
  private bodyGroup = new Container();
  private headGroup = new Container();
  private tailGroup = new Container();
  private pawBatting = new Container();
  private backLegFar = new Container();
  private backLegNear = new Container();
  private frontLegFar = new Container();

  private clock = 1.4;

  constructor() {
    // Ground shadow
    const shadow = new Graphics();
    shadow.ellipse(0, 2, 23, 6.5).fill({ color: 0x3b4d1f, alpha: 0.28 });
    this.container.addChild(shadow, this.flipGroup);

    const makePaw = (color: number, sockColor: number) => {
      const c = new Container();
      const g = new Graphics();
      g.roundRect(-3.2, -2, 6.4, 16, 3.2).fill(color);
      g.ellipse(1, 14.5, 4.2, 2.6).fill(sockColor);
      c.addChild(g);
      return c;
    };

    // Properly anchored at lower hips & shoulders under the cat's belly!
    this.backLegFar = makePaw(0xb85e2a, 0xebdbb8);
    this.backLegFar.position.set(-9, 1);
    this.frontLegFar = makePaw(0xb85e2a, 0xebdbb8);
    this.frontLegFar.position.set(11, 1);
    this.backLegNear = makePaw(0xd67438, 0xfaecc8);
    this.backLegNear.position.set(-13, 2);

    this.pawBatting = makePaw(0xd67438, 0xfaecc8);
    this.pawBatting.position.set(8, 2);

    this.bodyGroup.position.set(0, -17);

    // Expressive tall curved cat tail
    this.tailGroup.position.set(-16, -8);
    const tailG = new Graphics();
    tailG
      .moveTo(0, 0)
      .quadraticCurveTo(-14, -8, -11, -24)
      .quadraticCurveTo(-9, -31, -3, -29)
      .stroke({ color: 0xd67438, width: 5.5, cap: "round" });
    tailG
      .moveTo(-8, -28)
      .lineTo(-3, -29)
      .stroke({ color: 0xfaecc8, width: 4.2, cap: "round" });
    this.tailGroup.addChild(tailG);
    this.bodyGroup.addChild(this.tailGroup, this.backLegFar, this.frontLegFar);

    // Sleek ginger tabby torso
    const torso = new Graphics();
    torso.roundRect(-17, -14, 34, 18, 9).fill(0xd67438);
    // Warm cream chest & belly
    torso.ellipse(4, 1, 12, 5).fill(0xfaecc8);
    // Soft tabby stripes on back
    torso.moveTo(-7, -13).lineTo(-5, -5).stroke({ color: 0xab4e1f, width: 2.5, cap: "round" });
    torso.moveTo(-1, -13).lineTo(1, -5).stroke({ color: 0xab4e1f, width: 2.5, cap: "round" });
    torso.moveTo(5, -13).lineTo(6, -6).stroke({ color: 0xab4e1f, width: 2.2, cap: "round" });
    this.bodyGroup.addChild(torso, this.backLegNear, this.pawBatting);

    // Cute kitty head joined smoothly to front neck/shoulders
    this.headGroup.position.set(15, -11);
    const head = new Graphics();
    // Pointed cat ears
    head.poly([-7, -10, -10, -22, 0, -14]).fill(0xb85e2a);
    head.poly([2, -12, 8, -22, 11, -10]).fill(0xd67438);
    head.poly([4, -13, 8, -19, 9.5, -12]).fill(0xf2a58c);
    // Round ginger head & cream cheeks
    head.ellipse(1, -6, 11, 9.5).fill(0xd67438);
    head.ellipse(6, -3, 6.5, 4.5).fill(0xfaecc8);
    // Tabby forehead marks
    head.moveTo(-1, -14).lineTo(0, -10).stroke({ color: 0xab4e1f, width: 1.8, cap: "round" });
    head.moveTo(3, -14).lineTo(3, -10).stroke({ color: 0xab4e1f, width: 1.8, cap: "round" });
    // Bright eyes & tiny pink nose
    head.ellipse(6.5, -7.5, 2.2, 2.6).fill(0x3a2010);
    head.circle(7.2, -8.3, 0.85).fill(0xffffff);
    head.poly([10, -4.5, 13, -4.5, 11.5, -2.5]).fill(0xeb8478);
    // Delicate whiskers
    head.moveTo(10, -3).lineTo(16, -4).stroke({ color: 0xf7ecd2, width: 1, alpha: 0.8 });
    head.moveTo(10, -1.5).lineTo(16, -0.5).stroke({ color: 0xf7ecd2, width: 1, alpha: 0.8 });

    this.headGroup.addChild(head);
    this.bodyGroup.addChild(this.headGroup);
    this.flipGroup.addChild(this.bodyGroup);
  }

  public setFacing(dir: 1 | -1): void {
    this.flipGroup.scale.x = dir;
  }

  public update(
    deltaMs: number,
    mode: "scamper" | "bat" | "idle",
    extraHop = 0
  ): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    // Swishing curved tail
    this.tailGroup.rotation = Math.sin(this.clock * (mode === "scamper" ? 11 : 4.5)) * 0.28;

    if (mode === "scamper") {
      const cycle = this.clock * 13.5;
      const stride = Math.sin(cycle);
      const lift = Math.max(0, Math.cos(cycle)) * 6.5;

      this.bodyGroup.y = -17 - lift - extraHop;
      this.bodyGroup.rotation = stride * 0.12;
      this.pawBatting.rotation = -stride * 0.65;
      this.frontLegFar.rotation = -Math.sin(cycle + 0.45) * 0.65;
      this.backLegNear.rotation = stride * 0.65;
      this.backLegFar.rotation = Math.sin(cycle + 0.45) * 0.65;
      this.headGroup.rotation = -stride * 0.06;
    } else if (mode === "bat") {
      // Playful paw-batting at the yarn ball!
      const batSwing = Math.sin(this.clock * 11);
      this.bodyGroup.y = -15 - extraHop;
      this.bodyGroup.rotation = 0.1;
      this.pawBatting.rotation = -0.95 + batSwing * 0.55;
      this.frontLegFar.rotation = 0.08;
      this.backLegNear.rotation = -0.15;
      this.backLegFar.rotation = -0.1;
      this.headGroup.rotation = 0.08 + batSwing * 0.05;
    } else {
      this.bodyGroup.y = -17 + Math.sin(this.clock * 2.8) * 1.1 - extraHop;
      this.bodyGroup.rotation = 0;
      this.pawBatting.rotation *= 0.85;
      this.frontLegFar.rotation *= 0.85;
      this.backLegNear.rotation *= 0.85;
      this.backLegFar.rotation *= 0.85;
      this.headGroup.rotation = Math.sin(this.clock * 2) * 0.06;
    }
  }
}

// ==================== PLAYFUL YARD CHOREOGRAPHY ====================

interface FloatingHeart {
  g: Graphics;
  age: number;
  maxAge: number;
  startY: number;
}

/**
 * Playful storybook Dog & Cat chasing a rolling terracotta yarn ball across
 * the sunny front lawn of Home! Clicking them triggers a joyful hop + hearts.
 */
export class HomePetsVisual {
  public readonly container = new Container();

  private yarnBall = new Container();
  private yarnGraphic = new Graphics();
  private dog: DogVisual;
  private cat: CatVisual;
  private heartsLayer = new Container();
  private hearts: FloatingHeart[] = [];

  private clock = 0;
  private dogHopTimer = 0;
  private catHopTimer = 0;

  // Center of play area on the sunny Home meadow
  private readonly leftX = -135;
  private readonly rightX = 135;

  public get dogTarget(): Container {
    return this.dog.container;
  }

  public get catTarget(): Container {
    return this.cat.container;
  }

  constructor() {
    // 1. Rolling terracotta yarn ball with cute criss-cross thread arcs
    const ballShadow = new Graphics();
    ballShadow.ellipse(0, 10, 10, 3.5).fill({ color: 0x3b4d1f, alpha: 0.3 });

    this.yarnGraphic.circle(0, 0, 9.5).fill(0xc44d2e);
    this.yarnGraphic.circle(-2, -2, 6).fill(0xd96341);
    this.yarnGraphic
      .moveTo(-7, -3)
      .quadraticCurveTo(0, 2, 7, -2)
      .stroke({ color: 0x8f331c, width: 1.4 });
    this.yarnGraphic
      .moveTo(-4, -7)
      .quadraticCurveTo(2, 0, -2, 7)
      .stroke({ color: 0xf2a585, width: 1.2, alpha: 0.75 });
    this.yarnBall.addChild(ballShadow, this.yarnGraphic);

    // 2. Dog & Cat
    this.dog = new DogVisual();
    this.cat = new CatVisual();

    this.container.addChild(
      this.yarnBall,
      this.dog.container,
      this.cat.container,
      this.heartsLayer
    );

    // Set initial positions cleanly
    this.update(16);
  }

  public triggerDogPet(): void {
    this.dogHopTimer = 0.6;
    this.spawnHeart(this.dog.container.x, this.dog.container.y - 54);
  }

  public triggerCatPet(): void {
    this.catHopTimer = 0.6;
    this.spawnHeart(this.cat.container.x, this.cat.container.y - 46);
  }

  private spawnHeart(x: number, y: number): void {
    const g = new Graphics();
    g.circle(-4, -2, 4.5).fill(0xe66a5c);
    g.circle(4, -2, 4.5).fill(0xe66a5c);
    g.poly([-8.2, 0, 8.2, 0, 0, 9.5]).fill(0xe66a5c);
    g.position.set(x, y);
    this.heartsLayer.addChild(g);
    this.hearts.push({ g, age: 0, maxAge: 1.15, startY: y });
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    let dogHop = 0;
    if (this.dogHopTimer > 0) {
      this.dogHopTimer = Math.max(0, this.dogHopTimer - dt);
      dogHop = Math.sin((1 - this.dogHopTimer / 0.6) * Math.PI) * 18;
    }

    let catHop = 0;
    if (this.catHopTimer > 0) {
      this.catHopTimer = Math.max(0, this.catHopTimer - dt);
      catHop = Math.sin((1 - this.catHopTimer / 0.6) * Math.PI) * 16;
    }

    // 13-second playful choreography loop:
    // 0..3.6s: Cat chases ball right, Dog bounds happily right behind her
    // 3.6..6.4s: Cat turns left and bats ball, Dog does an excited play-bow!
    // 6.4..10.2s: Dog chases ball back left, Cat scampers playfully after him
    // 10.2..13.0s: Cozy pause & gentle paw batting before next chase!
    const period = 13;
    const t = this.clock % period;

    let dogX = 0;
    let dogY = 0;
    let catX = 0;
    let catY = 0;
    let ballX = 0;
    let ballY = 0;
    let dogMode: "run" | "bow" | "idle" = "idle";
    let catMode: "scamper" | "bat" | "idle" = "idle";
    let dogDir: 1 | -1 = 1;
    let catDir: 1 | -1 = -1;

    if (t < 3.6) {
      // Phase 1: Chase to the right!
      const p = t / 3.6;
      const ease = p * p * (3 - 2 * p);
      ballX = this.leftX + 35 + (this.rightX - this.leftX - 15) * ease;
      ballY = Math.sin(p * Math.PI * 2) * 8 - 8;
      catX = ballX - 38;
      catY = ballY + 2;
      dogX = catX - 78;
      dogY = Math.sin(p * Math.PI * 2 - 0.6) * 10 + 10;
      dogDir = 1;
      catDir = 1;
      dogMode = "run";
      catMode = "scamper";
      this.yarnGraphic.rotation += dt * 7;
    } else if (t < 6.4) {
      // Phase 2: Playful face-off on the right — Cat bats ball, Dog play-bows!
      const p = (t - 3.6) / 2.8;
      catX = this.rightX - 18;
      catY = -6;
      ballX = catX - 24 - Math.sin(p * Math.PI * 4) * 6;
      ballY = -2;
      dogX = catX - 96;
      dogY = 8;
      dogDir = 1;
      catDir = -1;
      dogMode = "bow";
      catMode = "bat";
      this.yarnGraphic.rotation -= dt * 3;
    } else if (t < 10.2) {
      // Phase 3: Chase back to the left!
      const p = (t - 6.4) / 3.8;
      const ease = p * p * (3 - 2 * p);
      ballX = this.rightX - 42 - (this.rightX - this.leftX - 15) * ease;
      ballY = -Math.sin(p * Math.PI * 2) * 8;
      dogX = ballX + 46;
      dogY = ballY + 8;
      catX = dogX + 78;
      catY = -Math.sin(p * Math.PI * 2 - 0.5) * 9 - 4;
      dogDir = -1;
      catDir = -1;
      dogMode = "run";
      catMode = "scamper";
      this.yarnGraphic.rotation -= dt * 7;
    } else {
      // Phase 4: Happy pause on the left before bouncing off again!
      const p = (t - 10.2) / 2.8;
      dogX = this.leftX + 18;
      dogY = 8;
      catX = this.leftX + 102;
      catY = -4;
      ballX = this.leftX + 60 + Math.sin(p * Math.PI * 2) * 5;
      ballY = 4;
      dogDir = 1;
      catDir = -1;
      dogMode = p > 0.55 ? "bow" : "idle";
      catMode = p < 0.55 ? "bat" : "idle";
      this.yarnGraphic.rotation += dt * 1.8;
    }

    this.yarnBall.position.set(ballX, ballY - 8);
    this.dog.container.position.set(dogX, dogY);
    this.cat.container.position.set(catX, catY);
    this.dog.setFacing(dogDir);
    this.cat.setFacing(catDir);

    this.dog.update(deltaMs, dogMode, dogHop);
    this.cat.update(deltaMs, catMode, catHop);

    // Update floating hearts when petted/clicked
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i];
      h.age += dt;
      const p = h.age / h.maxAge;
      h.g.y = h.startY - p * 46;
      h.g.alpha = p < 0.5 ? 1 : Math.max(0, 1 - (p - 0.5) / 0.5);
      h.g.scale.set(0.85 + Math.sin(p * Math.PI) * 0.3);
      if (p >= 1) {
        this.heartsLayer.removeChild(h.g);
        h.g.destroy();
        this.hearts.splice(i, 1);
      }
    }
  }
}

