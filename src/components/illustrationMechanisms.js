import * as THREE from 'three';
import { smooth } from '../lib/anatomy/motion.js';

// A rounded rise and return, with zero velocity at each end of the gesture.
const pulse = (age, rise, fall) => smooth(0, rise, age) * (1 - smooth(rise, rise + fall, age));

/** Anatomy's object-led motion, applied to the approved Figma/Blender parts.
 * Coin: lift, turn and settle toward its slot. Dashboard: raised chart and keys.
 * Processor: lift its lid for inspection. Referrals: browse individual cards.
 * Laptop: steer the cursor and depress actual keys. Case: hinged flap/handle.
 * Growth: extend the chart columns upward from their bases. No report values change.
 */
export function bindIllustrationMechanisms(model, kind) {
  const root = model.children[0];
  const actors = [];
  const nodes = [];
  root.traverse(node => { if (node.isMesh) nodes.push(node); });

  function actor(name, matches, pose, anchor = 'center') {
    const selected = nodes.filter(node => matches(node.name.replaceAll('_', ' ')));
    if (!selected.length) return;
    const bounds = new THREE.Box3();
    for (const mesh of selected) {
      mesh.geometry.computeBoundingBox(); mesh.updateMatrix();
      bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix));
    }
    const pivot = bounds.getCenter(new THREE.Vector3());
    if (anchor === 'bottom') pivot.y = bounds.min.y;
    if (anchor === 'top') pivot.y = bounds.max.y;
    const group = new THREE.Group(); group.name = `Anatomy ${name}`;
    group.position.copy(pivot); root.add(group);
    for (const mesh of selected) { root.remove(mesh); mesh.position.sub(pivot); group.add(mesh); }
    actors.push({ name, group, pivot, pose });
  }

  // Dimensions are the source vector's world units (100 units = 1 Three unit).
  if (kind === 'piggy-bank') {
    let turnProgress = 1;
    let wasEngaged = false;
    actor('coin', n => n.startsWith('Coin '), (g, s, v) => {
      g.position.y += s * 24 - v.tap * 12;
      // Finish one full turn even on an early exit; never rewind on mouseleave.
      if (v.calm) turnProgress = 1;
      else {
        if (v.engaged && !wasEngaged && turnProgress === 1) turnProgress = 0;
        turnProgress = Math.min(1, turnProgress + v.delta / 1.4);
      }
      wasEngaged = v.engaged;
      // Quintic easing brings angular velocity and acceleration to zero at
      // both ends. Blender's upright Z axis is Y in the exported model.
      const t = turnProgress;
      const turn = t * t * t * (t * (t * 6 - 15) + 10);
      g.rotation.y = turn * Math.PI * 2;
      g.rotation.z = s * v.x * .025;
    });
  } else if (kind === 'domain-expert') {
    actor('expert', n => n.startsWith('Expert '), (g, s, v) => { g.position.y += s * 7 - v.tap * 2; });
    actor('lettering', n => n.startsWith('Raised lettering'), (g, s, v) => { g.position.z += s * 8 + v.tap * 3; });
  } else if (kind === 'work-activity') {
    actor('raised chart', n => /^(Raised area chart|Activity bar |Housing painted)/.test(n), (g, s) => { g.position.z += s * 12; });
    for (const [i, id] of [37, 39, 41].entries()) {
      actor(`window control ${i}`, n => n.startsWith(`Window button ${id} `), (g, s, v) => {
        g.position.z -= pulse(v.age - i * .14, .24, .48) * v.activity * 5;
      });
    }
  } else if (kind === 'project') {
    actor('processor lid', n => /^(Upper module|Processor contacts|Upper screw heads)/.test(n), (g, s) => { g.position.y += s * 24; });
    for (const [i, part] of ['Upper button', 'Lower button'].entries()) {
      actor(part, n => n.startsWith(part), (g, s, v) => { g.position.x -= pulse(v.age - i * .2, .26, .5) * v.activity * 4; });
    }
  } else if (kind === 'referrals') {
    ['Far card', 'Second card', 'Purple card', 'Fourth card', 'Near card'].forEach((part, i) => {
      actor(part, n => n.startsWith(part), (g, s, v) => {
        const selected = 1 - Math.min(1, Math.abs((v.x + 1) * 2 - i));
        g.position.y += s * (6 + selected * 28) + pulse(v.age - i * .12, .3, .6) * v.activity * 11;
      });
    });
  } else if (kind === 'work' || kind === 'community') {
    actor('cursor', n => n.startsWith('Floating cursor'), (g, s, v) => {
      g.position.x += s * v.x * 4;
      g.position.y += s * (16 - v.y * 3) - v.tap * 9;
      g.rotation.z = s * v.x * .015;
    });
    [9, 24, 38, 17, 44, 31].forEach((key, i) => {
      actor(`key ${key}`, n => n.startsWith(`Key ${key} `), (g, s, v) => {
        g.position.y -= pulse(v.age - i * .1, .18, .32) * v.activity * 1.6;
      });
    });
  } else if (kind === 'community-briefcase') {
    actor('handle', n => n.startsWith('Handle painted') || n.startsWith('Handle rear'), (g, s, v) => { g.rotation.x = -.20 * s - .05 * v.tap; }, 'bottom');
    actor('flap', n => /^(Rounded flap|Front clasp)/.test(n), (g, s, v) => { g.rotation.x = -.12 * s - .05 * v.tap; }, 'top');
  } else if (kind === 'growth') {
    ['First column', 'Second column', 'Third column'].forEach((part, i) => {
      const growth = [.30, .40, .55][i];
      actor(part, n => n.startsWith(`${part} `), (g, s) => {
        g.scale.y = 1 + s * growth;
      }, 'bottom');
    });
  }

  return {
    count: actors.length,
    update({ engagement, activity = engagement, engaged = activity > .5, delta = 0, x, y, age, calm }) {
      const values = { x, y, activity, engaged, delta, calm, age: calm ? -1 : age, tap: calm ? 0 : pulse(age, .32, .68) * activity };
      for (const a of actors) {
        a.group.position.copy(a.pivot); a.group.rotation.set(0, 0, 0);
        a.group.scale.set(1, 1, 1);
        a.pose(a.group, engagement, values);
      }
    },
  };
}
