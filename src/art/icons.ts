import { Container, Graphics } from "pixi.js";
import type { ItemId, ShopItemId } from "../types";

export type HudIconKind =
  | "satchel"
  | "hunger"
  | "energy"
  | "sun"
  | "coin"
  | "sound_on"
  | "sound_off"
  | "reset"
  | "compass";

/**
 * Hand-crafted medieval-village flat-gouache item illustrations
 * normalized to 48x48 (centered at 0,0) and scaled to `size`.
 */
export function createItemIcon(id: ItemId, size = 40): Container {
  const root = new Container();
  const g = new Graphics();

  switch (id) {
    case "ore": {
      // Chunky raw mineral ore rock with glinting gold & iron crystal veins (replaces mine cart!)
      // Ground shadow
      g.ellipse(0, 16, 17, 5).fill({ color: 0x1a0e06, alpha: 0.35 });
      // Back dark slate rock
      g.poly([-18, 12, -19, -4, -7, -17, 8, -16, 19, -2, 16, 14, -4, 17]).fill(0x524c48);
      // Mid stone facet
      g.poly([-16, 11, -13, -7, -2, -15, 11, -9, 15, 7, 3, 15]).fill(0x6b645e);
      // Warm sunlit top-left rock face
      g.poly([-13, -6, -3, -15, 7, -11, -1, -1, -11, 2]).fill(0x827a72);
      // Deep stone shadow face
      g.poly([4, -4, 17, -2, 15, 12, 2, 15]).fill(0x45403c);
      // Glowing golden-copper ore crystal chunks embedded in rock
      g.poly([-10, -2, -4, -9, 2, -2, -3, 5]).fill(0xe6b43c);
      g.poly([-8, -2, -4, -7, 0, -2]).fill(0xffe794);
      g.poly([5, -6, 12, -9, 14, -1, 7, 2]).fill(0xd99e2e);
      g.poly([7, -5, 11, -7, 12, -2]).fill(0xffe184);
      g.poly([-2, 6, 5, 3, 9, 10, 1, 13]).fill(0xe6b43c);
      g.poly([0, 7, 5, 5, 7, 9]).fill(0xffea9e);
      // Little specular glint stars
      g.circle(-4, -5, 1.5).fill(0xfffbe0);
      g.circle(10, -5, 1.3).fill(0xfffbe0);
      break;
    }

    case "wheat": {
      // Tied golden wheat sheaf
      g.ellipse(0, 17, 13, 4.5).fill({ color: 0x1a0e06, alpha: 0.3 });
      // Stalks fanning slightly
      const stalks = [
        { x1: -4, y1: 16, x2: -13, y2: -13 },
        { x1: -1, y1: 17, x2: -4, y2: -17 },
        { x1: 1, y1: 17, x2: 5, y2: -17 },
        { x1: 4, y1: 16, x2: 13, y2: -12 },
      ];
      for (const s of stalks) {
        g.moveTo(s.x1, s.y1).lineTo(s.x2, s.y2).stroke({
          color: 0xc99630,
          width: 3,
          cap: "round",
        });
      }
      // Plump golden grain heads
      const drawEar = (cx: number, cy: number, tilt: number) => {
        const cos = Math.cos(tilt);
        const sin = Math.sin(tilt);
        for (let i = 0; i < 4; i++) {
          const dy = i * 4.5 - 6;
          const px = cx - dy * sin;
          const py = cy + dy * cos;
          g.ellipse(px - 2.6 * cos, py - 2.6 * sin, 3.2, 2).fill(0xe8bc48);
          g.ellipse(px + 2.6 * cos, py + 2.6 * sin, 3.2, 2).fill(0xf7d874);
        }
      };
      drawEar(-11, -9, -0.32);
      drawEar(-3, -12, -0.1);
      drawEar(5, -12, 0.12);
      drawEar(11, -8, 0.34);
      // Rustic terracotta twine tie around middle
      g.roundRect(-8, 4, 16, 5.5, 2.5).fill(0xb84c2a);
      g.roundRect(-7, 5, 14, 2, 1).fill(0xd96e46);
      break;
    }

    case "cucumber": {
      // Plump crisp garden cucumber with leafy curl
      g.ellipse(0, 15, 16, 5).fill({ color: 0x1a0e06, alpha: 0.3 });
      // Main curved cucumber body (angled nicely)
      g.moveTo(-14, 9)
        .quadraticCurveTo(-2, -1, 13, -11)
        .stroke({ color: 0x3b6e28, width: 15, cap: "round" });
      g.moveTo(-13, 8)
        .quadraticCurveTo(-2, -2, 12, -11)
        .stroke({ color: 0x57943a, width: 12, cap: "round" });
      // Lighter crisp highlight ridge
      g.moveTo(-10, 5)
        .quadraticCurveTo(-2, -3, 9, -10)
        .stroke({ color: 0x82bf56, width: 4, cap: "round" });
      // Subtle cucumber seeds/bumps
      g.circle(-7, 6, 1.5).fill(0x2f591f);
      g.circle(0, 1, 1.5).fill(0x2f591f);
      g.circle(7, -5, 1.5).fill(0x2f591f);
      g.circle(-2, 7, 1.3).fill(0x3b6e28);
      // Little stem & bright garden leaf
      g.moveTo(13, -11).quadraticCurveTo(18, -14, 17, -18).stroke({
        color: 0x69421d,
        width: 2.5,
        cap: "round",
      });
      g.ellipse(15, -14, 5.5, 3).fill(0x6fb045);
      break;
    }

    case "tomato": {
      // Glossy plump heirloom tomato
      g.ellipse(0, 16, 15, 5).fill({ color: 0x1a0e06, alpha: 0.32 });
      // Deep red base & warm highlight
      g.ellipse(0, 2, 17, 15).fill(0xb83822);
      g.ellipse(-1, 0, 15, 13.5).fill(0xd64b31);
      g.ellipse(-6, -4, 6, 4.5).fill({ color: 0xf78c6b, alpha: 0.72 });
      g.circle(-8, -6, 2.2).fill({ color: 0xffe4d6, alpha: 0.85 });
      // Star-shaped leafy green calyx & stem on top
      g.poly([0, -11, -10, -14, -4, -9, -11, -5, -2, -7, 0, -2, 3, -7, 11, -5, 5, -9, 10, -14]).fill(
        0x477d2d
      );
      g.moveTo(0, -10)
        .quadraticCurveTo(2, -16, 5, -18)
        .stroke({ color: 0x5c8f38, width: 3, cap: "round" });
      break;
    }

    case "fish": {
      // Fresh storybook lake trout/perch
      g.ellipse(0, 15, 16, 4.5).fill({ color: 0x1a0e06, alpha: 0.28 });
      // Tail fin
      g.poly([-11, 2, -21, -8, -18, 2, -21, 11]).fill(0x3f7b87);
      // Top & bottom fins
      g.poly([-3, -9, 4, -16, 9, -8]).fill(0x468894);
      g.poly([-4, 8, 2, 14, 6, 8]).fill(0x468894);
      // Plump body
      g.ellipse(2, 1, 16, 10.5).fill(0x5299a6);
      // Silvery-cream belly
      g.ellipse(4, 4, 12.5, 6).fill(0xaadce0);
      // Back sheen
      g.moveTo(-7, -4).quadraticCurveTo(3, -8, 12, -3).stroke({
        color: 0x7ec2cc,
        width: 2.5,
        cap: "round",
      });
      // Gill curve & cute eye
      g.moveTo(9 + Math.cos(Math.PI * 0.65) * 5.5, 1 + Math.sin(Math.PI * 0.65) * 5.5)
        .arc(9, 1, 5.5, Math.PI * 0.65, Math.PI * 1.35)
        .stroke({
          color: 0x356973,
          width: 2,
        });
      g.circle(12, -2, 2.5).fill(0x1f2e30);
      g.circle(12.8, -2.8, 0.9).fill(0xffffff);
      break;
    }

    case "salad": {
      // Wooden village bowl overflowing with fresh lettuce, cucumber & tomato
      g.ellipse(0, 16, 16, 5).fill({ color: 0x1a0e06, alpha: 0.34 });
      // Leafy greens mound behind rim
      g.circle(-10, -4, 8).fill(0x528f34);
      g.circle(10, -4, 8).fill(0x4b852f);
      g.circle(0, -8, 9.5).fill(0x69ab44);
      g.circle(-4, -3, 7).fill(0x7cc255);
      // Cucumber slices & cherry tomato wedges tucked into salad
      g.circle(-8, -7, 4.5).fill(0x3f7529);
      g.circle(-8, -7, 3).fill(0xa8db86);
      g.circle(7, -6, 4.8).fill(0xc9422a);
      g.circle(6, -7.5, 1.5).fill(0xf58e71);
      g.circle(0, -12, 4).fill(0xd64b31);
      // Carved wooden bowl front
      g.moveTo(-18, -1)
        .quadraticCurveTo(-17, 15, 0, 15)
        .quadraticCurveTo(17, 15, 18, -1)
        .closePath()
        .fill(0x8c5124);
      g.moveTo(-16, 1)
        .quadraticCurveTo(-14, 12, 0, 12)
        .quadraticCurveTo(14, 12, 16, 1)
        .closePath()
        .fill(0xa36230);
      // Bowl rim & wood grain curve
      g.ellipse(0, -1, 18, 4.2).fill(0xb8763e);
      g.ellipse(0, -1, 15, 2.6).fill(0x693a17);
      g.moveTo(-9, 8).quadraticCurveTo(0, 11, 9, 8).stroke({
        color: 0x6b3a17,
        width: 1.6,
      });
      break;
    }

    case "fries": {
      // Crispy golden fried fish on a rustic wooden plate with lemon & herb
      g.ellipse(0, 15, 19, 6).fill({ color: 0x1a0e06, alpha: 0.32 });
      // Wooden trencher plate
      g.ellipse(0, 7, 20, 10).fill(0x8c5326);
      g.ellipse(0, 6, 16.5, 7.5).fill(0xa86938);
      // Golden crispy fried fish
      g.poly([-11, 2, -19, -5, -16, 2, -19, 8]).fill(0xb86c1f);
      g.ellipse(1, 1, 14, 8.5).fill(0xd68429);
      g.ellipse(2, -1, 11.5, 6).fill(0xebaa4b);
      // Crispy golden grill/sear marks
      g.moveTo(-5, -3).lineTo(-2, 4).stroke({ color: 0x8f4e14, width: 2, cap: "round" });
      g.moveTo(1, -4).lineTo(4, 4).stroke({ color: 0x8f4e14, width: 2, cap: "round" });
      g.moveTo(7, -3).lineTo(9, 3).stroke({ color: 0x8f4e14, width: 2, cap: "round" });
      // Lemon wedge & parsley leaf
      g.moveTo(-12.5, 9).arc(-6, 9, 6.5, Math.PI, Math.PI * 2).closePath().fill(0xf5d658);
      g.moveTo(-10.5, 9).arc(-6, 9, 4.5, Math.PI, Math.PI * 2).closePath().fill(0xfff0a6);
      g.ellipse(11, 7, 4.5, 2.5).fill(0x5da13d);
      break;
    }

    case "bread": {
      // Warm hearth-baked medieval sourdough loaf
      g.ellipse(0, 15, 18, 5.5).fill({ color: 0x1a0e06, alpha: 0.34 });
      // Crust bottom
      g.roundRect(-18, -1, 36, 14, 6).fill(0x9c551c);
      // Plump golden domed top
      g.ellipse(0, 0, 18, 13).fill(0xc97b32);
      g.ellipse(-2, -3, 14, 9).fill(0xe39e4b);
      // Flour-dusted highlight
      g.ellipse(-4, -6, 9, 4.5).fill({ color: 0xfae6bd, alpha: 0.55 });
      // Classic diagonal baker's score slashes
      g.moveTo(-9, -7).quadraticCurveTo(-5, -4, -3, 0).stroke({
        color: 0x854414,
        width: 2.5,
        cap: "round",
      });
      g.moveTo(-1, -9).quadraticCurveTo(3, -5, 5, 0).stroke({
        color: 0x854414,
        width: 2.5,
        cap: "round",
      });
      g.moveTo(7, -7).quadraticCurveTo(10, -4, 11, 1).stroke({
        color: 0x854414,
        width: 2.5,
        cap: "round",
      });
      break;
    }

    case "soup": {
      // Hearty earthenware village stew crock with steam
      g.ellipse(0, 16, 15, 5).fill({ color: 0x1a0e06, alpha: 0.35 });
      // Crock handles
      g.moveTo(-14, 7.5)
        .arc(-14, 2, 5.5, Math.PI * 0.5, Math.PI * 1.5)
        .stroke({
          color: 0x703c1e,
          width: 3.5,
        });
      g.moveTo(14, -3.5)
        .arc(14, 2, 5.5, -Math.PI * 0.5, Math.PI * 0.5)
        .stroke({
          color: 0x703c1e,
          width: 3.5,
        });
      // Earthenware pot belly
      g.ellipse(0, 5, 15.5, 12.5).fill(0x7d4423);
      g.ellipse(-3, 4, 11, 9.5).fill(0x94532c);
      // Rim
      g.ellipse(0, -4, 16, 5.5).fill(0x633419);
      // Rich amber-orange stew inside
      g.ellipse(0, -4, 13.5, 4).fill(0xd9792b);
      g.ellipse(-2, -4.5, 9, 2.4).fill(0xf09c48);
      // Floating herb leaf & stew chunks
      g.circle(-5, -4, 2.4).fill(0xc93f28);
      g.ellipse(4, -4, 3.2, 1.8).fill(0x69ab44);
      g.circle(0, -3, 2).fill(0xf7e1a8);
      // Little curling cream steam wisps
      g.moveTo(-5, -10).quadraticCurveTo(-8, -14, -4, -18).stroke({
        color: 0xfff3d6,
        width: 2,
        alpha: 0.78,
        cap: "round",
      });
      g.moveTo(4, -11).quadraticCurveTo(7, -15, 3, -19).stroke({
        color: 0xfff3d6,
        width: 2,
        alpha: 0.72,
        cap: "round",
      });
      break;
    }
  }

  root.addChild(g);
  root.scale.set(size / 48);
  return root;
}

/**
 * Hand-crafted medieval merchant supply icons for Village Market shop cards.
 */
export function createShopIcon(id: ShopItemId, size = 40): Container {
  const root = new Container();
  const g = new Graphics();

  switch (id) {
    case "coffee": {
      // Corked apothecary amber energy tonic bottle
      g.ellipse(0, 17, 13, 4.5).fill({ color: 0x1a0e06, alpha: 0.3 });
      // Glass bottle body
      g.circle(0, 5, 14).fill(0x4a3320);
      g.circle(0, 5, 12.5).fill(0xc98a32);
      // Glowing golden elixir level inside
      g.circle(0, 7, 11).fill(0xe8a838);
      g.ellipse(0, 2, 10, 3.5).fill(0xffdf80);
      // Bottle neck & cork stopper
      g.roundRect(-5, -13, 10, 9, 3).fill(0x75593e);
      g.roundRect(-6.5, -13, 13, 3.5, 1.5).fill(0x8f6e4e);
      g.roundRect(-4, -19, 8, 7, 2).fill(0xb87e42);
      // Glass specular shine & twine label
      g.ellipse(-6, 2, 3, 6).fill({ color: 0xfff8dc, alpha: 0.55 });
      g.roundRect(-8, 4, 16, 7, 2).fill(0xf5e5c2);
      g.moveTo(-4, 7.5).lineTo(4, 7.5).stroke({ color: 0x8f4e1c, width: 1.8 });
      break;
    }

    case "ration": {
      // Linen-wrapped medieval traveler's parcel with bread & cheese
      g.ellipse(0, 16, 17, 5).fill({ color: 0x1a0e06, alpha: 0.3 });
      // Warm cloth bundle
      g.roundRect(-16, -6, 32, 22, 7).fill(0xe6d2a5);
      g.roundRect(-15, -5, 30, 18, 6).fill(0xf5e6c4);
      // Peeking golden cheese & bread crust on top
      g.poly([-10, -5, 10, -5, 6, -15, -6, -13]).fill(0xe8b843);
      g.circle(-1, -9, 2).fill(0xc99428);
      g.ellipse(-8, -5, 7, 5).fill(0xc97b32);
      // Crossed leather twine straps & knot
      g.roundRect(-16, 2, 32, 4, 2).fill(0x85491e);
      g.roundRect(-2.5, -6, 5, 22, 2).fill(0x85491e);
      g.circle(0, 4, 4).fill(0xa8602c);
      break;
    }

    case "seed_pack": {
      // Slatted wooden harvest crate overflowing with crops
      g.ellipse(0, 17, 17, 5).fill({ color: 0x1a0e06, alpha: 0.32 });
      // Peeking produce inside crate
      g.circle(-8, -6, 6.5).fill(0xd64b31);
      g.ellipse(0, -8, 6, 8).fill(0x57943a);
      g.circle(9, -6, 6).fill(0xe8bc48);
      g.circle(6, -10, 4).fill(0xf7d874);
      // Wooden crate front planks
      g.roundRect(-17, -3, 34, 20, 4).fill(0x8c5124);
      g.roundRect(-16, -1, 32, 5.5, 2).fill(0xa86734);
      g.roundRect(-16, 6.5, 32, 5.5, 2).fill(0x9e5e2c);
      g.roundRect(-16, 13, 32, 4, 1.5).fill(0x80481e);
      // Vertical corner posts & iron nails
      g.roundRect(-17, -3, 5, 20, 2).fill(0x6e3d19);
      g.roundRect(12, -3, 5, 20, 2).fill(0x6e3d19);
      g.circle(-14.5, 1, 1.3).fill(0xd9b05b);
      g.circle(14.5, 1, 1.3).fill(0xd9b05b);
      g.circle(-14.5, 13, 1.3).fill(0xd9b05b);
      g.circle(14.5, 13, 1.3).fill(0xd9b05b);
      break;
    }
  }

  root.addChild(g);
  root.scale.set(size / 48);
  return root;
}

/**
 * Hand-crafted medieval village HUD icons (replaces system emojis on bars & panels).
 */
export function createHudIcon(kind: HudIconKind, size = 24): Container {
  const root = new Container();
  const g = new Graphics();

  switch (kind) {
    case "satchel": {
      // Leather traveler's satchel with brass clasp
      g.roundRect(-16, -8, 32, 24, 7).fill(0x7d451d);
      g.roundRect(-14, -6, 28, 20, 5).fill(0x995829);
      // Top flap
      g.moveTo(-16, -8)
        .lineTo(16, -8)
        .lineTo(14, 5)
        .quadraticCurveTo(0, 10, -14, 5)
        .closePath()
        .fill(0xb56b34);
      // Handle & brass buckle
      g.moveTo(-7, -8).arc(0, -8, 7, Math.PI, Math.PI * 2).stroke({
        color: 0x693714,
        width: 3.5,
      });
      g.roundRect(-4.5, 2, 9, 8, 2).fill(0xe8ba48);
      g.roundRect(-2, 4.5, 4, 3, 1).fill(0x5c3212);
      break;
    }

    case "hunger": {
      // Cozy roasted drumstick / bread-heart food icon
      g.moveTo(-12, 10).lineTo(10, -10).stroke({ color: 0xf2e1be, width: 6, cap: "round" });
      g.circle(-14, 12, 3.8).fill(0xf2e1be);
      g.circle(-10, 14, 3.8).fill(0xf2e1be);
      // Roasted meat bulb
      g.ellipse(4, -4, 13, 10).fill(0xb85228);
      g.ellipse(3, -6, 10, 7).fill(0xd66b38);
      g.ellipse(0, -8, 4.5, 2.5).fill({ color: 0xffc78f, alpha: 0.7 });
      break;
    }

    case "energy": {
      // Warm golden medieval lightning spark
      g.poly([3, -19, -11, 2, -1, 2, -5, 19, 12, -3, 2, -3]).fill(0xd99b26);
      g.poly([2, -16, -8, 1, 0, 1, -3, 15, 9, -2, 1, -2]).fill(0xffe073);
      break;
    }

    case "sun": {
      // Hand-painted golden medieval sun
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12)
          .lineTo(Math.cos(a) * 18, Math.sin(a) * 18)
          .stroke({ color: 0xe6a830, width: 3.4, cap: "round" });
      }
      g.circle(0, 0, 10.5).fill(0xe8b238);
      g.circle(-1.5, -1.5, 8).fill(0xffdf7a);
      break;
    }

    case "coin": {
      // Stack of stamped medieval gold coins
      g.ellipse(0, 11, 13, 6).fill(0xb8801c);
      g.ellipse(0, 8, 13, 6).fill(0xe6b43c);
      g.ellipse(0, 3, 13, 6).fill(0xc99224);
      g.ellipse(0, 0, 13, 6).fill(0xf2c954);
      g.ellipse(0, -6, 13, 6).fill(0xc99224);
      g.ellipse(0, -9, 13, 6).fill(0xffe07d);
      g.ellipse(0, -9, 8.5, 3.6).stroke({ color: 0xc99224, width: 1.5 });
      break;
    }

    case "sound_on": {
      // Rustic brass horn / speaker
      g.poly([-14, -5, -5, -5, 5, -14, 5, 14, -5, 5, -14, 5]).fill(0xe6b84c);
      g.moveTo(7 + Math.cos(-0.8) * 7, Math.sin(-0.8) * 7)
        .arc(7, 0, 7, -0.8, 0.8)
        .stroke({ color: 0xffe494, width: 2.8, cap: "round" });
      g.moveTo(7 + Math.cos(-0.85) * 13, Math.sin(-0.85) * 13)
        .arc(7, 0, 13, -0.85, 0.85)
        .stroke({ color: 0xe6b84c, width: 2.6, cap: "round" });
      break;
    }

    case "sound_off": {
      g.poly([-14, -5, -5, -5, 5, -14, 5, 14, -5, 5, -14, 5]).fill(0xa88652);
      g.moveTo(9, -6).lineTo(18, 6).stroke({ color: 0xd96857, width: 3.2, cap: "round" });
      g.moveTo(18, -6).lineTo(9, 6).stroke({ color: 0xd96857, width: 3.2, cap: "round" });
      break;
    }

    case "reset": {
      // Curved carved restart arrow
      g.moveTo(Math.cos(-Math.PI * 0.82) * 11.5, 1 + Math.sin(-Math.PI * 0.82) * 11.5)
        .arc(0, 1, 11.5, -Math.PI * 0.82, Math.PI * 0.95)
        .stroke({
          color: 0xffd0c4,
          width: 3.8,
          cap: "round",
        });
      g.poly([-12, -13, -15, -2, -4, -5]).fill(0xffd0c4);
      break;
    }

    case "compass": {
      // Antique brass medieval compass rose
      g.circle(0, 0, 16).fill(0x8c5c22);
      g.circle(0, 0, 13.5).fill(0xf2e2be);
      g.circle(0, 0, 13.5).stroke({ color: 0xc29032, width: 1.8 });
      // North terracotta needle & south slate needle
      g.poly([0, -11, 4, 0, 0, 2, -4, 0]).fill(0xc4482b);
      g.poly([0, 11, 4, 0, 0, -2, -4, 0]).fill(0x475c63);
      g.circle(0, 0, 2.5).fill(0xe8ba48);
      break;
    }
  }

  root.addChild(g);
  root.scale.set(size / 48);
  return root;
}

