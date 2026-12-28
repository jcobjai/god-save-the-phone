import * as THREE from 'three';
import type { BikeView } from '../render/BikeView';
import { BODY } from '../render/bodyKit';
import type { Outfit } from '../render/Figures';
import { Person, Rig, type ShapeWanted, finish, outfitShapes } from './People';
import { HEAD_SCALE, JOINT } from './skeleton';

/** The snatcher: what the finely sculpted one wears, and who the cast's is (`recipe`). */
export const RIDER_OUTFIT: Outfit = {
  recipe: 'player',
  torso: 'jacket', torsoTile: 'fig_hoodie', armTile: 'fig_sleeve', legTile: 'fig_jeans', faceTile: 'fig_face', hair: 'hood' as Outfit['hair'], hairTile: 'fig_knit',
  top: 0x2c2f38, arms: 0x2c2f38, legs: 0x23304a, hairColor: 0x2c2f38, skin: 0xb98258, pack: 0x4a3a6a, packTile: 'fig_pack', build: 1, height: 1, mask: true,
};

/** What `fineRider` needs made: the finest first, which take longest. */
export const riderShapes = (): ShapeWanted[] => outfitShapes(RIDER_OUTFIT, [0, 2]);

/** The player, finely, on whatever is being ridden. */
export function fineRider(view: BikeView): THREE.Group {
  const p = new Person(RIDER_OUTFIT);
  p.detailNow(0);
  p.grip(true, true);
  const rig = new Rig();
  const tmp = new THREE.Matrix4();
  view.fine = {
    tint: (c) => p.setTint(c),
    outfit: (c) => p.setTop(c ?? RIDER_OUTFIT.top),
    pose: (j) => {
      rig.at[JOINT.pelvis]!.copy(j.hips);
      rig.at[JOINT.chest]!.copy(j.chest);
      rig.at[JOINT.head]!.copy(j.head).multiply(tmp.makeTranslation(0, 0.047, 0)).multiply(tmp.makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE));
      for (const R of [0, 1]) {
        rig.at[JOINT.thighL + R]!.copy(j.thighs[R]!);
        rig.at[JOINT.shinL + R]!.copy(j.shins[R]!);
        rig.at[JOINT.upperL + R]!.copy(j.uppers[R]!);
        rig.at[JOINT.foreL + R]!.copy(j.fores[R]!);
      }
      finish(rig, 0, 0, 0, 0, tmp);
      // Feet flat on the pedals, whatever the shin is doing.
      for (const R of [0, 1]) {
        const f = rig.at[JOINT.footL + R]!;
        tmp.copy(j.hips).setPosition(0, 0, 0);
        const e = f.elements;
        const [x, y, z] = [e[12]!, e[13]!, e[14]!];
        f.copy(tmp).setPosition(x, y, z);
      }
      p.pose(rig);
    },
  };
  void BODY;
  return p.root;
}
