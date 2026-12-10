import { Container, Graphics } from "pixi.js";

// ==================== MINER GNOME ====================

interface SparkParticle {
  g: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

/**
 * Hand-crafted storybook Miner Gnome with articulated pickaxe-swinging animation
 * and flying ore sparks, matching the soft flat-gouache aesthetic of the game.
 * Origin (0, 0) is at the gnome's feet on the ground.
 */
export class MinerGnomeVisual {
  public readonly container = new Container();

  private torsoGroup = new Container();
  private headGroup = new Container();
  private backArm = new Container();
  private pickaxeArm = new Container();
  private lampGlow = new Graphics();
  private sparksLayer = new Container();
  private sparks: SparkParticle[] = [];

  private clock = 0;
  private lastCycle = -1;

  constructor() {
    // 1. Soft ground shadow tucked cleanly under the gnome's boots
    const shadow = new Graphics();
    shadow.ellipse(2, 2, 34, 11).fill({ color: 0x2a3316, alpha: 0.34 });
    this.container.addChild(shadow);

    // 2. Protruding ore-rich rock vein seamlessly jutting out from the mine wall (right where pickaxe strikes!)
    const oreVein = new Graphics();
    // Subtle dark rocky cleft blending into mineFront's brown rock face
    oreVein.ellipse(58, -42, 22, 18).fill({ color: 0x453423, alpha: 0.65 });
    oreVein.ellipse(54, -44, 15, 13).fill(0x523f2c);
    // Protruding golden & crystal ore veins embedded directly in the mine cliff face
    oreVein.poly([46, -48, 55, -58, 62, -46, 53, -38]).fill(0xe6b83e);
    oreVein.poly([49, -48, 55, -55, 59, -47]).fill(0xffea94);
    oreVein.poly([58, -37, 67, -43, 70, -32, 60, -29]).fill(0x9ecbd6);
    oreVein.poly([60, -37, 66, -40, 68, -34]).fill(0xd6f2f7);
    oreVein.poly([43, -35, 50, -39, 53, -30, 45, -28]).fill(0xd9a22e);
    // Tiny specular rock glint & impact crack lines
    oreVein
      .moveTo(48, -42)
      .lineTo(62, -44)
      .stroke({ color: 0x362719, width: 1.8 });
    oreVein.circle(55, -52, 1.6).fill(0xfffbe0);
    oreVein.circle(65, -38, 1.4).fill(0xfffbe0);
    this.container.addChild(oreVein);

    // 3. Boots & stout legs (anchored on ground)
    const legs = new Graphics();
    // Back leg
    legs.roundRect(-14, -28, 13, 24, 5).fill(0x3a3734);
    legs.ellipse(-7, -3, 12, 6).fill(0x4f2e17);
    // Front leg
    legs.roundRect(1, -28, 14, 24, 5).fill(0x47433f);
    legs.ellipse(10, -3, 13, 6.5).fill(0x5c361b);
    this.container.addChild(legs);

    // 4. Torso group (bobs & leans slightly with swing)
    this.torsoGroup.position.set(0, -24);

    // 4a. Far/back arm — placed BEHIND torso for proper 3/4 profile depth!
    this.backArm.position.set(13, -38);
    const farArm = new Graphics();
    farArm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0xdecba8);
    farArm.circle(0.5, 20, 5.2).fill(0x4a2a14);
    this.backArm.addChild(farArm);
    this.torsoGroup.addChild(this.backArm);

    // 4b. Chubby miner tunic (in front of back arm)
    const body = new Graphics();
    body.roundRect(-21, -48, 42, 50, 17).fill(0x7d4c24);
    // Lighter apron/vest front
    body.roundRect(-13, -44, 26, 42, 11).fill(0x945c2f);
    // Leather belt & golden brass buckle
    body.roundRect(-21, -16, 42, 9, 4).fill(0x4a2912);
    body.roundRect(-5, -17, 11, 11, 2.5).fill(0xe6ba4c);
    body.roundRect(-2, -14, 5, 5, 1).fill(0x4a2912);
    this.torsoGroup.addChild(body);

    // 5. Head, bushy beard & pointed red miner cap with brass headlamp
    this.headGroup.position.set(2, -52);
    const head = new Graphics();
    // Ear
    head.circle(-14, -12, 5).fill(0xf2cfa0);
    // Warm cream face
    head.ellipse(2, -14, 17, 16).fill(0xfce0b6);
    // Rosy cheek & cute round nose
    head.circle(11, -10, 4.2).fill({ color: 0xf09d7d, alpha: 0.7 });
    head.ellipse(15, -13, 5.5, 4.2).fill(0xebb088);
    // Dark brown eyes & cheerful brows
    head.ellipse(8, -18, 2.4, 3.1).fill(0x4d2e1a);
    head.moveTo(4, -23).lineTo(12, -24).stroke({ color: 0x5c3720, width: 2.5 });
    // Bushy cream-white beard
    head.poly([-12, -10, 16, -9, 14, 12, 3, 21, -9, 14]).fill(0xf5ecd6);
    head.ellipse(2, 4, 15, 13).fill(0xf5ecd6);
    head.ellipse(-4, 10, 9, 8).fill(0xe8dac0);
    head.ellipse(8, 9, 8, 7).fill(0xf5ecd6);
    // Mustache
    head.ellipse(5, -7, 7, 3.6).fill(0xffffff);
    head.ellipse(14, -7, 6, 3.2).fill(0xffffff);

    // Floppy terracotta-red gnome cap
    head
      .moveTo(-18, -22)
      .quadraticCurveTo(-24, -48, -2, -56)
      .quadraticCurveTo(16, -46, 19, -22)
      .closePath()
      .fill(0xb84628);
    // Soft cap shadow & fold
    head
      .moveTo(-17, -23)
      .quadraticCurveTo(-22, -40, -10, -48)
      .quadraticCurveTo(-10, -32, -4, -22)
      .closePath()
      .fill(0x96351c);
    // Cap brim
    head.roundRect(-19, -26, 39, 8, 4).fill(0x8f331c);
    // Brass headlamp on front of cap
    head.roundRect(10, -32, 10, 10, 3).fill(0xd9a838);
    head.circle(19, -27, 4.2).fill(0xfff3b0);

    this.lampGlow.position.set(22, -27);
    this.headGroup.addChild(head, this.lampGlow);
    this.torsoGroup.addChild(this.headGroup);

    // 6. Articulated near/front arm + pickaxe (pivots cleanly at the near shoulder!)
    this.pickaxeArm.position.set(-11, -38);
    const arm = new Graphics();
    // Proportional cream sleeve & brown mitten
    arm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0xf5e5c6);
    arm.circle(0.5, 20, 5.2).fill(0x5c361b);
    // Wooden pickaxe handle extending cleanly forward from mitten
    arm.roundRect(-2, 16, 52, 5.5, 2.8).fill(0x8a5122);
    arm.moveTo(4, 18.5).lineTo(44, 18.5).stroke({ color: 0x633714, width: 1.4 });
    // Curved iron pickaxe head at far end of handle
    arm
      .moveTo(43, 18.5)
      .quadraticCurveTo(50, 3, 39, -7)
      .quadraticCurveTo(54, 3, 50, 18.5)
      .quadraticCurveTo(53, 34, 41, 42)
      .quadraticCurveTo(48, 30, 43, 18.5)
      .fill(0x696e73);
    // Metallic highlight on pickaxe tips
    arm.moveTo(47, 8).lineTo(42, -3).stroke({ color: 0xb6bec4, width: 1.8 });
    arm.moveTo(47, 27).lineTo(43, 38).stroke({ color: 0xb6bec4, width: 1.8 });
    this.pickaxeArm.addChild(arm);
    this.torsoGroup.addChild(this.pickaxeArm);

    this.container.addChild(this.torsoGroup, this.sparksLayer);
  }

  private spawnSparks(): void {
    const colors = [0xffe484, 0xffb84d, 0xfff8d6, 0xa8d4dc];
    for (let i = 0; i < 6; i++) {
      const g = new Graphics();
      const size = 2.2 + Math.random() * 2.5;
      g.circle(0, 0, size).fill(colors[i % colors.length]);
      const x = 52 + (Math.random() - 0.5) * 12;
      const y = -44 + (Math.random() - 0.5) * 10;
      g.position.set(x, y);
      this.sparksLayer.addChild(g);
      this.sparks.push({
        g,
        x,
        y,
        vx: -55 + Math.random() * 45,
        vy: -75 - Math.random() * 55,
        age: 0,
        maxAge: 0.42 + Math.random() * 0.22,
      });
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    // Rhythmic 1.15s mining swing cycle
    const period = 1.15;
    const cycleIndex = Math.floor(this.clock / period);
    const phase = (this.clock % period) / period; // 0..1

    // Wind up (0..0.55) -> crisp strike down (0.55..0.72) -> recoil/rest (0.72..1.0)
    let armAngle = 0;
    let torsoTilt = 0;
    let bobY = 0;

    if (phase < 0.55) {
      const t = phase / 0.55;
      const ease = 0.5 - 0.5 * Math.cos(t * Math.PI);
      armAngle = -0.15 - ease * 1.15;
      torsoTilt = -0.06 * ease;
      bobY = -2.5 * ease;
    } else if (phase < 0.72) {
      const t = (phase - 0.55) / 0.17;
      const ease = t * t;
      armAngle = -1.3 + ease * 1.55;
      torsoTilt = -0.06 + ease * 0.16;
      bobY = -2.5 + ease * 4;
    } else {
      const t = (phase - 0.72) / 0.28;
      if (cycleIndex !== this.lastCycle) {
        this.lastCycle = cycleIndex;
        this.spawnSparks();
      }
      armAngle = 0.25 - t * 0.4;
      torsoTilt = 0.1 - t * 0.1;
      bobY = 1.5 * (1 - t);
    }

    this.pickaxeArm.rotation = armAngle;
    this.backArm.rotation = -0.35 + armAngle * 0.25;
    this.torsoGroup.rotation = torsoTilt;
    this.torsoGroup.y = -24 + bobY;
    this.headGroup.rotation = torsoTilt * 0.5 + Math.sin(this.clock * 2.5) * 0.03;

    // Warm brass headlamp cone glow
    const glowPulse = 0.78 + 0.22 * Math.sin(this.clock * 4.2);
    this.lampGlow.clear();
    this.lampGlow
      .poly([0, -3, 36, -18, 36, 14, 0, 3])
      .fill({ color: 0xffe999, alpha: 0.14 * glowPulse });
    this.lampGlow
      .circle(0, 0, 10 * glowPulse)
      .fill({ color: 0xfff0aa, alpha: 0.24 * glowPulse });

    // Update flying sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      s.vy += 260 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.g.position.set(s.x, s.y);
      const t = s.age / s.maxAge;
      s.g.alpha = Math.max(0, 1 - t);
      s.g.scale.set(1 - t * 0.5);
      if (t >= 1) {
        this.sparksLayer.removeChild(s.g);
        s.g.destroy();
        this.sparks.splice(i, 1);
      }
    }
  }
}

// ==================== FARMER ====================

interface WaterDrop {
  g: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

/**
 * Hand-crafted storybook Farmer matching stickman.png's warm palette & facial style,
 * gently tending crops with a copper watering can and glistening water droplets.
 * Origin (0, 0) is at the farmer's boots on the grass.
 */
export class FarmerVisual {
  public readonly container = new Container();

  private bodyGroup = new Container();
  private headGroup = new Container();
  private backArm = new Container();
  private wateringArm = new Container();
  private sproutGroup = new Container();
  private dropsLayer = new Container();
  private drops: WaterDrop[] = [];

  private clock = 0;
  private dropTimer = 0;

  constructor() {
    // 1. Soft ground shadow
    const shadow = new Graphics();
    shadow.ellipse(6, 2, 46, 13).fill({ color: 0x263814, alpha: 0.34 });
    this.container.addChild(shadow);

    // 2. Small soil mound + happy sprout being watered to the right of the farmer
    this.sproutGroup.position.set(58, 0);
    const soil = new Graphics();
    soil.ellipse(0, 0, 20, 7).fill(0x5c3c1e);
    soil.ellipse(-4, -2, 12, 4).fill(0x6e4926);
    const leaves = new Graphics();
    leaves.moveTo(0, -2).lineTo(0, -20).stroke({ color: 0x4f7a2c, width: 3 });
    leaves.ellipse(-7, -18, 8, 4.5).fill(0x6ca33b);
    leaves.ellipse(7, -16, 8, 4.5).fill(0x7db846);
    this.sproutGroup.addChild(soil, leaves);
    this.container.addChild(this.sproutGroup);

    // 3. Boots & trouser legs
    const legs = new Graphics();
    legs.roundRect(-14, -36, 13, 32, 5).fill(0x314b54);
    legs.ellipse(-7, -3, 12, 6).fill(0x593218);
    legs.roundRect(2, -36, 13, 32, 5).fill(0x3b5a63);
    legs.ellipse(10, -3, 13, 6.5).fill(0x6b3d1e);
    this.container.addChild(legs);

    // 4. Body group (far arm BEHIND torso, near arm IN FRONT!)
    this.bodyGroup.position.set(0, -32);

    // 4a. Far/back arm positioned behind the torso
    this.backArm.position.set(13, -46);
    const farArm = new Graphics();
    farArm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0x7d3620);
    farArm.circle(0.5, 20, 4.8).fill(0xe6c395);
    this.backArm.addChild(farArm);
    this.bodyGroup.addChild(this.backArm);

    // 4b. Plaid shirt torso + denim-teal overalls
    const torso = new Graphics();
    torso.roundRect(-19, -56, 38, 56, 14).fill(0x9c462b);
    // Warm cream plaid stripes
    torso.moveTo(-17, -42).lineTo(17, -42).stroke({ color: 0xc97b52, width: 2, alpha: 0.7 });
    torso.moveTo(-17, -28).lineTo(17, -28).stroke({ color: 0xc97b52, width: 2, alpha: 0.7 });
    torso.moveTo(-8, -54).lineTo(-8, -8).stroke({ color: 0xc97b52, width: 2, alpha: 0.65 });
    torso.moveTo(8, -54).lineTo(8, -8).stroke({ color: 0xc97b52, width: 2, alpha: 0.65 });
    // Overalls bib & waist
    torso.roundRect(-19, -24, 38, 26, 10).fill(0x3b5a63);
    torso.roundRect(-13, -44, 26, 26, 6).fill(0x3b5a63);
    // Overalls straps & brass buttons
    torso.roundRect(-14, -55, 6, 16, 2.5).fill(0x314b54);
    torso.roundRect(8, -55, 6, 16, 2.5).fill(0x314b54);
    torso.circle(-11, -41, 2.6).fill(0xe8bd52);
    torso.circle(11, -41, 2.6).fill(0xe8bd52);
    // Front pocket
    torso.roundRect(-7, -34, 14, 10, 3).fill(0x2e474f);
    // Collar flaps
    torso.poly([-9, -56, -2, -56, -6, -47]).fill(0xc48b5c);
    torso.poly([9, -56, 2, -56, 6, -47]).fill(0xc48b5c);
    this.bodyGroup.addChild(torso);

    // 5. Head & straw sun hat
    this.headGroup.position.set(1, -58);
    const head = new Graphics();
    // Neck
    head.roundRect(-5, -6, 10, 10, 4).fill(0xedd0a6);
    // Warm cream face matching stickman.png
    head.ellipse(1, -18, 16, 18).fill(0xfce0b6);
    // Eyes, eyebrows, trapezoid nose, cheerful mustache
    head.ellipse(-3, -20, 2.3, 3.2).fill(0x54331d);
    head.ellipse(9, -20, 2.3, 3.2).fill(0x54331d);
    head.moveTo(-7, -26).lineTo(0, -26.5).stroke({ color: 0x5c3720, width: 2.5 });
    head.moveTo(5, -26.5).lineTo(12, -25.5).stroke({ color: 0x5c3720, width: 2.5 });
    head.poly([2, -20, 6, -13, 1, -13]).fill(0xc48e66);
    // Curled brown mustache & warm smile
    head
      .moveTo(-5, -10)
      .quadraticCurveTo(0, -13, 4, -10)
      .quadraticCurveTo(9, -13, 13, -10)
      .stroke({ color: 0x54331d, width: 3 });
    head.circle(11, -15, 3.5).fill({ color: 0xf29f80, alpha: 0.55 });
    // Brown hair peeking under hat
    head.roundRect(-16, -34, 32, 8, 4).fill(0x5e3820);

    // Wide golden straw sun hat
    head.ellipse(0, -32, 34, 8.5).fill(0xd9ad43);
    head.ellipse(0, -34, 33, 7.5).fill(0xe8be56);
    // Hat crown
    head
      .moveTo(-16, -34)
      .quadraticCurveTo(-15, -54, 0, -54)
      .quadraticCurveTo(15, -54, 16, -34)
      .closePath()
      .fill(0xe8be56);
    // Woven highlight strokes
    head.moveTo(-10, -45).lineTo(10, -45).stroke({ color: 0xc99c36, width: 1.5 });
    // Terracotta hat ribbon
    head.roundRect(-16, -39, 32, 5.5, 2.5).fill(0xb84828);

    this.headGroup.addChild(head);
    this.bodyGroup.addChild(this.headGroup);

    // 6. Articulated near/front arm + copper watering can (pivots cleanly at near shoulder!)
    this.wateringArm.position.set(-10, -45);
    const arm = new Graphics();
    arm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0x9c462b);
    arm.circle(0.5, 20, 4.8).fill(0xfce0b6);

    // Rustic copper/tin watering can held forward from hand
    arm
      .moveTo(14 + Math.cos(Math.PI * 0.85) * 10, 24 + Math.sin(Math.PI * 0.85) * 10)
      .arc(14, 24, 10, Math.PI * 0.85, Math.PI * 2.15)
      .stroke({ color: 0x7a4d28, width: 3 });
    arm.roundRect(6, 24, 22, 19, 5).fill(0xc4753d);
    arm.roundRect(8, 26, 7, 15, 3).fill(0xd98f55);
    arm.ellipse(17, 24, 11, 3.5).fill(0x9c5728);
    // Long spout + rose sprinkler head
    arm.poly([26, 36, 46, 23, 48, 27, 28, 42]).fill(0xb06530);
    arm.ellipse(48, 24, 4, 6).fill(0xd98f55);

    this.wateringArm.addChild(arm);
    this.bodyGroup.addChild(this.wateringArm);

    this.container.addChild(this.bodyGroup, this.dropsLayer);
  }

  private spawnDrop(): void {
    const g = new Graphics();
    g.ellipse(0, 0, 2.2, 3.8).fill({ color: 0xaee3eb, alpha: 0.9 });
    const x = 48 + Math.random() * 14;
    const y = -44 + Math.random() * 6;
    g.position.set(x, y);
    this.dropsLayer.addChild(g);
    this.drops.push({
      g,
      x,
      y,
      vx: 16 + Math.random() * 20,
      vy: 18 + Math.random() * 15,
      age: 0,
      maxAge: 0.45 + Math.random() * 0.15,
    });
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    // Gentle 3.4s watering cycle: tilt forward & pour -> pause & admire
    const cycle = (this.clock % 3.4) / 3.4;
    const isPouring = cycle > 0.18 && cycle < 0.68;

    let pourAmount = 0;
    if (cycle < 0.18) {
      pourAmount = cycle / 0.18;
    } else if (cycle < 0.68) {
      pourAmount = 1;
    } else if (cycle < 0.85) {
      pourAmount = 1 - (cycle - 0.68) / 0.17;
    }

    const smoothPour = pourAmount * pourAmount * (3 - 2 * pourAmount);

    this.bodyGroup.rotation = 0.06 * smoothPour + Math.sin(this.clock * 1.8) * 0.015;
    this.bodyGroup.y = -32 + Math.sin(this.clock * 2.4) * 1.8;
    this.headGroup.rotation = 0.08 * smoothPour + Math.sin(this.clock * 2.1) * 0.03;
    this.wateringArm.rotation = -0.35 + smoothPour * 0.52;
    this.backArm.rotation = -0.2 + smoothPour * 0.28;

    // Sprout perks up happily while watered
    const sproutBounce = isPouring ? 1 + 0.08 * Math.sin(this.clock * 11) : 1;
    this.sproutGroup.scale.set(1 / Math.sqrt(sproutBounce), sproutBounce);

    if (isPouring) {
      this.dropTimer += deltaMs;
      if (this.dropTimer >= 85) {
        this.dropTimer = 0;
        this.spawnDrop();
      }
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.vy += 260 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.g.position.set(d.x, d.y);
      const t = d.age / d.maxAge;
      d.g.alpha = Math.max(0, 0.92 * (1 - t));
      if (t >= 1 || d.y > 2) {
        this.dropsLayer.removeChild(d.g);
        d.g.destroy();
        this.drops.splice(i, 1);
      }
    }
  }
}

// ==================== FISHERMAN ====================

interface SplashDrop {
  g: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

/**
 * Hand-crafted storybook Fisherman standing on the wooden pier, holding a curved
 * bamboo rod with live fishing line, floating bobber, ripples, wicker basket,
 * and celebratory fish-catch jump animation!
 * Origin (0, 0) is at the fisherman's boots on the pier deck.
 */
export class FishermanVisual {
  public readonly container = new Container();

  private bodyGroup = new Container();
  private headGroup = new Container();
  private backArm = new Container();
  private rodArm = new Container();
  private lineAndBobber = new Graphics();
  private basketGroup = new Container();
  private basketFish = new Graphics();
  private jumpingFish = new Container();
  private splashLayer = new Container();
  private splashes: SplashDrop[] = [];

  private clock = 0;
  private catchAnimTime = -1; // >= 0 while celebrating a catch
  private hasBasketFish = false;

  // Water surface target relative to fisherman's feet on the pier
  private readonly waterTargetX = 215;
  private readonly waterTargetY = 128;

  constructor() {
    // 1. Soft pier shadow
    const shadow = new Graphics();
    shadow.ellipse(-4, 4, 52, 12).fill({ color: 0x452610, alpha: 0.36 });
    this.container.addChild(shadow);

    // 2. Woven wicker fish basket sitting behind/beside his feet on the pier
    this.basketGroup.position.set(-48, 2);
    const basket = new Graphics();
    basket.poly([-20, -34, 20, -34, 16, 0, -16, 0]).fill(0xb88446);
    basket.ellipse(0, 0, 16, 5).fill(0x9c6c34);
    // Horizontal & diagonal weave lines
    basket.moveTo(-18, -24).lineTo(18, -24).stroke({ color: 0x875a28, width: 1.8 });
    basket.moveTo(-17, -14).lineTo(17, -14).stroke({ color: 0x875a28, width: 1.8 });
    basket.moveTo(-8, -32).lineTo(-6, -2).stroke({ color: 0x875a28, width: 1.4 });
    basket.moveTo(8, -32).lineTo(6, -2).stroke({ color: 0x875a28, width: 1.4 });
    // Basket rim
    basket.ellipse(0, -34, 21, 6).fill(0x784e22);
    basket.ellipse(0, -34, 17, 4).fill(0x4a2e14);
    this.basketGroup.addChild(basket, this.basketFish);
    this.container.addChild(this.basketGroup);

    // 3. Lake boots & dark-teal waders/trousers
    const legs = new Graphics();
    legs.roundRect(-13, -38, 13, 34, 5).fill(0x214547);
    legs.ellipse(-6, -3, 12, 6).fill(0x3a4d3c);
    legs.roundRect(2, -38, 13, 34, 5).fill(0x2a5457);
    legs.ellipse(10, -3, 13, 6.5).fill(0x465c48);
    this.container.addChild(legs);

    // 4. Body group (far arm BEHIND torso, near arm IN FRONT!)
    this.bodyGroup.position.set(0, -34);

    // 4a. Far/back arm reaching forward from behind the torso
    this.backArm.position.set(13, -44);
    const farArm = new Graphics();
    farArm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0xdfd0b4);
    farArm.roundRect(-4.5, 5, 9.5, 4.5, 2).fill(0x964024);
    farArm.circle(0.5, 20, 4.8).fill(0xe6c395);
    this.backArm.addChild(farArm);
    this.bodyGroup.addChild(this.backArm);

    // 4b. Cream-and-terracotta striped knit sweater
    const torso = new Graphics();
    torso.roundRect(-20, -56, 40, 58, 15).fill(0xf7e8c8);
    // Cozy sailor/fisherman rust stripes
    torso.roundRect(-19, -45, 38, 7, 3).fill(0xb85230);
    torso.roundRect(-19, -30, 38, 7, 3).fill(0xb85230);
    torso.roundRect(-19, -15, 38, 7, 3).fill(0xb85230);
    // Wader bib & straps
    torso.roundRect(-19, -12, 38, 14, 6).fill(0x2a5457);
    torso.roundRect(-11, -55, 5, 45, 2).fill(0x214547);
    // Cozy neck scarf
    torso.roundRect(-15, -58, 30, 9, 4.5).fill(0xc75c34);
    torso.poly([-14, -52, -6, -52, -10, -38, -17, -41]).fill(0xa84826);
    this.bodyGroup.addChild(torso);

    // 5. Head, friendly salt-and-pepper beard & ochre rain hat
    this.headGroup.position.set(2, -60);
    const head = new Graphics();
    head.ellipse(2, -16, 16, 17).fill(0xfce0b6);
    // Friendly brown eye & brow (facing slightly right toward lake)
    head.ellipse(8, -19, 2.4, 3.1).fill(0x4d2e1a);
    head.moveTo(4, -24).lineTo(12, -24.5).stroke({ color: 0x5c3720, width: 2.4 });
    // Nose & rosy cheek
    head.ellipse(14, -14, 4.8, 3.8).fill(0xebb088);
    head.circle(10, -11, 3.8).fill({ color: 0xf09d7d, alpha: 0.65 });
    // Cozy fisherman beard
    head.ellipse(3, -3, 14, 10).fill(0xd9ccb6);
    head.ellipse(8, -5, 9, 7).fill(0xe8decb);
    head.ellipse(11, -9, 6, 3).fill(0xf2eadc);

    // Mustard-ochre fisherman's bucket/sou'wester hat
    head
      .moveTo(-24, -24)
      .quadraticCurveTo(0, -18, 25, -24)
      .quadraticCurveTo(22, -31, 0, -32)
      .quadraticCurveTo(-22, -31, -24, -24)
      .fill(0xc48d29);
    head
      .moveTo(-16, -28)
      .quadraticCurveTo(-14, -48, 2, -48)
      .quadraticCurveTo(16, -48, 17, -28)
      .closePath()
      .fill(0xdba33a);
    // Hat band
    head.roundRect(-16, -32, 33, 4.5, 2).fill(0x6e4318);

    this.headGroup.addChild(head);
    this.bodyGroup.addChild(this.headGroup);

    // 6. Articulated near/front arm + arched bamboo fishing rod (pivots at near shoulder!)
    this.rodArm.position.set(-10, -44);
    const rod = new Graphics();
    // Proportional striped sleeve & hand
    rod.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0xf7e8c8);
    rod.roundRect(-4.5, 5, 9.5, 4.5, 2).fill(0xb85230);
    rod.circle(1.5, 20, 4.8).fill(0xfce0b6);

    // Curved bamboo fishing rod extending forward & up-right
    rod
      .moveTo(-2, 22)
      .quadraticCurveTo(82, -18, 166, -36)
      .stroke({ color: 0x9c6a2b, width: 5 });
    rod
      .moveTo(0, 21)
      .quadraticCurveTo(82, -19, 166, -36)
      .stroke({ color: 0xc28f44, width: 2 });
    // Brass reel near hand
    rod.circle(18, 14, 5.5).fill(0xc99636);
    rod.circle(18, 14, 2.2).fill(0x6e471a);
    this.rodArm.addChild(rod);
    this.bodyGroup.addChild(this.rodArm);

    // 7. Jumping fish visual (shown briefly when catching!)
    const fishG = new Graphics();
    fishG.ellipse(0, 0, 17, 9).fill(0x529aa8);
    fishG.ellipse(2, 2, 13, 5).fill(0xa3d9df);
    fishG.poly([-14, 0, -25, -9, -23, 0, -25, 9]).fill(0x417e8a);
    fishG.poly([-2, -7, 4, -14, 8, -7]).fill(0x417e8a);
    fishG.circle(9, -2, 2.2).fill(0x1e2e30);
    this.jumpingFish.addChild(fishG);
    this.jumpingFish.visible = false;

    this.container.addChild(
      this.lineAndBobber,
      this.bodyGroup,
      this.jumpingFish,
      this.splashLayer
    );
    this.drawBasketFish();
  }

  public setHasPendingFish(hasFish: boolean): void {
    if (this.hasBasketFish === hasFish) return;
    this.hasBasketFish = hasFish;
    this.drawBasketFish();
  }

  private drawBasketFish(): void {
    this.basketFish.clear();
    if (!this.hasBasketFish) return;
    // Two cute storybook fish tails sticking out of the wicker basket!
    this.basketFish.ellipse(-6, -37, 8, 12).fill(0x5da4b0);
    this.basketFish.poly([-6, -47, -14, -55, -2, -52]).fill(0x46848f);
    this.basketFish.ellipse(6, -36, 7, 11).fill(0x70b8c2);
    this.basketFish.poly([6, -45, 14, -53, 2, -50]).fill(0x46848f);
  }

  public triggerCatchAnimation(): void {
    this.catchAnimTime = 0;
    this.spawnSplash(this.waterTargetX, this.waterTargetY);
  }

  private spawnSplash(cx: number, cy: number): void {
    for (let i = 0; i < 8; i++) {
      const g = new Graphics();
      const r = 2.5 + Math.random() * 3;
      g.circle(0, 0, r).fill({ color: 0xeaf8fa, alpha: 0.9 });
      g.position.set(cx, cy);
      this.splashLayer.addChild(g);
      this.splashes.push({
        g,
        x: cx + (Math.random() - 0.5) * 14,
        y: cy,
        vx: (Math.random() - 0.5) * 95,
        vy: -70 - Math.random() * 80,
        age: 0,
        maxAge: 0.55 + Math.random() * 0.2,
      });
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    // Celebratory reel-in animation (~1.05s)
    let rodLift = 0;
    let bodyLean = 0;
    if (this.catchAnimTime >= 0) {
      this.catchAnimTime += dt;
      const t = this.catchAnimTime / 1.05;
      if (t >= 1) {
        this.catchAnimTime = -1;
        this.jumpingFish.visible = false;
      } else {
        // Pull rod sharply up then smoothly lower back
        const pull = Math.sin(Math.min(1, t * 1.4) * Math.PI);
        rodLift = -0.45 * pull;
        bodyLean = -0.1 * pull;

        // Fish arcs from water into wicker basket!
        this.jumpingFish.visible = true;
        const startX = this.waterTargetX;
        const startY = this.waterTargetY;
        const endX = -48;
        const endY = -36;
        const fx = startX + (endX - startX) * t;
        const fy = startY + (endY - startY) * t - Math.sin(t * Math.PI) * 195;
        this.jumpingFish.position.set(fx, fy);
        this.jumpingFish.rotation = -Math.PI * 0.85 + t * Math.PI * 1.1;
        this.jumpingFish.scale.set(0.9 + Math.sin(t * Math.PI) * 0.25);
      }
    }

    // Subtle idle breathing & occasional fish nibble
    const nibble = Math.pow(Math.max(0, Math.sin(this.clock * 1.7)), 8) * 0.08;
    this.bodyGroup.y = -34 + Math.sin(this.clock * 1.9) * 1.6;
    this.bodyGroup.rotation = bodyLean + Math.sin(this.clock * 1.2) * 0.02;
    this.headGroup.rotation = Math.sin(this.clock * 1.5) * 0.03;
    this.rodArm.rotation = rodLift + Math.sin(this.clock * 1.6) * 0.04 + nibble;
    this.backArm.rotation = -0.65 + this.rodArm.rotation * 0.7;

    // Compute exact world-relative rod tip position (accounting for torso rotation!)
    const cosB = Math.cos(this.bodyGroup.rotation);
    const sinB = Math.sin(this.bodyGroup.rotation);
    const shoulderX = -10 * cosB - -44 * sinB;
    const shoulderY = this.bodyGroup.y + -10 * sinB + -44 * cosB;

    const rodAngle = this.bodyGroup.rotation + this.rodArm.rotation;
    const localTipX = 166;
    const localTipY = -36;
    const cos = Math.cos(rodAngle);
    const sin = Math.sin(rodAngle);
    const tipX = shoulderX + localTipX * cos - localTipY * sin;
    const tipY = shoulderY + localTipX * sin + localTipY * cos;

    const bobberDip = Math.sin(this.clock * 3.1) * 3.5 + nibble * 55;
    const bobX = this.waterTargetX + Math.sin(this.clock * 1.3) * 4;
    const bobY = this.waterTargetY + bobberDip;

    this.lineAndBobber.clear();
    // Slight curve in fishing line
    const midX = (tipX + bobX) * 0.5 - 6;
    const midY = (tipY + bobY) * 0.5 + 16;
    this.lineAndBobber
      .moveTo(tipX, tipY)
      .quadraticCurveTo(midX, midY, bobX, bobY - 4)
      .stroke({ color: 0xf4ecd8, width: 1.6, alpha: 0.85 });

    // Expanding water ripples around bobber
    const rPhase = (this.clock * 0.65) % 1;
    const rRadius = 8 + rPhase * 28;
    this.lineAndBobber
      .ellipse(bobX, this.waterTargetY + 4, rRadius, rRadius * 0.28)
      .stroke({ color: 0xfff5cc, width: 1.8, alpha: (1 - rPhase) * 0.6 });

    // Classic red-and-cream fishing bobber
    this.lineAndBobber.circle(bobX, bobY, 6).fill(0xf7ecd2);
    this.lineAndBobber
      .moveTo(bobX - 6, bobY)
      .arc(bobX, bobY, 6, Math.PI, Math.PI * 2)
      .closePath()
      .fill(0xc94a32);
    this.lineAndBobber.moveTo(bobX, bobY - 6).lineTo(bobX, bobY - 12).stroke({
      color: 0xf7ecd2,
      width: 2,
    });

    // Update splash droplets
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.age += dt;
      s.vy += 280 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.g.position.set(s.x, s.y);
      const t = s.age / s.maxAge;
      s.g.alpha = Math.max(0, 0.9 * (1 - t));
      if (t >= 1) {
        this.splashLayer.removeChild(s.g);
        s.g.destroy();
        this.splashes.splice(i, 1);
      }
    }
  }
}

