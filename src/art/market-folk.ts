import { Container, Graphics } from "pixi.js";

// ==================== MARKET VENDOR (BEHIND STALL COUNTER) ====================

/**
 * Jovial medieval village merchant standing behind the wooden market counter
 * in market.jpg. Clipped cleanly at y = 0 (counter surface) so his torso rises
 * naturally from behind the crates and jars under the striped awning!
 */
export class MarketVendorVisual {
  public readonly container = new Container();

  private innerGroup = new Container();
  private bodyGroup = new Container();
  private headGroup = new Container();
  private backArm = new Container();
  private frontArm = new Container();

  private clock = 0;
  private excited = false;
  private exciteBlend = 0;

  constructor() {
    // Clip everything below y = 0 so the vendor sits naturally BEHIND the stall counter!
    const counterMask = new Graphics().rect(-90, -175, 180, 175).fill(0xffffff);
    this.innerGroup.mask = counterMask;
    this.container.addChild(counterMask, this.innerGroup);

    this.bodyGroup.position.set(0, 6);

    // 1. Far/back arm (behind torso, waving hello!)
    this.backArm.position.set(-20, -44);
    const bArm = new Graphics();
    bArm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0xe3d3b3);
    bArm.circle(0, 20, 5).fill(0xedd0a6);
    this.backArm.addChild(bArm);
    this.bodyGroup.addChild(this.backArm);

    // 2. Plump merchant torso (cream linen shirt + forest-green vest + warm apron)
    const torso = new Graphics();
    torso.roundRect(-24, -56, 48, 60, 16).fill(0xf7e8c8);
    // Warm sage-green merchant waistcoat
    torso.roundRect(-22, -52, 44, 54, 13).fill(0x3f6132);
    // Cream shirt V-neck & brass vest buttons
    torso.poly([-9, -52, 9, -52, 0, -34]).fill(0xf7e8c8);
    torso.circle(0, -28, 2.3).fill(0xe8bd52);
    torso.circle(0, -18, 2.3).fill(0xe8bd52);
    // Terracotta neck scarf / kerchief
    torso.roundRect(-13, -55, 26, 8, 4).fill(0xc2542d);
    // Linen apron bib peeking at waist
    torso.roundRect(-18, -14, 36, 18, 4).fill(0xebdab5);
    this.bodyGroup.addChild(torso);

    // 3. Cheerful bearded merchant head & brown village cap
    this.headGroup.position.set(0, -58);
    const head = new Graphics();
    // Ears
    head.circle(-16, -15, 4.5).fill(0xf2cfa0);
    head.circle(16, -15, 4.5).fill(0xf2cfa0);
    // Warm cream face matching stickman.png
    head.ellipse(0, -16, 17, 17.5).fill(0xfce0b6);
    // Warm dark-brown eyes & friendly brows
    head.ellipse(-6, -19, 2.3, 3).fill(0x4d2e1a);
    head.ellipse(6, -19, 2.3, 3).fill(0x4d2e1a);
    head.moveTo(-10, -24).lineTo(-3, -25).stroke({ color: 0x5c3720, width: 2.3 });
    head.moveTo(3, -25).lineTo(10, -24).stroke({ color: 0x5c3720, width: 2.3 });
    // Nose & rosy cheeks
    head.poly([-1.5, -18, 2.5, -12, -2, -12]).fill(0xc89268);
    head.circle(-10, -13, 3.6).fill({ color: 0xf29f80, alpha: 0.6 });
    head.circle(10, -13, 3.6).fill({ color: 0xf29f80, alpha: 0.6 });
    // Friendly curled chestnut mustache & smile
    head
      .moveTo(-9, -9)
      .quadraticCurveTo(-4, -12, 0, -9)
      .quadraticCurveTo(4, -12, 9, -9)
      .stroke({ color: 0x5c3720, width: 3, cap: "round" });
    head
      .moveTo(-4, -5)
      .quadraticCurveTo(0, -2, 4, -5)
      .stroke({ color: 0x8c4a2b, width: 1.8, cap: "round" });

    // Soft brown flat medieval merchant beret/cap
    head.ellipse(0, -31, 21, 9.5).fill(0x7d451e);
    head.ellipse(-2, -33, 18, 7.5).fill(0x945426);
    head.roundRect(-17, -28, 34, 5, 2.5).fill(0x5e3315);

    this.headGroup.addChild(head);
    this.bodyGroup.addChild(this.headGroup);

    // 4. Near/front gesturing arm (in front of torso)
    this.frontArm.position.set(20, -44);
    const fArm = new Graphics();
    fArm.roundRect(-4.5, -4, 9.5, 24, 4.8).fill(0xf7e8c8);
    fArm.circle(0, 20, 5).fill(0xfce0b6);
    this.frontArm.addChild(fArm);
    this.bodyGroup.addChild(this.frontArm);

    this.innerGroup.addChild(this.bodyGroup);
  }

  public setExcited(excited: boolean): void {
    this.excited = excited;
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    const target = this.excited ? 1 : 0;
    this.exciteBlend += (target - this.exciteBlend) * Math.min(1, dt * 8);

    // Gentle friendly breathing & cheerful welcoming wave when stall is hovered
    this.bodyGroup.y = 6 + Math.sin(this.clock * 2.1) * 1.6 - this.exciteBlend * 3;
    this.headGroup.rotation =
      Math.sin(this.clock * 1.4) * 0.045 +
      Math.sin(this.clock * 5.2) * 0.04 * this.exciteBlend;

    // Periodic gentle inviting hand gesture (or enthusiastic wave on hover!)
    const idleWave = Math.pow(Math.max(0, Math.sin(this.clock * 0.85)), 4) * 0.45;
    const hoverWave = (-1.9 + Math.sin(this.clock * 9) * 0.35) * this.exciteBlend;
    this.frontArm.rotation = -0.35 - idleWave * (1 - this.exciteBlend) + hoverWave;
    this.backArm.rotation = 0.25 + Math.sin(this.clock * 1.7) * 0.08;
  }
}

// ==================== VILLAGE TOWNSFOLK (BROWSING & STROLLING) ====================

export type VillagerStyle = "woman_basket" | "townsman_parcel" | "maiden_cloak";

/**
 * Hand-crafted storybook medieval villager with articulated legs, proper 3/4
 * depth (backArm behind torso, frontArm in front), and smooth idle/walking cycle!
 * Origin (0, 0) is at the villager's boots on the ground. Facing RIGHT by default.
 */
export class VillagerVisual {
  public readonly container = new Container();
  private flipGroup = new Container();
  private bodyGroup = new Container();
  private headGroup = new Container();
  private backLeg = new Container();
  private frontLeg = new Container();
  private backArm = new Container();
  private frontArm = new Container();
  private carryProp = new Container();

  private clock = Math.random() * 10;
  private walkSpeed = 0; // 0 = standing/browsing, >0 = walking

  constructor(style: VillagerStyle) {
    // 1. Soft ground shadow
    const shadow = new Graphics();
    shadow.ellipse(0, 2, 28, 8).fill({ color: 0x3b3518, alpha: 0.28 });
    this.container.addChild(shadow, this.flipGroup);

    const palette = this.getPalette(style);

    // 2. Articulated legs (pivoting at hip y = -34)
    this.backLeg.position.set(4, -34);
    const bLegG = new Graphics();
    bLegG.roundRect(-4.5, 0, 9.5, 30, 4.5).fill(palette.pantsDark);
    bLegG.ellipse(2, 31, 9, 4.8).fill(palette.bootDark);
    this.backLeg.addChild(bLegG);

    this.frontLeg.position.set(-4, -34);
    const fLegG = new Graphics();
    fLegG.roundRect(-4.5, 0, 9.5, 30, 4.5).fill(palette.pants);
    fLegG.ellipse(2, 31, 9.5, 5).fill(palette.boot);
    this.frontLeg.addChild(fLegG);

    this.flipGroup.addChild(this.backLeg, this.frontLeg);

    // 3. Body group (backArm BEHIND torso, frontArm IN FRONT!)
    this.bodyGroup.position.set(0, -32);

    // 3a. Far/back arm behind torso
    this.backArm.position.set(10, -44);
    const bArm = new Graphics();
    bArm.roundRect(-4, -3, 8.5, 22, 4.2).fill(palette.sleeveDark);
    bArm.circle(0, 19, 4.4).fill(0xe6c395);
    this.backArm.addChild(bArm);
    this.bodyGroup.addChild(this.backArm);

    // 3b. Torso / dress / medieval tunic
    const torso = new Graphics();
    if (style === "woman_basket" || style === "maiden_cloak") {
      // Flared village dress / skirt + apron
      torso.poly([-14, -52, 14, -52, 22, 16, -22, 16]).fill(palette.tunic);
      torso.roundRect(-15, -52, 30, 26, 10).fill(palette.shirt);
      // Corset / vest bodice
      torso.roundRect(-13, -46, 26, 22, 6).fill(palette.tunic);
      // Warm cream apron over front of skirt
      torso.poly([-8, -22, 13, -22, 17, 13, -10, 13]).fill(palette.apron);
      // Sash waist tie
      torso.roundRect(-15, -26, 30, 6, 3).fill(palette.accent);
    } else {
      // Townsman medieval tunic + leather belt + capelet
      torso.roundRect(-17, -54, 34, 54, 12).fill(palette.tunic);
      torso.roundRect(-17, -14, 34, 8, 3).fill(0x523018);
      torso.roundRect(-3, -15, 8, 10, 2).fill(0xe6ba4c);
      // Cozy shoulder collar
      torso.roundRect(-16, -55, 32, 11, 5).fill(palette.accent);
    }
    this.bodyGroup.addChild(torso);

    // 3c. Head + medieval headwear
    this.headGroup.position.set(1, -56);
    const head = new Graphics();
    head.ellipse(1, -15, 14.5, 15.5).fill(0xfce0b6);
    // Friendly brown eye & subtle brow (facing right)
    head.ellipse(7, -17, 2.1, 2.8).fill(0x4d2e1a);
    head.moveTo(4, -22).lineTo(11, -22.5).stroke({ color: 0x5c3720, width: 2.1 });
    head.ellipse(13, -13, 3.8, 3).fill(0xebb088);
    head.circle(9, -10, 3.2).fill({ color: 0xf29f80, alpha: 0.62 });

    if (style === "woman_basket") {
      // Warm chestnut hair bun + terracotta village headscarf
      head.circle(-13, -15, 7).fill(0x633b20);
      head
        .moveTo(-16, -15)
        .quadraticCurveTo(-14, -34, 2, -33)
        .quadraticCurveTo(16, -32, 15, -22)
        .quadraticCurveTo(2, -26, -10, -14)
        .closePath()
        .fill(0xc2542d);
      head.poly([-14, -14, -6, -14, -12, -2]).fill(0xa84321);
    } else if (style === "maiden_cloak") {
      // Golden braided hair + woven straw village bonnet
      head.ellipse(-10, -10, 6.5, 10).fill(0xc98a38);
      head.ellipse(0, -28, 22, 6.5).fill(0xe3b854);
      head.ellipse(0, -31, 13, 8).fill(0xedd077);
      head.roundRect(-12, -31, 24, 4, 2).fill(0xb84828);
    } else {
      // Townsman hair + cozy brown wool cap + neat mustache
      head.ellipse(9, -8, 5, 2.4).fill(0x5c3720);
      head.roundRect(-14, -27, 28, 6, 3).fill(0x5c3720);
      head
        .moveTo(-16, -24)
        .quadraticCurveTo(-10, -40, 6, -38)
        .quadraticCurveTo(18, -36, 17, -24)
        .closePath()
        .fill(0x6e4724);
      head.roundRect(-15, -26, 33, 5, 2.5).fill(0x4f3016);
    }
    this.headGroup.addChild(head);
    this.bodyGroup.addChild(this.headGroup);

    // 3d. Near/front arm (in front of torso) + carried basket/parcel
    this.frontArm.position.set(-9, -43);
    const fArm = new Graphics();
    fArm.roundRect(-4, -3, 8.5, 22, 4.2).fill(palette.sleeve);
    fArm.circle(0.5, 19, 4.4).fill(0xfce0b6);

    const propG = new Graphics();
    if (style === "woman_basket" || style === "maiden_cloak") {
      // Woven market basket hanging from hand
      propG
        .moveTo(-8, 18)
        .arc(0, 18, 8, Math.PI, Math.PI * 2)
        .stroke({ color: 0x7d4e20, width: 2.5 });
      propG.poly([-12, 18, 12, 18, 9, 34, -9, 34]).fill(0xbd8848);
      propG.moveTo(-10, 24).lineTo(10, 24).stroke({ color: 0x8c5e28, width: 1.5 });
      propG.moveTo(-9, 29).lineTo(9, 29).stroke({ color: 0x8c5e28, width: 1.5 });
      // Peeking fresh produce inside basket!
      propG.circle(-4, 16, 4.5).fill(0xd64b31);
      propG.circle(4, 16, 4).fill(0xe8bd48);
      propG.ellipse(0, 14, 4, 3).fill(0x5c9c3d);
    } else {
      // Linen-wrapped market parcel carried under arm
      propG.roundRect(-5, 15, 22, 15, 4).fill(0xf0dfc0);
      propG.roundRect(-5, 21, 22, 3, 1).fill(0x8a4d22);
      propG.roundRect(4, 15, 3, 15, 1).fill(0x8a4d22);
    }
    this.carryProp.addChild(propG);
    this.frontArm.addChild(fArm, this.carryProp);
    this.bodyGroup.addChild(this.frontArm);

    this.flipGroup.addChild(this.bodyGroup);
  }

  private getPalette(style: VillagerStyle) {
    if (style === "woman_basket") {
      return {
        tunic: 0x59783b,
        shirt: 0xf7e8c8,
        apron: 0xf2e3c2,
        accent: 0xb84c2a,
        sleeve: 0xf7e8c8,
        sleeveDark: 0xdfd0b2,
        pants: 0x453020,
        pantsDark: 0x362417,
        boot: 0x5c3419,
        bootDark: 0x472712,
      };
    }
    if (style === "maiden_cloak") {
      return {
        tunic: 0xa64632,
        shirt: 0xf7ebd2,
        apron: 0xede0c2,
        accent: 0x4b6e3c,
        sleeve: 0xf7ebd2,
        sleeveDark: 0xdfd0b4,
        pants: 0x473322,
        pantsDark: 0x362619,
        boot: 0x63391d,
        bootDark: 0x4d2b15,
      };
    }
    return {
      tunic: 0xc98f3a,
      shirt: 0xf5e5c2,
      apron: 0xf2e2be,
      accent: 0x4b6b3c,
      sleeve: 0xc98f3a,
      sleeveDark: 0xa6732a,
      pants: 0x3b4d52,
      pantsDark: 0x2c3b40,
      boot: 0x593218,
      bootDark: 0x452611,
    };
  }

  public setFacing(dir: 1 | -1): void {
    this.flipGroup.scale.x = dir;
  }

  public setWalking(speedNorm: number): void {
    this.walkSpeed = speedNorm;
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;

    if (this.walkSpeed > 0.05) {
      const stride = Math.sin(this.clock * 6.4) * 0.42 * this.walkSpeed;
      const bounce = Math.abs(Math.cos(this.clock * 6.4)) * 3.2 * this.walkSpeed;

      this.frontLeg.rotation = stride;
      this.backLeg.rotation = -stride;
      this.frontArm.rotation = -stride * 0.55 - 0.15;
      this.backArm.rotation = stride * 0.65;
      this.bodyGroup.y = -32 - bounce;
      this.bodyGroup.rotation = 0.03 * this.walkSpeed;
      this.headGroup.rotation = Math.sin(this.clock * 3.2) * 0.03;
      this.carryProp.rotation = -this.frontArm.rotation * 0.55;
    } else {
      // Relaxed standing / browsing / chatting motion
      this.frontLeg.rotation *= 0.85;
      this.backLeg.rotation *= 0.85;
      this.bodyGroup.y = -32 + Math.sin(this.clock * 2.0) * 1.4;
      this.bodyGroup.rotation = Math.sin(this.clock * 1.1) * 0.018;
      this.headGroup.rotation = Math.sin(this.clock * 1.45) * 0.05;
      this.frontArm.rotation = -0.22 + Math.sin(this.clock * 1.6) * 0.06;
      this.backArm.rotation = -0.1 + Math.sin(this.clock * 1.3) * 0.05;
      this.carryProp.rotation = -this.frontArm.rotation * 0.6;
    }
  }
}

