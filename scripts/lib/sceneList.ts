import { TILES } from '../../src/map/tiles';
/** One staged moment. `body` runs in the page with g (the dev Game), step(ticks), place(x, z, heading) and look(x, y, z, heading, pitch). */
export interface Scene {
  name: string;
  time: 'day' | 'dusk' | 'night';
  body: string;
  /** Another stage than Soho (STAGE-DIALS). */
  stage?: 'dials';
  /** Kept as `public/assets/howto/<picture>.jpg` too, without the HUD: a picture for How to play (FB-1226-2). */
  picture?: string;
}

/** `look` at a point rather than along a heading. */
const AT = `const at = (x, y, z, tx, tz, p) => look(x, y, z, Math.atan2(tx - x, -(tz - z)), p);`;

/** Seven Dials and Covent Garden: the hand-built landmarks, the acts and their crowds, Neal Street, a cut-through. */
const DIALS: Scene[] = [
  { name: 'dials-sundial', time: 'day', body: `${AT} place(600, 40, -1); step(120); at(586, 3.2, 40, 572, 25, 0.22); return '';`, stage: 'dials' },
  { name: 'dials-sundial-top', time: 'dusk', body: `${AT} place(600, 40, -1); step(60); at(579, 11, 33, 572, 25, 0.02); return '';`, stage: 'dials' },
  { name: 'dials-market-west', time: 'day', body: `${AT} place(836, 262, 0.9); step(240); at(822, 2.2, 262, 868, 222, 0.22); return '';`, stage: 'dials' },
  { name: 'dials-market-air', time: 'day', body: `${AT} place(836, 262, 0.9); step(60); at(790, 55, 330, 850, 245, -0.75); return '';`, stage: 'dials' },
  { name: 'dials-church', time: 'day', body: `${AT} place(836, 262, 0.9); step(60); at(829, 1.8, 250, 801, 270, 0.38); return '';`, stage: 'dials' },
  { name: 'dials-acts', time: 'day', body: `${AT} place(836, 262, 0.9); step(60 * 60); at(833, 2.6, 247, 824, 253.6, -0.12); return g.gameplay.peds.peds.filter((p) => p.active && p.watch >= 0).length + ' watching';`, stage: 'dials' },
  { name: 'dials-acts-night', time: 'night', body: `${AT} place(836, 262, 0.9); step(60 * 60); at(812, 2.4, 222, 804, 229, -0.1); return g.gameplay.peds.peds.filter((p) => p.active && p.watch >= 0).length + ' watching';`, stage: 'dials' },
  { name: 'dials-neal-street', time: 'day', body: `${AT} place(640, -62, 0.8); step(600); at(672, 3, -22, 620, -80, -0.05); return '';`, stage: 'dials' },
  { name: 'dials-neals-yard', time: 'day', body: `${AT} place(640, -28, 0); step(200); at(648, 2, -20, 620, -46, 0); return '';`, stage: 'dials' },
];

/** STUNTS: up to speed on Oxford Street with nobody driving, then `hands(tick)` on the controls until `until()`; seen from the side. */
const STUNT = `
  place(-300, -176, 1.43);
  g.gameplay.traffic.clear();
  const N = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  const go = (ticks, hands, until = () => false) => { for (let i = 0; i < ticks && !until(); i++) { for (const p of g.gameplay.peds.peds) if (Math.hypot(p.x - g.bike.curr.x, p.z - g.bike.curr.z) < 2) p.active = false; g.bikeInput = { ...N, ...hands(i) }; step(1); } };
  const M = g.bike.motion; const S = () => M.stunt;
  go(130, () => ({ throttle: 1 }));
  const side = (d = 4.2, up = 1.3) => { const b = g.bike.curr; const h = M.heading; look(b.x + Math.cos(h) * d + Math.sin(h) * 0.8, b.y + up, b.z + Math.sin(h) * d - Math.cos(h) * 0.8, h - Math.PI / 2 - 0.19, -0.02); };
  const tap = (i) => ({ stunt: i < 5 });
`;

/** VERSUS (D-043): the player rides into a rival one way or another; seen just after. */
const duel = (how: 'side' | 'head' | 'wheelie' | 'turn'): string => `
  g.areaNext = 1; g.actions.startMatch(1); document.getElementById('opening').classList.remove('show');
  const [me, it] = g.match.entrants; it.brain.step = () => undefined;
  const s = g.match.area.start, H = s.heading, F = [Math.sin(H), -Math.cos(H)], R = [Math.cos(H), Math.sin(H)];
  for (const p of g.gameplay.peds.peds) if (Math.hypot(p.x - s.x, p.z - s.z) < 9) p.active = false;
  const N = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false, stunt: false };
  const put = (e, f, r, h, v) => { e.bike.placeAt({ x: s.x + F[0] * f + R[0] * r, z: s.z + F[1] * f + R[1] * r, heading: h }); Object.assign(e.bike.motion, { vx: Math.sin(h) * v, vz: -Math.cos(h) * v, speed: v }); };
  put(me, -4, 0, H, 9); put(it, 0, 0, ${how === 'side' ? 'H + Math.PI / 2' : how === 'head' ? 'H + Math.PI' : 'H + 0.5'}, ${how === 'head' ? 5 : 0}); g.snapView = true;
  const S = me.bike.motion.stunt; g.bikeInput = N;
  for (let i = 0; i < 40 && it.bike.motion.stun <= 0; i++) { ${how === 'wheelie' ? "Object.assign(S, { mode: 'wheelie', pitch: 0.7, rate: 0 }); g.bikeInput = { ...N, stunt: true };" : how === 'turn' ? "if (i > 3) Object.assign(S, { mode: 'air', air: 1.1, vy: 0, axis: 'spin', dir: 1, turning: true, turned: Math.max(1.2, S.turned) });" : ''} step(1); }
  step(${how === 'side' || how === 'head' ? 9 : 5});
  const b = it.bike.curr; look(b.x + R[0] * 3.9 - F[0] * 0.9, 1.6, b.z + R[1] * 3.9 - F[1] * 0.9, H - Math.PI / 2 + 0.1, -0.12);
  return [me.bike.motion.stun, it.bike.motion.stun, me.rules.score.phonesHeld].join();`;

/** A match of two, the other one asleep, with nobody else about. */
const MATCH = `
  g.areaNext = 1; g.actions.startMatch(1); document.getElementById('opening').classList.remove('show');
  const [me, it] = g.match.entrants; it.brain.step = () => undefined;
  const I = g.gameplay.items, s = g.match.area.start, H = s.heading, F = [Math.sin(H), -Math.cos(H)], R = [Math.cos(H), Math.sin(H)];
  const to = (f, r) => [s.x + F[0] * f + R[0] * r, s.z + F[1] * f + R[1] * r];
  for (const p of g.gameplay.peds.peds) if (Math.hypot(p.x - s.x, p.z - s.z) < 14) p.active = false;
  const put = (e, f, r, h, v) => { const [x, z] = to(f, r); e.bike.placeAt({ x, z, heading: h }); Object.assign(e.bike.motion, { vx: Math.sin(h) * v, vz: -Math.cos(h) * v }); };
  put(me, 0, 0, H, 0); put(it, 30, 3, H, 0); g.snapView = true; step(20);
  const use = (k) => { I.held.length = 0; I.held.push(k); g.match.step(1 / 60, { snatch: false, use: false, vape: false, throw: true }); g.handleEvents(); };`;

/** FB-1226-2: the pictures in How to play. Taken again with `npm run scenes -- --only howto` when the game looks different. */
const HOWTO: Scene[] = [
  // The rider goes to somebody with a phone, not the other way about: people step back to their own line at once.
  { name: 'howto-snatch', picture: 'snatch', time: 'day', body: `${AT} place(-300, -176, 1.43); g.gameplay.traffic.clear(); step(120);
    const G = g.gameplay, b = g.bike.curr, ps = G.peds.peds, d = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
    const p = ps.filter((q) => q.active && q.robbed < 0 && q.state === 'using_phone' && q.tier === 'standard' && d(q, b) < 60).sort((q, r) => d(q, b) - d(r, b))[0];
    const H = g.bike.motion.heading, F = [Math.sin(H), -Math.cos(H)], R = [Math.cos(H), Math.sin(H)], to = (f, r) => [p.x + F[0] * f + R[0] * r, p.z + F[1] * f + R[1] * r];
    for (const q of ps) if (q !== p && q.active && d(q, p) < 4) q.active = false;
    p.timer = 9; const [x, z] = to(-0.5, -1.25); g.bike.placeAt({ x, z, heading: H }); g.snapView = true;
    G.step(1 / 60, true); g.handleEvents(); g.updateView(1 / 60); step(8);
    const [cx, cz] = to(2.1, -2.1); const [tx, tz] = to(-0.3, -0.05); at(cx, 1.7, cz, tx, tz, -0.08); return [p.state, G.score.phonesHeld, x, z].join();` },
  { name: 'howto-bank', picture: 'bank', time: 'day', body: `${AT} const G = g.gameplay; G.score.bag.push({ tier: 'standard', value: 100 }); G.score.phonesHeld = 1;
    const s = G.stashes.slice().sort((a, b) => Math.hypot(a.x + 100, a.z + 100) - Math.hypot(b.x + 100, b.z + 100))[0]; place(s.x, s.z, s.h ?? 0); step(90);
    const h = g.bike.motion.heading; look(s.x - Math.sin(h) * 4.2 - Math.cos(h) * 2.4, 2.2, s.z + Math.cos(h) * 4.2 - Math.sin(h) * 2.4, h + 0.42, -0.14); return JSON.stringify(s);` },
  { name: 'howto-spend', picture: 'spend', time: 'day', body: `${AT} const v = g.city.nav.venues.filter((q) => q.kind === 'bikes')[0]; g.profile.cash = 1900;
    const ox = Math.sin(v.h), oz = -Math.cos(v.h), ax = Math.cos(v.h), az = Math.sin(v.h); place(v.x + ox * 2.5 - ax * 1.5, v.z + oz * 2.5 - az * 1.5, v.h + Math.PI / 2); step(90);
    at(v.x + ox * 6.2 + ax * 3.4, 2, v.z + oz * 6.2 + az * 3.4, v.x, v.z, 0.02); return v.name;` },
  { name: 'howto-hide', picture: 'hide', time: 'day', body: `${AT} const m = g.gameplay.cuts.mouths.find((q) => q.cut.name === 'MARKET COURT' && q.cut.signs.length); const c = m.cut.path, n = Math.hypot(c[0][0] - m.x, c[0][1] - m.z) < 5 ? c[1] : c[c.length - 2];
    const h = Math.atan2(n[0] - m.x, -(n[1] - m.z)); place(m.x - Math.sin(h) * 4, m.z + Math.cos(h) * 4, h); step(60); look(m.x - Math.sin(h) * 10 + Math.cos(h) * 1.2, 2.4, m.z + Math.cos(h) * 10 + Math.sin(h) * 1.2, h - 0.1, 0.02); return JSON.stringify([m.x, m.z, h]);` },
  { name: 'howto-hop', picture: 'hop', time: 'day', body: `${STUNT} go(60, (i) => ({ throttle: 1, ...tap(i) }), () => S().air > 1.3); side(3.9, 1.7); return '';` },
  { name: 'howto-flip', picture: 'flip', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { brake: 1 } : {}) }), () => S().turned > 2.2); side(3.9, 1.9); return '';` },
  { name: 'howto-wheelie', picture: 'wheelie', time: 'day', body: `${STUNT} go(90, () => ({ throttle: S().pitch < 0.6 ? 1 : 0, stunt: true }), () => S().pitch > 0.7); side(3.9, 1.3); return '';` },
  { name: 'howto-side', picture: 'side', time: 'day', body: duel('side') },
  { name: 'howto-head', picture: 'head', time: 'day', body: duel('head') },
  { name: 'howto-ram', picture: 'ram', time: 'day', body: duel('wheelie') },
  { name: 'howto-leap', picture: 'leap', time: 'day', body: duel('turn') },
];

/** ITEMS: on Oxford Street, stopped, people about, holding what `hold` says; `press` is X, `row` lays all five out ahead. */
const ITEM = `${AT}
  place(-300, -176, 1.43);
  g.gameplay.traffic.clear();
  step(120);
  const G = g.gameplay; const I = G.items; const b = { x: g.bike.curr.x, y: g.bike.curr.y, z: g.bike.curr.z }; const H = g.bike.motion.heading;
  const F = [Math.sin(H), -Math.cos(H)]; const R = [Math.cos(H), Math.sin(H)];
  const to = (f, r) => [b.x + F[0] * f + R[0] * r, b.z + F[1] * f + R[1] * r];
  const press = (k) => { I.held.length = 0; I.held.push(k); G.step(1 / 60, false, false, false, true); step(1); };
  const from = (f, r, y, tf = 0, tr = 0, p = -0.1) => { const [x, z] = to(f, r); const [tx, tz] = to(tf, tr); at(x, b.y + y, z, tx, tz, p); };
  const officer = (f, r, kind = 'foot') => { G.wanted.heat = 40; G.wanted.stars = 1; G.wanted.golden = false; const u = G.police.units.find((q) => !q.active); const [x, z] = to(f, r); Object.assign(u, { active: true, kind, state: 'chase', mode: 'direct', sees: true, stun: 0, slot: 0, timer: 0, x, z, px: x, pz: z, y: 0, heading: H, pheading: H, speed: 0 }); G.police.track(g.bike.curr.x, g.bike.curr.z); return u; };
  const crowd = (n, d) => { const near = G.peds.peds.filter((p) => p.active && p.robbed < 0).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, n); near.forEach((p, i) => { const a = (i / n) * Math.PI * 2 + 0.3; const [x, z] = to(Math.cos(a) * d(i), Math.sin(a) * d(i)); Object.assign(p, { hasPhone: true, state: 'using_phone', timer: 9, x, z, px: x, pz: z }); }); };
`;

export const SCENES: readonly Scene[] = [
  ...HOWTO,
  {
    name: 'courier',
    time: 'day',
    body: `${AT}
      const c = g.gameplay.courier;
      place(c.x - 12, c.z + 10, 0.4);
      step(90);
      const nx = Math.cos(c.heading), nz = Math.sin(c.heading);
      at(c.x + nx * 4.2 + Math.sin(c.heading) * 1.5, 1.5, c.z + nz * 4.2 - Math.cos(c.heading) * 1.5, c.x, c.z, 0.05);
      return 'courier at ' + c.x.toFixed(0) + ',' + c.z.toFixed(0) + ' stash ' + g.gameplay.stashes.filter((q) => q.kind === 'courier').length + ' favoured ' + g.gameplay.favouredVenue()?.name;`,
  },
  {
    name: 'g1-tea-posts',
    time: 'day',
    body: `
      const v = g.city.nav.venues.find((q) => q.kind === 'cafe');
      place(v.x + Math.sin(v.h) * 34, v.z - Math.cos(v.h) * 34, 0);
      step(60);
      look(v.x + Math.sin(v.h) * 5 + 2, 1.7, v.z - Math.cos(v.h) * 5, v.h + Math.PI - 0.25, 0.02);
      const posts = g.gameplay.police.units.filter((u) => u.active && u.state === 'post');
      const p = posts[0];
      if (p) look(p.x + Math.sin(p.heading + 0.5) * 3.6, 1.7, p.z - Math.cos(p.heading + 0.5) * 3.6, p.heading + 0.5 + Math.PI, 0);
      return posts.map((u) => u.vignette + '@' + u.x.toFixed(0) + ',' + u.z.toFixed(0)).join(' ');`,
  },
  {
    name: 'g1-five-stars',
    time: 'night',
    body: `
      place(230, -160, 1.45);
      step(30);
      g.gameplay.wanted.heat = 190; g.gameplay.wanted.stars = 4;
      g.gameplay.police.report(230, -160);
      for (let i = 0; i < 1400; i++) { g.gameplay.wanted.heat = 190; if (i > 5) g.gameplay.wanted.stars = 5; g.gameplay.police.bustMeter = 0; step(1); }
      g.gameplay.say('cancelled', true); step(1);
      const h = g.gameplay.heli;
      const d = g.gameplay.police.units.find((u) => u.active && u.kind === 'dog');
      look(g.bike.curr.x - 14, 5, g.bike.curr.z + 30, 0.35, 0.28);
      return 'heli ' + h.active + ' sees ' + h.sees + ' dog ' + (d ? d.state : 'none');`,
  },
  {
    name: 'g1-dog',
    time: 'day',
    body: `
      place(60, -190, 1.45);
      for (let i = 0; i < 1400; i++) { g.gameplay.wanted.heat = 190; g.gameplay.wanted.stars = 5; g.gameplay.police.bustMeter = 0; step(1); }
      const d = g.gameplay.police.units.find((u) => u.active && u.kind === 'dog');
      if (!d) return 'no dog';
      look(d.x + Math.sin(d.heading + 1.1) * 4.2, 1.7, d.z - Math.cos(d.heading + 1.1) * 4.2, d.heading + 1.1 + Math.PI, -0.1);
      return 'dog ' + d.state;`,
  },
  {
    name: 'g2-alley-pickup',
    time: 'day',
    body: `
      const p = g.gameplay.pickups.find((q) => q.y === 0 && Math.abs(q.x) < 300);
      const roads = g.city.nav.roads.edges.filter((e) => e.alley);
      let best = null, bd = 1e9;
      for (const e of roads) for (let i = 0; i + 1 < e.points.length; i++) { const [a, b] = [e.points[i], e.points[i + 1]]; const d = Math.hypot((a[0] + b[0]) / 2 - p.x, (a[1] + b[1]) / 2 - p.z); if (d < bd) { bd = d; best = [a, b]; } }
      const h = Math.atan2(best[1][0] - best[0][0], -(best[1][1] - best[0][1]));
      place(p.x - Math.sin(h) * 9, p.z + Math.cos(h) * 9, h);
      step(90);
      return JSON.stringify(g.gameplay.ground);`,
  },
  {
    name: 'g2-arcade',
    time: 'day',
    body: `
      const d = g.city.nav.venues.find((q) => q.kind === 'arcade');
      place(d.x + Math.sin(d.h) * 9, d.z - Math.cos(d.h) * 9, d.h + Math.PI);
      step(60);
      look(d.x + Math.sin(d.h) * 7, 1.9, d.z - Math.cos(d.h) * 7, d.h + Math.PI, 0.1);
      return d.name;`,
  },
  ...(['bicycle', 'scooter', 'ebike', 'motorbike'] as const).map((id) => ({
    name: `g5-${id}`,
    time: 'day' as const,
    body: `
      g.profile.vehicle = '${id}'; g.gameplay.applyVehicle();
      place(226, -101, -0.2);
      step(40);
      const c = g.bike.curr;
      look(c.x - 2.6, 1.5, c.z - 1.6, 2.05, -0.12);
      g.hud.setVisible(false);
      return g.bikeView.mopedTriangles + ' triangles';`,
  })),
  {
    name: 'g5-shop',
    time: 'day',
    body: `
      const v = g.city.nav.venues.find((q) => q.kind === 'bikes');
      g.profile.vehicle = 'bicycle'; g.profile.cash = 2100;
      place(v.x + Math.sin(v.h) * 6, v.z - Math.cos(v.h) * 6, v.h + Math.PI);
      step(60);
      g.openShop(v.id);
      g.menus.move(1); g.menus.move(1);
      return v.name;`,
  },
  // The Patrol's dog, close to.
  ...(['a', 'b'] as const).map((side) => ({
    name: `patrol-dog-${side}`,
    time: 'day' as const,
    body: `
      place(226, -101, -0.2);
      step(20);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const c = g.bike.curr, turn = '${side}' === 'a' ? 2.2 : 5.2, u = g.gameplay.police.units[0];
      for (const q of g.gameplay.police.units) q.active = false;
      Object.assign(u, { active: true, kind: 'dog', state: 'chase', x: c.x, px: c.x, z: c.z - 4, pz: c.z - 4, y: 0, heading: turn, pheading: turn, speed: 2.4, stun: 0, sees: false });
      for (let i = 0; i < 12; i++) g.updateView(1 / 60);
      look(c.x, 0.55, c.z - 2.6, 0, -0.12);
      return '';`,
  })),
  // VEHICLES-REAL: what Ned rides and carries, close to.
  ...(['a', 'b'] as const).map((side) => ({
    name: `creator-ned-${side}`,
    time: 'day' as const,
    body: `
      place(226, -101, -0.2);
      step(20);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const c = g.bike.curr, G = g.gameplay, turn = '${side}' === 'a' ? 2.4 : 5.4;
      Object.assign(G.creators.ned, { active: true, mode: 'direct', state: 'windup', timer: 1, stun: 0, sees: true, x: c.x, z: c.z - 4, px: c.x, pz: c.z - 4, heading: turn, pheading: turn, speed: 0, phase: 1, lost: 0 });
      for (let i = 0; i < 4; i++) g.updateView(1 / 60);
      look(c.x, 1.45, c.z - 1.3, 0, -0.18);
      return '';`,
  })),
  {
    name: 'g6-creators',
    time: 'day',
    body: `
      g.profile.vehicle = 'bicycle'; g.gameplay.applyVehicle();
      place(226, -101, -0.2);
      step(20);
      const c = g.bike.curr, G = g.gameplay;
      for (let i = 0; i < 30; i++) {
        G.wanted.stars = 3; G.wanted.heat = 80;
        Object.assign(G.creators.ned, { active: true, mode: 'direct', state: 'windup', timer: 1, stun: 0, sees: true, x: c.x - 1.6, z: c.z - 3.2, px: c.x - 1.6, pz: c.z - 3.2, heading: 2.7, pheading: 2.7, speed: 0, lost: 0 });
        G.mark = 60; step(1);
      }
      g.creatorView.puff();
      look(c.x - 4.4, 1.7, c.z - 5.4, 2.5, -0.06);
      g.gameplay.mark = 60; g.creatorView.update(G.creators, 1, 0.1, g.bike.curr.x, g.bike.curr.z);
      g.hud.say('WASH THIS', 'Car wash is that way, hero.');
      g.updateHud(0);
      return G.pips().join(' | ');`,
  },
  ...([['g8-soho-square', 212, -128, 0], ['g8-oxford-circus', -440, -150, 1]] as const).map(([name, x, z, k]) => ({
    name,
    time: 'day' as const,
    body: `
      place(${x}, ${z} + 40, 0);
      step(30);
      g.hud.setVisible(false);
      // Bring the nearest two dozen people into frame, in two loose rows, to see the wardrobe.
      const c = { x: ${x}, z: ${z} };
      const list = g.gameplay.peds.peds.filter((p) => p.active).slice(${k} * 24, ${k} * 24 + 24);
      list.forEach((p, i) => {
        p.x = p.px = c.x - 7 + (i % 12) * 1.25 + (i >= 12 ? 0.6 : 0); p.z = p.pz = c.z + (i >= 12 ? 2.2 : 0);
        p.y = p.py = 0.14; p.heading = p.pheading = Math.PI + ((i * 37) % 10 - 5) * 0.08; p.speed = 0.6; p.state = 'walk'; p.phase = i;
      });
      look(c.x, 1.75, c.z + 8.2, 0, -0.06);
      g.figures.begin();
      return list.length + ' people';`,
  })),
  {
    name: 'g8-closeup',
    time: 'day',
    body: `
      place(212, -88, 0);
      step(30);
      g.hud.setVisible(false);
      const all = g.gameplay.peds.peds.filter((p) => p.active);
      g.figures.begin(); g.pedView.update(all, 1, 212, 0, -88, g.view.camera); g.figures.end();
      const of = (f) => all.find((p) => { const i = g.gameplay.peds.peds.indexOf(p); const o = g.pedView.outfits[i]; return o && f(o); });
      const list = [of((o) => o.hair === 'hijab'), of((o) => o.hair === 'kufi'), of((o) => o.hair === 'flatcap'), of((o) => o.hair === 'hardhat'), of((o) => o.hair === 'afro'), of((o) => o.recipe === 'kurta')].filter((p, i, a) => p && a.indexOf(p) === i);
      list.forEach((p, i) => { p.x = p.px = 210.6 + i * 0.75; p.z = p.pz = -128; p.y = p.py = 0.14; p.heading = p.pheading = Math.PI; p.speed = 0; p.state = 'walk'; });
      all.forEach((p) => { if (!list.includes(p)) p.active = false; });
      look(212.4, 1.65, -125.5, 0, -0.1);
      return list.length;`,
  },
  {
    name: 'g3-stash-bush',
    time: 'day',
    body: `
      const s = g.gameplay.stashes.find((q) => q.kind === 'bush');
      g.profile.vehicle = 'bicycle'; g.gameplay.applyVehicle();
      place(s.x - 1, s.z + 1.5, 0.6);
      for (const t of ['standard', 'flagship', 'battered']) g.gameplay.score.bag.push({ tier: t, value: 100 });
      g.gameplay.score.phonesHeld = 3;
      step(30);
      return g.gameplay.interaction.offer?.label;`,
  },
  {
    name: 'stash-radar',
    time: 'day',
    body: `
      const gp = g.gameplay;
      // Start by the stash with the tightest cluster round it, so three show on the dial.
      const usable = gp.stashes.filter((q) => q.kind !== 'repair');
      const third = (q) => usable.map((o) => Math.hypot(o.x - q.x, o.z - q.z)).sort((a, b) => a - b)[3];
      const bin = usable.reduce((best, q) => (third(q) < third(best) ? q : best));
      g.profile.vehicle = 'bicycle'; gp.applyVehicle();
      place(bin.x - 1, bin.z + 1.5, 0.6);
      for (const t of ['standard', 'flagship', 'battered']) gp.score.bag.push({ tier: t, value: 100 });
      gp.score.phonesHeld = 3;
      // By distance from the rider: the nearest stays open, the next is shut for stocktake, the third is watched.
      const px = g.bike.curr.x, pz = g.bike.curr.z;
      const order = gp.stashes.map((q, i) => [Math.hypot(q.x - px, q.z - pz), i]).filter((e) => gp.stashes[e[1]].kind !== 'repair').sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      gp.flow.closedUntil[order[1]] = 1e9;
      gp.flow.sweptUntil[order[2]] = 1e9;
      step(30);
      return gp.interaction.offer?.label ?? 'radar: nearest ' + gp.nearestStash()?.name;`,
  },
  ...(['candy', 'vape', 'kebab', 'wash'] as const).map((kind) => ({
    name: `g7-${kind}`,
    time: 'day' as const,
    body: `
      const list = g.city.nav.venues.filter((q) => q.kind === '${kind}');
      const v = list[0];
      place(v.x + Math.sin(v.h) * 8, v.z - Math.cos(v.h) * 8, v.h + Math.PI);
      step(40);
      g.hud.setVisible(false);
      look(v.x + Math.sin(v.h) * 5.5, 1.9, v.z - Math.cos(v.h) * 5.5, v.h + Math.PI, 0.1);
      return v.name + ' ' + v.street;`,
  })),
  // GP-FOOD / GP-CLOTHES: the new fronts, from across the pavement. The clothes shop: the Oxford Street one.
  ...([['steak', 'steak', ''], ['coat', 'fashion', ".filter((q) => q.street === 'Oxford Street')"]] as const).map(([id, kind, pick]) => ({
    name: `venue-${id}`,
    time: 'day' as const,
    body: `
      const v = g.city.nav.venues.filter((q) => q.kind === '${kind}')${pick}[0];
      place(v.x, v.z, v.h + Math.PI);
      g.profile.cash = 60; g.gameplay.condition.value = 30;
      step(20);
      const offer = g.gameplay.interaction.offer?.label ?? 'no offer';
      place(v.x + Math.sin(v.h) * 8, v.z - Math.cos(v.h) * 8, v.h + Math.PI);
      step(150); // the street rebuild dissolves in over DISSOLVE.town after the jump
      g.hud.setVisible(false);
      look(v.x + Math.sin(v.h) * 5.5, 1.9, v.z - Math.cos(v.h) * 5.5, v.h + Math.PI, 0.1);
      return v.name + ' ' + v.street + ' / at the door: ' + offer;`
  })),
  {
    name: 'g7-counter',
    time: 'day',
    body: `
      const v = g.city.nav.venues.find((q) => q.kind === 'candy');
      g.profile.cash = 340;
      place(v.x + Math.sin(v.h) * 6, v.z - Math.cos(v.h) * 6, v.h + Math.PI);
      for (const t of ['standard', 'flagship', 'battered']) g.gameplay.score.bag.push({ tier: t, value: 100 });
      g.gameplay.score.phonesHeld = 3;
      step(30);
      g.openShop(v.id);
      return v.name;`,
  },
  {
    name: 'g7-cough',
    time: 'day',
    body: `
      g.profile.vehicle = 'scooter'; g.gameplay.applyVehicle();
      place(226, -101, -0.2);
      g.profile.vapes = 2;
      step(20);
      g.gameplay.step(1 / 60, false, false, true); g.handleEvents(); step(25);
      look(g.bike.curr.x + 3, 1.8, g.bike.curr.z + 3, -0.75, -0.1);
      return g.gameplay.vape.phase;`,
  },
  ...([['wardour-mews', -5, -70, -9, -76], ['richmond-mews', 111, -18, 116, -7], ['chapone-place', 182, -38, 170, -33], ['tylers-court', 88, 84, 78, 90], ['portland-mews', -50, -24, -51, -12]] as const).map(([name, x, z, tx, tz]) => ({
    name: `arch-${name}`,
    time: 'day' as const,
    body: `
      const h = Math.atan2(${tx} - ${x}, -(${tz} - ${z}));
      place(${x}, ${z}, h);
      step(20);
      g.hud.setVisible(false);
      look(${x} - Math.sin(h) * 5, 2.2, ${z} + Math.cos(h) * 5, h, 0.05);
      return g.bike.curr.x.toFixed(1) + ',' + g.bike.curr.z.toFixed(1);`,
  })),
  // The detailed stretch of Old Compton Street (LDN-SLICE): up and down it, each side, the pavement, a shop window, at night.
  ...([['east', 283.5, 86.3, 1.7, 1.02, 0.1, 'day'], ['west', 319, 64.2, 1.7, -2.12, 0.1, 'day'], ['south', 300, 70.5, 1.7, 2.35, 0.16, 'day'], ['north', 307, 77.2, 1.7, -0.75, 0.2, 'day'], ['pavement', 288.5, 87.3, 1.6, 1.05, 0.02, 'day'], ['window', 307.2, 74.6, 1.6, 2.58, 0.02, 'day'], ['cab', 298.2, 80.4, 1.5, -0.2, -0.04, 'day'], ['hatch', 305.2, 72.5, 1.4, 1.75, -0.06, 'day'], ['up', 307, 77.2, 1.7, -1.5, 0.55, 'day'], ['theatre', 305.5, 76.2, 1.6, 0.62, 0.22, 'day'], ['dusk', 283.5, 86.3, 1.7, 1.02, 0.1, 'dusk'], ['night', 283.5, 86.3, 1.7, 1.02, 0.1, 'night']] as const).map(([id, x, z, y, h, pitch, time]) => ({
    name: `slice-${id}`,
    time,
    body: `
      place(272, 93, 1.02);
      for (let i = 0; i < 300; i++) step(1);
      g.hud.setVisible(false);
      look(${x}, ${y}, ${z}, ${h}, ${pitch});
      g.updateView(1 / 60);
      return g.view.drawCalls + ' draws, ' + g.view.triangles + ' triangles';`,
  })),
  ...(['day', 'night'] as const).map((time) => ({
    name: `station-sign-${time}`,
    time,
    body: `
      const p = g.city.nav.props.filter((q) => q.type === 'station').sort((a, b) => Math.hypot(a.x + 468, a.z + 140) - Math.hypot(b.x + 468, b.z + 140))[0];
      place(p.x + Math.sin(p.h) * 8, p.z - Math.cos(p.h) * 8, 0); step(60); g.hud.setVisible(false);
      look(p.x + Math.sin(p.h + 0.35) * 5, 2.1, p.z - Math.cos(p.h + 0.35) * 5, p.h + 0.35 + Math.PI, 0.16);
      return p.x + ',' + p.z;`,
  })),
  // The rest of the town, rebuilt as the camera comes (LDN-TOWN).
  ...([['carnaby', -233, 115, -0.45, 'day'], ['oxford', -250, -170, 0.7, 'day'], ['wardour', 100, 60, 2.9, 'day'], ['regent', -441, -50, -0.8, 'day'], ['dean', 214, 70, 0.25, 'day'], ['berwick', 30, 70, 2.75, 'day'], ['oxford-night', -250, -170, 0.7, 'night'], ['soho-sq', 226, -101, -0.35, 'day']] as const).map(([id, x, z, h, time]) => ({
    name: `town-${id}`,
    time,
    body: `
      // Stand in the middle of the nearest street, looking along it.
      let best = null, bd = 1e9;
      for (const e of g.city.nav.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) { const [a, b] = [e.points[i], e.points[i + 1]]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const d = Math.hypot(m[0] - ${x}, m[1] - ${z}); if (d < bd && Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) { bd = d; best = [a, b]; } }
      for (const e of g.city.nav.pavements.edges) if (e.kind === 'pedestrian') for (let i = 0; i + 1 < e.points.length; i++) { const [a, b] = [e.points[i], e.points[i + 1]]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const d = Math.hypot(m[0] - ${x}, m[1] - ${z}); if (d < bd && Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) { bd = d; best = [a, b]; } }
      let hh = Math.atan2(best[1][0] - best[0][0], -(best[1][1] - best[0][1])); if (Math.cos(hh - ${h}) < 0) { hh += Math.PI; best = [best[1], best[0]]; }
      const X = best[0][0], Z = best[0][1];
      place(X - Math.sin(hh) * 30, Z + Math.cos(hh) * 30, hh);
      step(5);
      look(X, 1.75, Z, hh, 0.07);
      const town = g.slice && g.slice.town; const t0 = performance.now();
      for (let i = 0; i < 4000 && town && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      const took = performance.now() - t0;
      for (let i = 0; i < 90; i++) step(1);
      g.hud.setVisible(false);
      look(X, 1.75, Z, hh, 0.07);
      for (let i = 0; i < 40; i++) g.updateView(1 / 60);
      const near = town ? [...town.cells.values()].filter((c) => c.far < 105) : []; return (town ? near.filter((c) => c.state === 'ready').length + '/' + near.length + ' cells, ' + town.count + ' fronts, built near in ' + (took / 1000).toFixed(1) + ' s; left ' + JSON.stringify(town.leftovers(X, Z, 60)) + '; ' : '') + g.view.drawCalls + ' draws ' + g.view.triangles;`,
  })),
  // Leo's overlaps (2 Dec): the fronts named, from across the street, once everything near is built.
  ...([['crown', 'THE CROOKED CROWN', 'HEM & HAW', 0], ['percy', 'PERCY & MABEL', 'HEEL & TOE', 0], ['windup', 'WIND UP', 'GILT & CO.', 0], ['olive', 'OLIVE & EMBER', 'MODERN TAILS', 0.9], ['hart', 'HART & CROWN', 'WEST END HOUSE', 1.2], ['hart2', 'HART & CROWN', 'WEST END HOUSE', -1.2]] as const).map(([id, sign, next, turn]) => ({
    name: `overlap-${id}`,
    time: 'day' as const,
    body: `
      const town = g.slice.town;
      const named = (q, n) => { if (q.spec === undefined) q.spec = town.read(q); return q.spec && q.spec.shop.sign === 'sg:' + n; };
      const all = town.fronts.filter((q) => named(q, '${sign}'));
      const f = all.find((q) => town.fronts.filter((o) => Math.hypot(o.a[0] - q.a[0], o.a[1] - q.a[1]) < 22 && named(o, '${next}')).length > 1) ?? all.find((q) => town.fronts.some((o) => Math.hypot(o.a[0] - q.a[0], o.a[1] - q.a[1]) < 22 && named(o, '${next}'))) ?? all[0];
      const dx = f.b[0] - f.a[0], dz = f.b[1] - f.a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
      const mx = (f.a[0] + f.b[0]) / 2 + nx * 7, mz = (f.a[1] + f.b[1]) / 2 + nz * 7;
      const h = Math.atan2(-nx, nz) + ${turn};
      place(mx, mz, h); step(5);
      look(mx, 2.6, mz, h, 0.3);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 30; i++) step(1);
      g.hud.setVisible(false);
      look(mx, 2.6, mz, h, 0.3);
      for (let i = 0; i < 30; i++) g.updateView(1 / 60);
      return mx.toFixed(1) + ',' + mz.toFixed(1) + ' left ' + (town.leftovers ? JSON.stringify(town.leftovers(mx, mz, 25)) : 'n/a');`,
  })),
  // Leo's broken bits (2 Dec): holes where an old wall went and nothing came instead.
  ...([['eastcastle', -150, -304], ['eastcastle2', -60, -330], ['eastcastle3', -270, -268], ['regent', -441, -50]] as const).map(([id, x, z]) => ({
    name: `holes-${id}`,
    time: 'day' as const,
    body: `
      const town = g.slice.town;
      place(${x}, ${z}, 0); step(5);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 10; i++) step(1);
      const o = town.orphans(${x}, ${z}, 90);
      g.hud.setVisible(false);
      const a = o.at[0] ?? [${x}, 0, ${z}];
      const h = Math.atan2(a[0] - ${x}, -(a[2] - ${z}));
      look(a[0] - Math.sin(h) * 14, 4, a[2] + Math.cos(h) * 14, h, -0.15);
      for (let i = 0; i < 30; i++) g.updateView(1 / 60);
      return JSON.stringify(o);`,
  })),
  // Walls the old side rule turned inward (2 Dec, Leo's floating window boxes): seen from the street they were meant for.
  ...([['east', -142.3, -322.9], ['regent', -421.9, -33.1], ['titchfield', -295.7, -284.8]] as const).map(([id, x, z]) => ({
    name: `inward-${id}`,
    time: 'day' as const,
    body: `
      const town = g.slice.town;
      let best = [${x}, ${z}], bd = 1e9;
      for (const e of g.city.nav.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) { const [a, b] = [e.points[i], e.points[i + 1]]; const dx = b[0] - a[0], dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((${x} - a[0]) * dx + (${z} - a[1]) * dz) / (dx * dx + dz * dz || 1))); const p = [a[0] + dx * t, a[1] + dz * t]; const d = Math.hypot(p[0] - ${x}, p[1] - ${z}); if (d < bd) { bd = d; best = p; } }
      const h = Math.atan2(${x} - best[0], -(${z} - best[1]));
      const cx = best[0] - Math.sin(h) * 6, cz = best[1] + Math.cos(h) * 6;
      place(cx, cz, h); step(5);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 30; i++) step(1);
      g.hud.setVisible(false);
      look(best[0] - Math.sin(h) * 2, 5.5, best[1] + Math.cos(h) * 2, h, -0.05);
      for (let i = 0; i < 30; i++) g.updateView(1 / 60);
      return cx.toFixed(1) + ',' + cz.toFixed(1) + ' road ' + bd.toFixed(1) + ' m off';`,
  })),
  // Where the frame goes (2 Dec, "it feels very laggy"): each feature switched off in turn, GPU waited for.
  ...([['oxford', -250, -170, 0.7], ['wardour', 100, 60, 2.9], ['slice', 283.5, 86.3, 1.02]] as const).map(([id, x, z, h]) => ({
    name: `perf-${id}`,
    time: 'day' as const,
    body: `
      place(${x}, ${z}, ${h});
      for (let i = 0; i < 30; i++) step(1);
      const town = g.slice && g.slice.town;
      for (let i = 0; i < 4000 && town && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 60; i++) step(1);
      const r = g.view.renderer, gl = r.getContext(), px = new Uint8Array(4);
      const time = (label) => { const t = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); g.updateView(1 / 60); g.view.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return label + ' ' + t[20].toFixed(1) + 'ms ' + (g.view.triangles / 1e6).toFixed(1) + 'Mt ' + g.view.drawCalls + 'dc'; };
      const tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.visible) { const gg = o.geometry; n += (gg.index ? gg.index.count : gg.getAttribute('position').count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); return (n / 1e6).toFixed(1) + 'M'; };
      const out = [];
      if (town) { const by = {}; town.root.traverse((o) => { if (o.isMesh) { const k = o.name; by[k] = (by[k] || 0) + (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3; } }); out.push(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k.replace('slice_', '') + ' ' + (v / 1e6).toFixed(2)).join(', ') + ' / cells ' + [...town.cells.values()].filter((c) => c.state === 'ready').length + ' fronts ' + [...town.cells.values()].filter((c) => c.state === 'ready').reduce((n, c) => n + c.fronts.length, 0)); }
      out.push('scene ' + tris(g.view.scene) + ' town ' + (town ? tris(town.root) : '-') + ' slice ' + tris(g.slice.root));
      out.push(time('all'));
      const comp = g.slice.composer; const ao = comp.passes[1];
      ao.enabled = false; out.push(time('-ao')); ao.enabled = true;
      r.shadowMap.enabled = false; out.push(time('-shadow')); r.shadowMap.enabled = true;
      if (town) { town.root.visible = false; out.push(time('-town')); town.root.visible = true; }
      const peds = g.pedView.root; peds.visible = false; out.push(time('-people')); peds.visible = true;
      const sr = g.slice.root; sr.visible = false; out.push(time('-slice')); sr.visible = true;
      ao.enabled = false; r.shadowMap.enabled = false; if (town) town.root.visible = false; peds.visible = false; out.push(time('-all4')); ao.enabled = true; r.shadowMap.enabled = true; if (town) town.root.visible = true; peds.visible = true;
      return out.join(' | ');`,
  })),
  // A ride down a street: every frame timed whole, GPU waited for (the stutter as new streets are built).
  ...([['regent', -441, -50, -0.8], ['oxford', -250, -170, 0.7]] as const).map(([id, x, z, h]) => ({
    name: `ride-${id}`,
    time: 'day' as const,
    body: `
      place(${x}, ${z}, ${h});
      for (let i = 0; i < 30; i++) step(1);
      const town = g.slice.town;
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      const r = g.view.renderer, gl = r.getContext(), px = new Uint8Array(4);
      const t = [], slow = [];
      const spent = {};
      const wrap = (name, obj) => { if (!obj) return; for (let p = Object.getPrototypeOf(obj); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) { if (k === 'constructor' || typeof obj[k] !== 'function' || Object.prototype.hasOwnProperty.call(obj, k)) continue; const f = obj[k]; obj[k] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t0; if (d > 30) spent[name + '.' + k] = (spent[name + '.' + k] || 0) + 1; } }; } };
      wrap('town', town); wrap('old', town.old); wrap('slice', g.slice); wrap('people', g.figures.people); wrap('figures', g.figures); wrap('pedView', g.pedView);
      let x = g.bike.curr.x, z = g.bike.curr.z;
      for (let i = 0; i < 600; i++) {
        x += Math.sin(${h}) * 0.25; z -= Math.cos(${h}) * 0.25;
        const progs = r.info.programs.length;
        const t0 = performance.now();
        g.simStep(); look(x, 2, z, ${h}, 0.05); g.updateView(1 / 60);
        const t1 = performance.now();
        g.view.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t2 = performance.now();
        t.push(t2 - t0);
        if (t2 - t0 > 60) slow.push(i + ':' + (t1 - t0).toFixed(0) + '+' + (t2 - t1).toFixed(0) + (r.info.programs.length > progs ? ' new' + (r.info.programs.length - progs) : ''));
      }
      const s = [...t].sort((a, b) => a - b);
      return 'median ' + s[300].toFixed(1) + ' p95 ' + s[570].toFixed(1) + ' worst ' + s[599].toFixed(0) + ' ms, over 33ms: ' + t.filter((q) => q > 33).length + '; worst ' + JSON.stringify(town.worst, (k, v) => typeof v === 'number' ? Math.round(v) : v) + ' ms; >30ms calls ' + JSON.stringify(spent) + '; slow (view+draw) ' + slow.slice(0, 12).join(' ');`,
  })),
  // People up close (LDN-PEOPLE): a line-up, faces, hands, at night.
  ...([['line', 0.0, 1.35, 4.2, 0, 8, 1.0, 'day'], ['line2', 0.0, 1.35, 4.2, 8, 8, 1.0, 'day'], ['line3', 0.0, 1.35, 4.2, 16, 8, 1.0, 'day'], ['faces', 0.0, 1.62, 1.35, 0, 4, 0.62, 'day'], ['faces2', 0.0, 1.62, 1.35, 8, 4, 0.62, 'day'], ['backs', 0.0, 1.35, 4.2, 0, 8, 1.0, 'day'], ['night', 0.0, 1.45, 3.2, 8, 6, 0.9, 'night']] as const).map(([id, dx, y, d, from, n, gap, time]) => ({
    name: `people-${id}`,
    time,
    body: `
      place(285, 84, 1.02);
      step(30);
      g.hud.setVisible(false);
      const h = 2.6, cx = 303, cz = 73.6;
      const peds = g.gameplay.peds.peds;
      peds.forEach((p) => { p.active = false; });
      for (let i = 0; i < ${n}; i++) { const p = peds[i]; const off = (i - (${n} - 1) / 2) * ${gap}; p.active = true; p.look = (${from} + i) * 2731 + 911; p.x = p.px = cx + Math.cos(h) * off; p.z = p.pz = cz + Math.sin(h) * off; p.y = p.py = 0.03; p.heading = p.pheading = h + Math.PI * ${id === 'backs' ? 0 : 1} + (i % 3 - 1) * 0.22; p.speed = 0; p.phase = 0; p.down = 0; p.state = i % 4 === 2 && ${id.startsWith('faces') ? 'false' : 'true'} ? 'using_phone' : 'walk'; p.hasPhone = true; if (i % 4 === 1 && ${id.startsWith('line') ? 'true' : 'false'}) { p.speed = 1.3; p.phase = 1.1; } }
      look(cx - Math.sin(h) * ${d} + ${dx}, ${y}, cz + Math.cos(h) * ${d}, h, -0.04);
      for (let i = 0; i < 120; i++) { g.updateView(1 / 60); if (g.figures.people) g.figures.people.settle(); }
      return g.figures.people ? g.figures.people.drawn + ' fine, ' + g.view.triangles : 'none';`,
  })),
  // PEOPLE-REAL: a busy pavement at the height a rider sees it, left to walk by itself.
  ...(['day', 'night'] as const).map((time) => ({
    name: `cast-street-${time}`,
    time,
    body: `
      place(-425, -141, -1.4);
      step(200);
      g.hud.setVisible(false);
      const near = g.gameplay.peds.peds.filter((p) => p.active);
      // Where the most people are within a few metres in front of somebody walking along.
      let best = null, most = -1;
      for (const p of near) for (let k = 0; k < 8; k++) {
        const h = k * Math.PI / 4;
        const n = near.filter((q) => { const dx = q.x - p.x, dz = q.z - p.z, f = dx * Math.sin(h) - dz * Math.cos(h), s = Math.abs(dx * Math.cos(h) + dz * Math.sin(h)); return f > 2.5 && f < 14 && s < f * 0.6; }).length;
        if (n > most) { most = n; best = [p.x, p.z, h]; }
      }
      look(best[0], 1.75, best[1], best[2], -0.06);
      for (let i = 0; i < 60; i++) { g.updateView(1 / 60); if (g.figures.people) g.figures.people.settle(); }
      return most + ' people close';`,
  })),
  // PEOPLE-REAL: the player from behind, in the middle of a snatch; the Patrol on a moped; the hand-built street's own people.
  {
    name: 'cast-snatch',
    time: 'day' as const,
    body: `
      place(212, -100, 0); g.profile.vehicle = 'ebike'; g.gameplay.applyVehicle(); step(30); g.hud.setVisible(false);
      g.gameplay.peds.peds.forEach((p) => { p.active = false; });
      const p = g.gameplay.peds.peds[0], c = g.bike.curr;
      p.active = true; p.look = 3642; p.x = p.px = c.x + 0.95; p.z = p.pz = c.z - 0.75; p.y = p.py = 0; p.heading = p.pheading = 2.6; p.speed = 0; p.state = 'using_phone'; p.hasPhone = true;
      g.bikeView.grab(c.x + 0.8, c.z - 0.65, 0x334455);
      look(c.x - 1.6, 1.7, c.z + 2.2, 0.65, -0.12);
      for (let i = 0; i < 12; i++) g.updateView(1 / 60);
      return Object.keys(g.bikeView).includes('grabT') ? g.bikeView.grabT.toFixed(2) : '';`,
  },
  {
    name: 'cast-moped',
    time: 'day' as const,
    body: `
      place(212, -100, 0); step(30); g.hud.setVisible(false);
      const u = g.gameplay.police.units.find((q) => q.kind === 'moped') ?? g.gameplay.police.units[0], c = g.bike.curr;
      Object.assign(u, { active: true, kind: 'moped', x: c.x + 2, px: c.x + 2, z: c.z - 1, pz: c.z - 1, y: 0, py: 0, heading: 0.4, pheading: 0.4, speed: 0, stun: 0 });
      look(c.x + 0.2, 1.5, c.z - 3.2, 2.5, -0.12);
      for (let i = 0; i < 6; i++) g.updateView(1 / 60);
      return JSON.stringify([...new Set(g.gameplay.police.units.map((q) => q.kind))]);`,
  },
  ...(['cafe', 'shops', 'traffic'] as const).map((id) => ({
    name: `cast-${id}`,
    time: 'day' as const,
    body: `
      place(285, 84, 1.02); step(${id === 'traffic' ? 240 : 60}); g.hud.setVisible(false);
      const all = g.life[1] ? g.slice.standers : [];
      const near = all.map((s) => ({ sit: s.how.sit, x: s.at.elements[12], z: s.at.elements[14], fx: -s.at.elements[8], fz: -s.at.elements[10] }));
      const t = '${id}' === 'cafe' ? near.filter((s) => s.sit)[0] : near.filter((s) => !s.sit)[3];
      if ('${id}' === 'traffic') { const c = g.gameplay.traffic.cars.filter((q) => q.active && q.kind !== 'bus')[0]; if (c) look(c.x + Math.sin(c.heading) * 0.4 + Math.cos(c.heading) * 2.1, 1.35, c.z - Math.cos(c.heading) * 0.4 + Math.sin(c.heading) * 2.1, c.heading - Math.PI / 2 - 0.15, -0.12); }
      else look(t.x + t.fx * 2.4, 1.5, t.z + t.fz * 2.4, Math.atan2(-t.fx, t.fz), -0.1);
      for (let i = 0; i < 40; i++) g.updateView(1 / 60);
      return near.length + ' standing or sitting; nearest ' + [...g.figures.cast.souls.values()].sort((p, q) => p.off - q.off).slice(0, 4).map((s) => s.member.info.id + ' ' + s.off.toFixed(1) + ' L' + s.level).join(', ');`,
  })),
  // PEOPLE-REAL: everybody in the cast, seven at a time; then those with a part, and hats and bags.
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((page) => ({
    name: page < 8 ? `cast-roster-${page}` : page < 10 ? `cast-parts-${page - 8}` : 'cast-backs',
    time: 'day' as const,
    body: `
      place(285, 84, 1.02);
      step(30);
      g.hud.setVisible(false);
      g.gameplay.peds.peds.forEach((p) => { p.active = false; });
      const h = 2.6, cx = 303, cz = 73.6, page = ${page}, cast = g.figures.cast, M = g.view.scene.matrixWorld;
      const say = [];
      const wear = (o) => ({ torso: 'jacket', torsoTile: 'x', armTile: 'x', legTile: 'x', faceTile: 'x', hair: 'short', hairTile: 'x', top: 0x3f5f8a, arms: 0, legs: 0x2b2d33, hairColor: 0x2a1d14, skin: 0xc08a64, pack: null, recipe: 'x', build: 1, height: 1, ...o });
      const parts = [{ recipe: 'patrol' }, { recipe: 'patrol', build: 1.0001 }, { recipe: 'patrol-mounted', hair: 'helmet', hairColor: 0xffffff }, { recipe: 'ned', hair: 'beanie', hairColor: 0x2f3a3f }, { recipe: 'courier', hair: 'cyclehelmet', hairColor: 0xd6cdbd, top: 0x4d535b },
        { recipe: 'player' }, { hair: 'beanie', recipe: 'student', hairColor: 0x7a2f2f, pack: 0x334455 }, { hair: 'cap', recipe: 'tourist', hairColor: 0x2f4a7a, pack: 0x7a3b2b }, { hair: 'flatcap', recipe: 'elder', hairColor: 0x6a5a44 }, { hair: 'sunhat', recipe: 'tourist', hairColor: 0xffffff, build: 1.0002 }, { hair: 'cyclehelmet', recipe: 'cyclist', hairColor: 0xd84a3a }, { hair: 'cap', recipe: 'rider', hairColor: 0x222222, pack: 0xd8663a, packTile: 'fig_bag' }, { hair: 'hijab', recipe: 'abaya' }];
      const n = 7, list = [];
      for (let i = 0; i < n; i++) {
        const o = wear(page < 8 ? {} : parts[page === 9 ? 7 + i : i]);
        if (page < 8) { cast.is.set(o, page * n + i); say.push(cast.members[page * n + i].info.id); }
        if ((page === 8 || page === 10) && i === 1) cast.is.set(o, cast.members.findIndex((m) => m.info.id === 'f-patrol'));
        if ((page === 8 || page === 10) && i === 0) cast.is.set(o, cast.members.findIndex((m) => m.info.id === 'm-patrol'));
        const off = (i - 3) * 0.72;
        const turn = -(h + (page === 10 ? 0.5 : Math.PI - 0.25));
        const x = cx + Math.cos(h) * off, z = cz + Math.sin(h) * off;
        const m = M.clone().makeRotationY(turn).setPosition(x, 0.03, z);
        list.push([m, o]);
      }
      const end = Object.getPrototypeOf(g.figures).end.bind(g.figures);
      g.figures.end = () => { for (const [m, o] of list) { cast.wants(o, m); cast.add(m, o, { speed: 0, phase: 0, hold: null, armL: 0, armR: 0, legs: 0, twist: 0, lean: 0, nod: 0, roll: 0, look: 0, dt: 1 / 60, seat: false, gripL: false, gripR: false, fill: 0, near: false }, { hip: 0.93 }); } end(); };
      look(cx - Math.sin(h) * 2.75, 1.3, cz + Math.cos(h) * 2.75, h, -0.15);
      for (let i = 0; i < 60; i++) g.updateView(1 / 60);
      return say.join(' ');`,
  })),
  // PEOPLE-REAL: one walker eight times through a stride from the side; the reactions; phones in hands.
  ...(['stride', 'jog', 'acts', 'phones'] as const).map((id) => ({
    name: `cast-${id}`,
    time: 'day' as const,
    body: `
      place(285, 84, 1.02);
      step(30);
      g.hud.setVisible(false);
      const h = 2.6, cx = 303, cz = 73.6, id = '${id}', n = id === 'phones' ? 4 : 8, gap = id === 'phones' ? 0.75 : 1.05;
      const peds = g.gameplay.peds.peds;
      peds.forEach((p) => { p.active = false; });
      const look1 = [2731 + 911, 5 * 2731 + 911, 6 * 2731 + 911, 4 * 2731 + 911, 9 * 2731 + 911, 3 * 2731 + 911, 12 * 2731 + 911, 14 * 2731 + 911];
      for (let i = 0; i < n; i++) {
        const p = peds[id === 'phones' ? i + 2 : i]; const off = (i - (n - 1) / 2) * gap;
        Object.assign(p, { active: true, look: id === 'stride' || id === 'jog' ? 911 + 5 * 2731 : look1[i], x: cx + Math.cos(h) * off, z: cz + Math.sin(h) * off, y: 0.03, speed: 0, shift: 0, phase: 0, down: 0, kneel: 0, flinch: 0, robbed: -1, brush: 0, act: 0, watch: -1, state: 'walk', hasPhone: true });
        p.heading = h + Math.PI;
        if (id === 'stride') { p.speed = 1.3; p.phase = (i / 8) * 1.45 * 4.2; p.heading = h + Math.PI / 2; }
        if (id === 'jog') { p.state = 'alarmed'; p.speed = 3.6; p.phase = (i / 8) * 2.1 * 4.2; p.heading = h + Math.PI / 2; }
        if (id === 'phones') { p.state = 'using_phone'; p.heading += (i % 2) * 0.5; }
        if (id === 'acts') {
          if (i < 4) { p.state = 'alarmed'; p.flinch = i + 1; }
          if (i === 4) { p.robbed = 3; }
          if (i === 5) { p.state = 'film'; }
          if (i === 6) { p.state = 'knocked'; p.kneel = 1; }
          if (i === 7) { p.state = 'knocked'; p.down = 1; }
        }
        p.px = p.x; p.pz = p.z; p.py = p.y; p.pheading = p.heading;
      }
      const d = id === 'phones' ? 2 : 4.6;
      look(cx - Math.sin(h) * d, id === 'phones' ? 1.5 : 1.35, cz + Math.cos(h) * d, h, -0.06);
      for (let i = 0; i < 90; i++) { g.updateView(1 / 60); if (g.figures.people) g.figures.people.settle(); }
      return g.figures.cast ? g.figures.cast.drawn + ' of the cast' : 'as before';`,
  })),
  ...(['behind', 'side', 'front'] as const).map((from) => ({
    name: `people-rider-${from}`,
    time: 'day' as const,
    body: `
      place(300, 75.6, 1.02);
      for (let i = 0; i < 60; i++) step(1);
      g.hud.setVisible(false);
      const b = g.bike.curr, a = { behind: 0.5, side: 1.6, front: 2.7 }['${from}'];
      look(b.x - Math.sin(1.02 + a) * 3, 1.5, b.z + Math.cos(1.02 + a) * 3, 1.02 + a, -0.08);
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return '';`,
  })),
  // Oxford Street closed to traffic (LDN-OXFORD): along it, the island, the way in from Regent Street, from the saddle.
  ...([['dual', -150, -194, 1.4, 'day'], ['dual-night', -150, -194, 1.4, 'night'], ['west', -405, -152, 1.4, 'day'], ['east', 180, -250, -1.75, 'day'], ['mouth', -478, -139, 1.39, 'day'], ['tcr', 330, -262, -1.5, 'day']] as const).map(([id, x, z, h, time]) => ({
    name: `ldn-oxford-${id}`,
    time,
    body: `
      place(${x}, ${z}, ${h});
      for (let i = 0; i < 900; i++) step(1);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) if (p.active && Math.hypot(p.x - ${x}, p.z - ${z}) < 2.5) p.active = false;
      look(${x}, 2.3, ${z}, ${h}, 0.02);
      const cars = g.gameplay.traffic.cars.filter((c) => c.active && g.gameplay.traffic.roads.graph.edges[c.edge].name === 'Oxford Street').length;
      return g.gameplay.peds.peds.filter((p) => p.active && Math.hypot(p.x - ${x}, p.z - ${z}) < 40).length + ' people near, ' + cars + ' vehicles on it, ' + g.view.triangles;`,
  })),
  {
    name: 'fb-oxford-crowd',
    time: 'day',
    body: `
      place(-100, -172, 1.45);
      step(60);
      for (let i = 0; i < 900; i++) step(1);
      return g.gameplay.peds.peds.filter((p) => p.active && p.state === 'using_phone' && Math.hypot(p.x - g.bike.curr.x, p.z - g.bike.curr.z) < 30).length + ' phones near';`,
  },
  ...(['front', 'side', 'behind', 'bike'] as const).map((from) => ({
    name: `phones-${from}`,
    time: 'day' as const,
    body: `
      place(212, -100, 0);
      step(60);
      g.hud.setVisible(false);
      const peds = g.gameplay.peds.peds;
      const ids = [0, 4, 1, 5, 2, 6, 3, 8];
      peds.forEach((p, i) => { if (!ids.includes(i)) p.active = false; });
      const bike = '${from}' === 'bike';
      ids.forEach((i, k) => { const p = peds[i]; p.active = true; p.x = p.px = 209 + k * (bike ? 1.6 : 0.95) - (bike ? 2.5 : 0); p.z = p.pz = bike ? -109.5 - (k % 3) * 1.5 : -128; p.y = p.py = 0.14; p.heading = p.pheading = bike ? (k % 2 ? 0.3 : 3.4) : { front: Math.PI, side: 0.9, behind: 0 }['${from}']; p.speed = 0; p.hasPhone = true; p.tier = ['battered', 'standard', 'flagship'][k % 3]; p.state = k === 7 ? 'film' : 'using_phone'; p.down = 0; });
      if (!bike) look(212.3, 1.6, -125.2, 0, -0.12);
      return '';`,
  })),
  ...(['front', 'rear', 'street'] as const).flatMap((from) => (from === 'rear' ? (['day', 'night'] as const) : (['day'] as const)).map((time) => ({
    name: `vehicles-${from}-${time}`,
    time,
    body: `
      place(212, -100, 0);
      step(30);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const cars = g.gameplay.traffic.cars, units = g.gameplay.police.units;
      for (const c of cars) c.active = false;
      for (const u of units) u.active = false;
      const turn = { front: 2.5, rear: 0.65, street: 1.57 }['${from}'];
      const show = ['car', 'car', 'cab', 'van', 'bus'];
      let x = 197;
      show.forEach((kind, i) => { const z = -128 - (kind === 'bus' ? 3 : 0); x += kind === 'bus' ? 7.2 : i ? 4.6 : 0; Object.assign(cars[i], { active: true, kind, look: [4, 16, 0, 5, 0][i], x, px: x, z, pz: z, heading: turn, pheading: turn, speed: 0 }); });
      const put = (i, kind, px, pz) => { const u = units[i]; Object.assign(u, { active: true, kind, state: 'chase', x: px, px, z: pz, pz, y: 0.14, heading: turn, pheading: turn, speed: 5, stun: 0, sees: false }); };
      put(0, 'car', 201, -121.5); put(1, 'moped', 206, -121.5);
      look(206.5, 2.2, -112.5, 0, -0.1);
      return g.view.triangles + '';`,
  }))),
  ...(['car', 'saloon', 'suv', 'estate', 'cab', 'van', 'truck', 'bus', 'patrol', 'moped'] as const).flatMap((id) => (['a', 'b'] as const).map((side) => ({
    name: `vehicle-${id}-${side}`,
    time: 'day' as const,
    body: `
      place(-300, -170, 0);
      step(30);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      for (const c of g.gameplay.traffic.cars) c.active = false;
      for (const u of g.gameplay.police.units) u.active = false;
      g.bike.placeAt({ x: -300, z: -140, heading: 0 });
      const r = g.city.nav.roads.edges.filter((e) => e.name === 'Oxford Street').flatMap((e) => e.points).sort((a, b) => Math.abs(a[0] + 250) - Math.abs(b[0] + 250))[0];
      const turn = '${side}' === 'a' ? 2.35 : 5.5, x = r[0], z = r[1];
      if (['patrol', 'moped'].includes('${id}')) Object.assign(g.gameplay.police.units[0], { active: true, kind: '${id}' === 'moped' ? 'moped' : 'car', state: 'chase', x, px: x, z, pz: z, y: 0, heading: turn, pheading: turn, speed: 5, stun: 0, sees: false });
      else Object.assign(g.gameplay.traffic.cars[0], { active: true, kind: ({ saloon: 'car', suv: 'car', estate: 'car', truck: 'van' })['${id}'] ?? '${id}', look: ({ car: 3, saloon: 16, suv: 29, estate: 38, truck: 5 })['${id}'] ?? 2, x, px: x, z, pz: z, heading: turn, pheading: turn, speed: 0 });
      const d = '${id}' === 'bus' ? 9.5 : '${id}' === 'moped' ? 3 : 5.6;
      // Detail goes by distance from the rider: park them just behind the lens.
      g.bike.placeAt({ x, z: z + d + 4, heading: 0 });
      if (g.figures.people) { for (let i = 0; i < 3; i++) { g.figures.people.settle(); g.updateView(1 / 60); } }
      // On the move, both feet are up.
      if ('${id}' === 'moped') for (let i = 40; i >= 0; i--) {
        const u = g.gameplay.police.units[0], at = [x - Math.sin(turn) * i * 0.1, z + Math.cos(turn) * i * 0.1];
        Object.assign(u, { x: at[0], px: at[0], z: at[1], pz: at[1] });
        g.updateView(1 / 60);
      }
      look(x, '${id}' === 'bus' ? 2.6 : 1.7, z + d, 0, '${id}' === 'bus' ? -0.04 : -0.16);
      return '';`,
  }))),
  {
    // Ride at a stopped bus for four seconds, then sit in the road for two minutes: never inside anything.
    name: 'solid-bus',
    time: 'day',
    body: `
      const edge = g.city.nav.roads.edges.filter((e) => e.name === 'Oxford Street').sort((p, q) => Math.hypot(q.points.at(-1)[0] - q.points[0][0], q.points.at(-1)[1] - q.points[0][1]) - Math.hypot(p.points.at(-1)[0] - p.points[0][0], p.points.at(-1)[1] - p.points[0][1]))[0], [p0, p1] = [edge.points[0], edge.points.at(-1)];
      const X = p0[0] + (p1[0] - p0[0]) * 0.3, Z = p0[1] + (p1[1] - p0[1]) * 0.3, H = Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1]));
      place(X, Z, H);
      const g0 = g.gameplay, b = g.bike, T = g0.traffic;
      const kinds = { car: [4.2, 1.75], cab: [4.6, 1.8], van: [5.2, 1.95], bus: [9.6, 2.5] };
      const depth = () => Math.max(-9, ...T.cars.filter((c) => c.active).map((c) => { const [L, W] = kinds[c.kind], fx = Math.sin(c.heading), fz = -Math.cos(c.heading), dx = b.curr.x - c.x, dz = b.curr.z - c.z; return Math.min(L / 2 - Math.abs(dx * fx + dz * fz), W / 2 - Math.abs(dx * fz - dz * fx)); }));
      const lens = () => Math.max(-9, ...T.cars.filter((c) => c.active).map((c) => { const [L, W] = kinds[c.kind], fx = Math.sin(c.heading), fz = -Math.cos(c.heading), p = g.view.camera.position, dx = p.x - c.x, dz = p.z - c.z; return p.y > 4.4 ? -9 : Math.min(L / 2 - Math.abs(dx * fx + dz * fz), W / 2 - Math.abs(dx * fz - dz * fx)); }));
      step(30);
      for (const c of T.cars) c.active = false;
      const c = T.cars[0], h = b.motion.heading;
      Object.assign(c, { active: true, kind: 'bus', look: 0, speed: 0, x: b.curr.x + Math.sin(h) * 16, z: b.curr.z - Math.cos(h) * 16, heading: h, px: b.curr.x + Math.sin(h) * 16, pz: b.curr.z - Math.cos(h) * 16, pheading: h, dir: 1, touching: false, waited: 0 });
      let most = -9, crashes = 0; const at = { x: c.x, z: c.z };
      for (let i = 0; i < 240; i++) { Object.assign(c, { x: at.x, z: at.z, px: at.x, pz: at.z, heading: h, pheading: h, speed: 0 }); g.bikeInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false }; g.simStep(); crashes += T.crashes.length; g.updateView(1 / 60); g.handleEvents(); g.updateHud(1 / 60); most = Math.max(most, depth()); }
      const shot = 'ridden at a bus: deepest ' + most.toFixed(2) + ' m, ' + crashes + ' crash told; ';
      g.bikeInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
      c.active = false; place(X - Math.cos(H) * 2, Z - Math.sin(H) * 2, H); let sat = -9, inLens = 0;
      for (let i = 0; i < 7200; i++) { g.simStep(); g.handleEvents(); g.updateView(1 / 60); sat = Math.max(sat, depth()); if (lens() > 0) inLens++; }
      Object.assign(c, { active: true, kind: 'bus', x: at.x, z: at.z, px: at.x, pz: at.z, heading: h, pheading: h, speed: 0 }); b.placeAt({ x: at.x - Math.sin(h) * 5.8, z: at.z + Math.cos(h) * 5.8, heading: h }); g.snapView = true; g.updateView(1 / 60); g.updateHud(1 / 60);
      return shot + 'sat two minutes in the road: deepest ' + sat.toFixed(2) + ' m, lens in a vehicle ' + (inLens / 72).toFixed(1) + '% of frames (not drawn then)';`,
  },
  ...(['bicycle', 'scooter', 'ebike', 'motorbike'] as const).map((id) => ({
    name: `rides-${id}`,
    time: 'day' as const,
    body: `
      place(212, -100, 0);
      g.profile.vehicle = '${id}'; g.gameplay.applyVehicle();
      step(30);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const c = g.bike.curr;
      look(c.x - 1.9, 1.15, c.z - 1.5, 2.25, -0.12);
      return g.bikeView.mopedTriangles + ' triangles';`,
  })),
  {
    // The snatcher's balaclava, face on (2 Dec: "must wear balaclava").
    name: 'rider-face',
    time: 'day',
    body: `
      place(212, -100, 0);
      g.profile.vehicle = 'ebike'; g.gameplay.applyVehicle();
      step(30);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const c = g.bike.curr;
      look(c.x - 0.3, 1.5, c.z - 1.0, 2.86, 0.02);
      return '';`,
  },
  {
    // GP-CLOTHES: what the clothes shop sells, worn over the balaclava.
    name: 'rider-outfits',
    time: 'day',
    body: `
      place(212, -100, 0);
      g.profile.vehicle = 'ebike'; g.gameplay.applyVehicle();
      g.profile.outfits = ['bomber']; g.profile.outfit = 'bomber';
      step(30);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const c = g.bike.curr;
      look(c.x - 0.9, 1.5, c.z - 1.9, 2.7, 0.0);
      return 'bomber';`,
  },
  {
    // GP-CLOTHES: what the clothes shop sells, worn over the balaclava.
    name: 'rider-outfits-coat',
    time: 'day',
    body: `
      place(212, -100, 0);
      g.profile.vehicle = 'ebike'; g.gameplay.applyVehicle();
      g.profile.outfits = ['coat']; g.profile.outfit = 'coat';
      step(30);
      g.hud.setVisible(false);
      for (const p of g.gameplay.peds.peds) p.active = false;
      const c = g.bike.curr;
      look(c.x - 0.9, 1.5, c.z - 1.9, 2.7, 0.0);
      return 'coat';`,
  },
  {
    name: 'fb-flinch',
    time: 'day',
    body: `
      place(212, -100, 0);
      step(60);
      g.gameplay.peds.alarm(g.bike.curr.x, g.bike.curr.z, 40);
      g.hud.setVisible(false);
      g.gameplay.peds.peds.filter((p) => p.active).slice(0, 8).forEach((p, i) => { p.x = p.px = 208 + i * 1.1; p.z = p.pz = -128; p.y = p.py = 0.14; p.heading = p.pheading = Math.PI; p.speed = 0; p.state = 'alarmed'; p.flinch = i % 4; });
      look(211.9, 1.6, -122.6, 0, -0.08);
      return '';`,
  },
  ...([['denmark', 'Denmark Street', 0.4], ['oxford', 'Oxford Street', 0.35], ['compton', 'Old Compton Street', 0.5], ['berwick', 'Berwick Street', 0.5], ['charing', 'Charing Cross Road', 0.5], ['regent', 'Regent Street', 0.4], ['dean', 'Dean Street', 0.5], ['shaftesbury', 'Shaftesbury Avenue', 0.6]] as const).flatMap(([id, street, t]) => (id === 'oxford' || id === 'compton' ? (['day', 'night'] as const) : (['day'] as const)).map((time) => ({
    name: `shops-${id}-${time}`,
    time,
    body: `
      const b = g.city.nav.bounds;
      const es = g.city.nav.roads.edges.filter((e) => e.name === '${street}' && e.points.every((p) => p[0] > b.minX + 10 && p[0] < b.maxX - 10 && p[1] > b.minZ + 10 && p[1] < b.maxZ - 10));
      const e = es[Math.floor(es.length * ${t})];
      const m = Math.floor((e.points.length - 1) / 2);
      const [p, q] = [e.points[m], e.points[m + 1]];
      const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
      const h = Math.atan2(q[0] - p[0], -(q[1] - p[1]));
      place(x - Math.sin(h) * 25, z + Math.cos(h) * 25, h);
      step(30);
      g.hud.setVisible(false);
      look(x + Math.cos(h) * 0.5, 1.75, z + Math.sin(h) * 0.5, h - 1.0, 0.04);
      return [x, z].map(Math.round).join(',');`,
  }))),
  // P0-ALLEYS: coming up to a signposted way in with two stars, as a rider sees it.
  ...([['wardour-mews', 'WARDOUR MEWS', 'day'], ['arcade', 'CROWN PASSAGE', 'day'], ['soho-square', 'SOHO SQUARE PATH', 'day'], ['oxford', 'MARKET COURT', 'day'], ['meard-night', 'MEARD STREET', 'night']] as const).map(([id, name, time]) => ({
    name: `cut-${id}`,
    time,
    body: `
      const m = g.gameplay.cuts.mouths.find((q) => q.cut.name === '${name}' && q.cut.signs.length);
      const s = m.cut.signs.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
      // From the nearest bit of street, 24 m back along it.
      let best = null;
      for (const e of g.city.nav.roads.edges) if (!e.alley) for (let i = 1; i < e.points.length; i++) {
        const [a, b] = [e.points[i - 1], e.points[i]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const t = Math.max(0, Math.min(1, ((s.x - a[0]) * (b[0] - a[0]) + (s.z - a[1]) * (b[1] - a[1])) / (l * l)));
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, d = Math.hypot(x - s.x, z - s.z);
        if (!best || d < best.d) best = { x, z, d, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l };
      }
      const h = Math.atan2(best.tx, -best.tz);
      place(best.x - best.tx * 24, best.z - best.tz * 24, h);
      step(40);
      const G = g.gameplay;
      for (let i = 0; i < 4; i++) { G.wanted.stars = 2; G.wanted.heat = 120; G.wanted.hidden = false; G.wanted.golden = false; step(1); }
      g.updateHud(0.2);
      look(best.x - best.tx * 14, 2.3, best.z - best.tz * 14, h, 0.04);
      return G.wayOut ? 'radar: ' + G.wayOut.cut.name : 'radar: none';`,
  })),
  {
    // Not a picture: rides every signposted cut-through with the real bike, both ways, and says which it could not.
    name: 'ride-all-cuts',
    time: 'day',
    body: `
      const bad = []; let n = 0, found = 0;
      g.profile.cuts.length = 0;
      for (const m of g.gameplay.cuts.mouths) {
        if (m.cut.kind === 'arcade') continue;
        const p = m.path, b = g.bike; n++;
        b.placeAt({ x: p[0][0], z: p[0][1], y: 0.3, heading: Math.atan2(p[1][0] - p[0][0], -(p[1][1] - p[0][1])) });
        let k = 1, t = 0;
        while (k < p.length && t < 60 * 90) {
          if (t % 60 === 0) for (const q of g.gameplay.peds.peds) q.active = false;
          const c = b.curr;
          while (k < p.length && Math.hypot(p[k][0] - c.x, p[k][1] - c.z) < 1.6) k++;
          if (k >= p.length) break;
          let e = Math.atan2(p[k][0] - c.x, -(p[k][1] - c.z)) - c.heading; e = Math.atan2(Math.sin(e), Math.cos(e));
          const want = Math.abs(e) > 0.6 ? 2 : 5;
          g.bikeInput = { throttle: b.speed < want ? 1 : 0, brake: b.speed > want + 1 ? 1 : 0, steer: Math.max(-1, Math.min(1, e * 2.2)), handbrake: false, boost: false };
          g.simStep(); t++;
        }
        g.handleEvents();
        if (k < p.length) bad.push(m.cut.name + ' at ' + b.curr.x.toFixed(0) + ',' + b.curr.z.toFixed(0));
      }
      return (n - bad.length) + ' of ' + n + ' rides finished, ' + g.profile.cuts.length + ' rewards' + (bad.length ? '; stuck: ' + bad.join('; ') : '');`,
  },
  // P0-RADAR: what the radar says at each side of the map, at a dead end and under an arch.
  ...(['west', 'east', 'north', 'south'] as const).map((side) => ({
    name: `radar-${side}`,
    time: 'day' as const,
    body: `
      const B = g.city.collision.bounds;
      const on = { west: (b) => b.x < B.minX + 1, east: (b) => b.x > B.maxX - 1, north: (b) => b.z < B.minZ + 1, south: (b) => b.z > B.maxZ - 1 }['${side}'];
      const all = g.minimap.plan.bars.filter((b) => b.kind === 'edge' && on(b)).sort((a, b) => b.half - a.half);
      const q = all[0];
      place(q.x - q.tx * 24, q.z - q.tz * 24, Math.atan2(q.tx, -q.tz));
      step(40);
      return all.length + ' bars on this side';`,
  })),
  ...([['wardour-mews', 17.3, -23.7, 'end'], ['berners-mews', -51.6, -345.7, 'edge']] as const).map(([id, x, z, kind]) => ({
    name: `radar-${id}`,
    time: 'day' as const,
    body: `
      const q = g.minimap.plan.bars.filter((b) => b.kind === '${kind}').sort((a, b) => Math.hypot(a.x - ${x}, a.z - ${z}) - Math.hypot(b.x - ${x}, b.z - ${z}))[0];
      place(q.x - q.tx * 16, q.z - q.tz * 16, Math.atan2(q.tx, -q.tz));
      step(40);
      return Math.round(q.x) + ',' + Math.round(q.z);`,
  })),
  // P0-EDGE: riding flat out at a closure on each side, as seen 14 m off, at the bump, and turning back.
  ...(['west', 'east', 'north', 'south'] as const).flatMap((side) => (['near', 'bump', 'back'] as const).map((when) => ({
    name: `edge-${side}-${when}`,
    time: (side === 'south' ? 'night' : 'day') as 'night' | 'day',
    body: `
      const B = g.city.collision.bounds;
      const on = { west: (b) => b.x < B.minX + 1, east: (b) => b.x > B.maxX - 1, north: (b) => b.z < B.minZ + 1, south: (b) => b.z > B.maxZ - 1 }['${side}'];
      const q = g.minimap.plan.bars.filter((b) => b.kind === 'edge' && on(b) && [4, 10, 16, 22, 28, 34].every((d) => [-1.5, 0, 1.5].every((o) => g.minimap.reach.has(b.x - b.tx * d + b.tz * o, b.z - b.tz * d - b.tx * o)))).sort((a, b) => b.half - a.half)[0];
      const clear = () => { for (const p of g.gameplay.peds.peds) if (Math.hypot(p.x - g.bike.curr.x, p.z - g.bike.curr.z) < 14) p.active = false; for (const c of g.gameplay.traffic.cars) c.active = false; };
      const depth = () => { const c = g.bike.curr; return Math.min(c.x - B.minX, B.maxX - c.x, c.z - B.minZ, B.maxZ - c.z); };
      place(q.x - q.tx * 33, q.z - q.tz * 33, Math.atan2(q.tx, -q.tz));
      g.edgeWarn = 0; g.edgeSaid = 0;
      step(20); clear();
      let warned = 0, v = 0, hit = 0;
      for (let i = 0; i < 600; i++) {
        if (i % 20 === 0) clear();
        g.bikeInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false };
        step(1);
        if (!warned && g.edgeWarn > 0) { warned = depth(); v = g.bike.speed; }
        if ('${when}' === 'near' && depth() < 13) break;
        if (g.bike.edgeHit > 0) { hit = g.bike.edgeHit; break; }
      }
      let back = 0, cam = 99;
      if ('${when}' !== 'near') {
        const at = depth();
        for (let i = 0; i < 60; i++) { g.bikeInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }; step(1); if ('${when}' === 'bump' && i === 9) break; back = Math.max(back, depth() - at); }
        if ('${when}' === 'back') {
          // Round, hard against the barriers, where the camera used to be crammed in.
          g.bike.placeAt({ x: g.bike.curr.x, z: g.bike.curr.z, heading: Math.atan2(-q.tx, q.tz) });
          for (let i = 0; i < 40; i++) { g.bikeInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }; step(1); cam = g.chaseCam.distance; }
        }
      }
      return 'warned at ' + warned.toFixed(1) + ' m doing ' + v.toFixed(1) + ' m/s; hit at ' + hit.toFixed(1) + '; pushed back ' + back.toFixed(2) + ' m; camera ' + cam.toFixed(1) + ' m; ' + document.getElementById('radio')?.textContent;`,
  }))),
  {
    // The barriers rock when hit: seen along the line, a moment after a square hit.
    name: 'edge-rock',
    time: 'day',
    body: `
      const q = g.minimap.plan.bars.filter((b) => b.kind === 'edge' && b.x < g.city.collision.bounds.minX + 1).sort((a, b) => b.half - a.half)[0];
      place(q.x + 12, q.z, -Math.PI / 2); step(20);
      for (const p of g.gameplay.peds.peds) p.active = false;
      let most = 0;
      for (let i = 0; i < 300; i++) { g.bikeInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: true }; step(1); if (g.bike.edgeHit > 0) break; }
      const at = { x: g.bike.curr.x, z: g.bike.curr.z };
      for (let i = 0; i < 10; i++) { g.bikeInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }; step(1); for (const r of g.barriers.rocking) most = Math.max(most, r.a); }
      const n = g.barriers.rocking.length;
      look(at.x + 2.2, 1.5, at.z + 5, Math.PI * 1.9, -0.12);
      return n + ' panels rocking, most ' + (most * 57.3).toFixed(0) + ' degrees';`,
  },
  // Leo's report: blocks just off the map hung in the air because their podiums are not in the extract.
  ...([['west', -478, -146, -1.5], ['west-left', -478, -146, -2.1], ['north', 305, -338, 0.25]] as const).map(([id, x, z, h]) => ({
    name: `ground-${id}`,
    time: 'day' as const,
    body: `place(${x}, ${z}, ${h}); step(30); g.hud.setVisible(false); look(${x}, 3.5, ${z}, ${h}, 0.12); return '';`,
  })),
  {
    name: 'radar-island',
    time: 'day',
    body: `place(345, -200, 0); step(30); return '';`,
  },
  {
    // Not a picture: rides every stretch of road on the map with the real bike and says where it could not.
    name: 'ride-all-roads',
    time: 'day',
    body: `
      const B = g.city.collision.bounds; const bad = []; let n = 0, m = 0;
      const inB = (p) => p[0] > B.minX + 2 && p[0] < B.maxX - 2 && p[1] > B.minZ + 2 && p[1] < B.maxZ - 2;
      const reach = (x, z) => g.minimap.reach.has(x, z);
      for (const e of g.city.nav.roads.edges) {
        const p = [];
        for (let i = 0; i + 1 < e.points.length; i++) {
          const [a, c] = [e.points[i], e.points[i + 1]]; const l = Math.hypot(c[0] - a[0], c[1] - a[1]); const k = Math.max(1, Math.ceil(l / 1.5));
          for (let j = 0; j < k; j++) p.push([a[0] + (c[0] - a[0]) * j / k, a[1] + (c[1] - a[1]) * j / k]);
        }
        p.push(e.points[e.points.length - 1]);
        // Down the middle, round anything standing in it.
        const line = p.filter(inB).filter((q) => reach(q[0], q[1]));
        if (line.length < 3) continue;
        const b = g.bike; n++; m += line.length * 1.5;
        b.placeAt({ x: line[0][0], z: line[0][1], y: 0.3, heading: Math.atan2(line[1][0] - line[0][0], -(line[1][1] - line[0][1])) });
        let k = 1, t = 0;
        while (k < line.length && t < 60 * 60) {
          if (t % 30 === 0) { for (const q of g.gameplay.peds.peds) q.active = false; for (const q of g.gameplay.police.units) q.active = false; }
          const c = b.curr;
          while (k < line.length && Math.hypot(line[k][0] - c.x, line[k][1] - c.z) < 1.8) k++;
          if (k >= line.length) break;
          let d = Math.atan2(line[k][0] - c.x, -(line[k][1] - c.z)) - c.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
          const want = Math.abs(d) > 0.6 ? 2 : 7;
          g.bikeInput = { throttle: b.speed < want ? 1 : 0, brake: b.speed > want + 1 ? 1 : 0, steer: Math.max(-1, Math.min(1, d * 2.2)), handbrake: false, boost: false };
          g.simStep(); t++;
        }
        g.handleEvents();
        if (k < line.length) bad.push((e.name || 'road') + ' at ' + b.curr.x.toFixed(0) + ',' + b.curr.z.toFixed(0) + ' for ' + line[k].map(Math.round));
      }
      return (n - bad.length) + ' of ' + n + ' roads ridden, ' + Math.round(m) + ' m' + (bad.length ? '; stuck: ' + bad.join('; ') : '');`,
  },
  // HUD-C: Civic One, on air.
  {
    name: 'hud-title',
    time: 'day',
    body: `g.showTitle(); for (let i = 0; i < 60; i++) { g.simStep(); g.updateView(1 / 60); } return '';`,
  },
  ...([['snatch', 'day', 0], ['double', 'dusk', 0], ['chase', 'night', 4], ['idle', 'day', 0]] as const).map(([id, time, stars]) => ({
    name: `hud-${id}`,
    time: time as 'day',
    body: `
      g.profile.owned.length = 0; g.profile.owned.push('bicycle'); g.profile.vehicle = 'bicycle'; g.profile.cash = 640; g.gameplay.applyVehicle(); g.canBuy = 'E-SCOOTER';
      place(-300, -176, 1.43); step(60);
      const grab = () => {
        const t = g.gameplay.peds.peds.filter((p) => p.active && p.state === 'using_phone').sort((a, b) => Math.hypot(a.x - g.bike.curr.x, a.z - g.bike.curr.z) - Math.hypot(b.x - g.bike.curr.x, b.z - g.bike.curr.z))[0];
        g.bike.placeAt({ x: t.x - 1.2, z: t.z + 0.6, heading: 1.43 }); g.snapView = true; step(2); g.gameplay.cooldown = 0; g.snatchPress.read(true, true); step(1);
      };
      if ('${id}' !== 'idle') { for (let k = 0; k < 3; k++) { g.gameplay.score.comboTimer = 5; grab(); step(20); } step(340); grab(); }
      if ('${id}' === 'double') { for (let i = 0; i < 8; i++) { g.snatchPress.read(true, true); step(1); } }
      if (${stars}) { const w = g.gameplay.wanted; w.golden = false; g.bike.placeAt({ x: -100, z: -205, heading: 1.43 }); g.snapView = true; for (let i = 0; i < 40; i++) { for (const c of g.gameplay.traffic.cars) c.active = false; w.golden = false; w.hidden = false; w.heat = 260; w.stars = 4; g.gameplay.police.report(g.bike.curr.x, g.bike.curr.z); step(1); } }
      step('${id}' === 'idle' ? 900 : 40);
      document.getElementById('opening').classList.remove('show');
      for (let i = 0; i < 90; i++) { g.hud.updateBroadcast(g.broadcast, 'Oxford Street', 1 / 60); }
      return (g.broadcast.line ? g.broadcast.line.head + ' / ' + g.broadcast.line.sub : 'quiet') + ' | ' + g.broadcast.headlines().slice(0, 3).join(' ; ');`,
  })),
  { name: 'hud-onair', time: 'day', body: `place(-300, -176, 1.43); step(30); document.getElementById('toast').className = 'hud'; g.hud.opening('The State Taking of the Telephones', 'Free Roam, live from Soho'); return '';` },
  { name: 'hud-busted', time: 'day', body: `place(-300, -176, 1.43); step(60); g.gameplay.emit({ type: 'busted', lostPhones: 3, lostValue: 140, how: 'patrol', fine: 0 }); g.handleEvents(); return '';` },
  { name: 'hud-condition', time: 'day', body: `place(-300, -176, 1.43); step(600); g.hud.hurt(18); g.gameplay.condition.value = 18; g.hud.updateCondition(18); for (let i = 0; i < 30; i++) g.updateHud(1 / 60); document.getElementById('opening').classList.remove('show'); return '';` },
  { name: 'hud-hospital', time: 'day', body: `place(-300, -176, 1.43); step(60); g.profile.cash = 360; g.gameplay.emit({ type: 'busted', lostPhones: 2, lostValue: 90, how: 'hospital', fine: 40 }); g.handleEvents(); return '';` },
  // FB-1226-2: How to play, page by page, and its controls for a gamepad.
  ...([['job', 0], ['controls', 1], ['stunts', 2], ['versus', 3], ['radar', 4], ['pad', 1]] as const).map(([id, n]) => ({
    name: `hud-howto-${id}`,
    time: 'day' as const,
    body: `place(-300, -176, 1.43); step(30); g.mode = 'title'; g.hud.setVisible(false); g.actions.pad = () => ${id === 'pad'}; g.actions.toTitle(); const M = g.menus; M.show({ ...M.screen }, M.screen.items.findIndex((i) => i.label === 'How to play')); M.activate(); for (let i = 0; i < ${n}; i++) M.adjust(1); return document.getElementById('menu').innerText.split(/\\s+/).length + ' words';`,
  })),
  { name: 'hud-pause', time: 'day', body: `g.bustedTimer = 0; g.bustedEl.hidden = true; g.mode = 'playing'; place(-300, -176, 1.43); step(30); g.hud.setVisible(true); Object.getPrototypeOf(g).pause.call(g); return '';` },
  { name: 'hud-shop', time: 'day', body: `g.menus.hide(); g.mode = 'playing'; g.profile.owned.length = 0; g.profile.owned.push('bicycle'); g.profile.cash = 1900; const v = g.city.nav.venues.find((q) => q.kind === 'bikes'); place(v.x, v.z, v.h); step(10); g.openShop(v.id); g.menus.move(1); return '';` },
  // FB-1201: ride shops, as a rider with the money sees them.
  ...([['oxford', 2, 'day'], ['soho', 3, 'night'], ['foubert', 0, 'day']] as const).map(([id, n, time]) => ({
    name: `fb1201-shop-${id}`,
    time,
    body: `
      const v = g.city.nav.venues.filter((q) => q.kind === 'bikes')[${n}];
      g.profile.owned.length = 0; g.profile.owned.push('bicycle'); g.profile.vehicle = 'bicycle'; g.profile.cash = 640; g.gameplay.applyVehicle();
      // Along the street from it, looking at it.
      const ax = Math.cos(v.h), az = Math.sin(v.h), ox = Math.sin(v.h), oz = -Math.cos(v.h);
      const x = v.x + ox * 6 - ax * 14, z = v.z + oz * 6 - az * 14;
      place(x, z, Math.atan2(v.x + ox * 2 - x, -(v.z + oz * 2 - z)));
      step(40); for (let k = 0; k < 60; k++) g.updateHud(1 / 60);
      return v.name + ', ' + v.street + '; ' + document.getElementById('hud-goal-text').textContent;`,
  })),
  {
    name: 'fb1201-shop-menu',
    time: 'day',
    body: `
      g.profile.owned.length = 0; g.profile.owned.push('bicycle'); g.profile.vehicle = 'bicycle'; g.profile.cash = 1900; g.gameplay.applyVehicle();
      const v = g.city.nav.venues.find((q) => q.kind === 'bikes'); place(v.x, v.z, v.h); step(10); g.openShop(v.id); return '';`,
  },
  {
    name: 'fb1201-saving',
    time: 'day',
    body: `
      g.menus.hide(); g.mode = 'playing'; g.hud.setVisible(true);
      g.profile.owned.length = 0; g.profile.owned.push('bicycle'); g.profile.cash = 240;
      place(-100, -172, 1.7); step(200); return document.getElementById('hud-goal-text').textContent;`,
  },
  {
    name: 'fb1201-crowd',
    time: 'day',
    body: `
      const out = [];
      for (const [n, x, z, h] of [['Oxford Street', -100, -175, 1.7], ['the Circus', -440, -135, 1.2], ['Wardour Street', 100, 60, 2.6], ['Berwick Street', 20, 60, 2.6], ['Frith Street', 260, 40, 2.8], ['Oxford Street', -100, -175, 1.7]]) {
        place(x, z, h); step(1);
        let p = 0, u = 0, k = 0;
        for (let i = 0; i < 900; i++) { g.gameplay.wanted.heat = 0; step(1); if (i > 500 && i % 40 === 0) { k++; for (const q of g.gameplay.peds.peds) if (q.active && Math.hypot(q.x - x, q.z - z) < 30) { p++; if (q.state === 'using_phone') u++; } } }
        out.push(n + ' ' + (p / k).toFixed(0) + ' people, ' + (u / k).toFixed(0) + ' phones');
      }
      return out.join('; ');`,
  },
  {
    // What a snatch costs the frame it happens in.
    name: 'fb1201-snatch-cost',
    time: 'day',
    body: `
      place(-100, -175, 1.7); step(300);
      const cost = (press) => { const t = performance.now(); if (press) g.snatchPress.read(true, true); g.simStep(); g.updateView(1 / 60); g.handleEvents(); g.updateHud(1 / 60); g.updateAudio(1 / 60); return performance.now() - t; };
      let n = 0, worst = 0, sum = 0, idle = 0;
      for (let i = 0; i < 120; i++) idle = Math.max(idle, cost(false));
      for (let k = 0; k < 24; k++) {
        const t = g.gameplay.peds.peds.find((p) => p.active && p.state === 'using_phone' && Math.hypot(p.x - g.bike.curr.x, p.z - g.bike.curr.z) > 1);
        if (!t) break;
        g.bike.placeAt({ x: t.x + 1, z: t.z, heading: 0 }); g.gameplay.cooldown = 0; g.gameplay.target = -1; g.gameplay.wanted.heat = 0;
        cost(false);
        const held = g.gameplay.score.phonesHeld; const c = cost(true); if (g.gameplay.score.phonesHeld > held) { n++; worst = Math.max(worst, c); sum += c; }
        for (let i = 0; i < 20; i++) cost(false);
      }
      return n + ' snatches: ' + (sum / n).toFixed(2) + ' ms each, worst ' + worst.toFixed(2) + '; quiet frame worst ' + idle.toFixed(2);`,
  },
  {
    // Not a picture: every ride on the same stretch of Oxford Street, from a standstill, then with a bag, then boosted.
    name: 'ride-vehicles',
    time: 'day',
    body: `
      const out = [];
      for (const id of ['bicycle', 'scooter', 'ebike', 'motorbike']) for (const how of ['plain', 'bag of 8', 'boost']) {
        g.startMission('free'); g.profile.vehicle = id; g.gameplay.applyVehicle();
        g.gameplay.score.bag.length = 0; g.gameplay.score.phonesHeld = 0;
        if (how === 'bag of 8') { for (let i = 0; i < 8; i++) g.gameplay.score.bag.push({ tier: 'battered', value: 1 }); g.gameplay.score.phonesHeld = 8; }
        // Charing Cross Road has room to run.
        const e = (window.__track ??= (() => {
          let best = null, len = 0;
          const E = g.city.nav.roads.edges, R = g.minimap.reach;
          const clear = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; for (let d = 0; d < l; d += 1) for (const o of [-1.2, 0, 1.2]) if (!R.has(a[0] + tx * d - tz * o, a[1] + tz * d + tx * o)) return false; return true; };
          for (const e of E) for (const p of e.points) for (const f of E) if (f.name === e.name && e.name) for (const q of f.points) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > len && l < 220 && clear(p, q)) { len = l; best = [p, q]; } }
          return best;
        })()); const h = Math.atan2(e[1][0] - e[0][0], -(e[1][1] - e[0][1]));
        g.bike.placeAt({ x: e[0][0], z: e[0][1], heading: h });
        g.bike.motion.charge = g.bike.tuning.boostTank;
        let top = 0, t50 = 0, d2 = 0; const x0 = g.bike.curr.x, z0 = g.bike.curr.z;
        for (let t = 0; t < 60 * 9 && Math.hypot(g.bike.curr.x - x0, g.bike.curr.z - z0) < Math.hypot(e[1][0] - x0, e[1][1] - z0) - 8; t++) {
          for (const q of g.gameplay.peds.peds) q.active = false; for (const q of g.gameplay.traffic.cars) q.active = false; for (const q of g.gameplay.police.units) q.active = false;
          const c = g.bike.curr; const want = Math.atan2(e[1][0] - c.x, -(e[1][1] - c.z)); let dh = want - c.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          g.bikeInput = { throttle: 1, brake: 0, steer: Math.max(-1, Math.min(1, dh * 2)), handbrake: false, boost: how === 'boost' };
          g.simStep(); top = Math.max(top, g.bike.speed);
          const d = Math.hypot(c.x - x0, c.z - z0); if (!t50 && d > 50) t50 = t / 60; if (t === 120) d2 = d;
        }
        out.push(id + ' ' + how + ': top ' + (top * 2.237).toFixed(0) + ' mph, 2 s ' + d2.toFixed(0) + ' m, 50 m in ' + t50.toFixed(1) + ' s');
      }
      return '\\n' + out.join('\\n');`,
  },
  {
    // The whole radar picture, laid out flat.
    name: 'radar-sheet',
    time: 'day',
    body: `
      const c = g.minimap.roads; const o = document.createElement('canvas');
      o.width = 1280; o.height = 720; o.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9999;background:#18161f';
      const k = Math.min(1280 / c.width, 720 / c.height);
      const x = o.getContext('2d'); x.drawImage(c, (1280 - c.width * k) / 2, (720 - c.height * k) / 2, c.width * k, c.height * k);
      document.body.append(o);
      return c.width + 'x' + c.height;`,
  },
  // Diagnostic: baked shopfront triangles that no rebuilt front can ever take over (Leo, 2 Dec: legacy fronts).
  {
    name: 'diag-legacy',
    time: 'day',
    body: `
      const TILES = ${JSON.stringify(TILES)};
      const town = g.slice.town; const { tri } = town.old; const p = town.v.clone();
      const cl = new Map();
      for (let t = 0; t < tri.m.length; t++) {
        const name = TILES[tri.layer[t]] || '';
        if (!/^(sf_|board_|venue_|fascia_grand)/.test(name)) continue;
        const y = tri.c[t * 3 + 1]; if (y < 0.3 || y > 6) continue;
        p.set(tri.c[t * 3], y, tri.c[t * 3 + 2]);
        let ok = false;
        for (const id of town.frontGrid.get(Math.floor(p.x / 8) + ',' + Math.floor(p.z / 8)) || []) if (town.inSlab(town.fronts[id], p)) { ok = true; break; }
        if (ok) continue;
        const k = Math.floor(p.x / 12) + ',' + Math.floor(p.z / 12);
        const c = cl.get(k) || { n: 0, x: 0, z: 0, names: {} }; c.n++; c.x += p.x; c.z += p.z; c.names[name] = (c.names[name] || 0) + 1; cl.set(k, c);
      }
      const out = [...cl.values()].filter((c) => c.n >= 6).map((c) => [+(c.x / c.n).toFixed(0), +(c.z / c.n).toFixed(0), c.n, Object.keys(c.names).slice(0, 3).join('|')]);
      // Why: the nearest wall edge to each, and which rule left it out.
      const why = {}; const ex = {};
      const B = g.city.nav.bounds;
      for (const [x, z] of out) {
        let best = null, bd = 1e9;
        for (const w of g.city.collision.walls) { const r = w.ring, N = r.length / 2; for (let i = 0; i < N; i++) { const j = (i + 1) % N; const ax = r[i*2], az = r[i*2+1], bx = r[j*2], bz = r[j*2+1]; const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); const d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; best = { w, L: Math.hypot(dx, dz) }; } } }
        let k = 'other';
        if (!best || bd > 4) k = 'nowall>4m';
        else if (best.w.y0 > 1) k = 'y0>1';
        else if (best.w.y1 < 4.6) k = 'y1<4.6:' + best.w.y1.toFixed(1);
        else if (best.L < 3) k = 'L<3';
        else if (x < B.minX + 4 || x > B.maxX - 4 || z < B.minZ + 4 || z > B.maxZ - 4) k = 'edge';
        else if (g.slice.covers(x, z)) k = 'slice';
        why[k] = (why[k] || 0) + 1; (ex[k] = ex[k] || []).length < 4 && ex[k].push([x, z, +bd.toFixed(1)]);
      }
      return JSON.stringify(B) + ' ' + out.length + ' clusters ' + JSON.stringify(why) + ' ' + JSON.stringify(ex);`,
  },
  // Street props to the slice standard (Leo, 2 Dec): one of each, close.
  ...(['phone_box', 'station', 'street_board', 'lamp', 'bus_stop', 'bench', 'post_box', 'signal'] as const).map((type) => ({
    name: `props-${type}`,
    time: 'day' as const,
    body: `
      const ps = g.city.nav.props.filter((p) => p.type === '${type}' && Math.abs(p.x) < 420 && Math.abs(p.z) < 300);
      const p = ps[Math.floor(ps.length / 3)];
      const h = p.h ?? 0;
      const fx = -Math.sin(h), fz = Math.cos(h);
      place(p.x - fx * 9, p.z - fz * 9, h); step(5);
      const town = g.slice.town;
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 20; i++) step(1);
      g.hud.setVisible(false);
      const d = ${type === 'bus_stop' || type === 'station' ? 6 : 4.2};
      const a = h + 0.55;
      look(p.x + Math.sin(a) * d, ${type === 'lamp' || type === 'signal' ? 2.6 : 1.7}, p.z - Math.cos(a) * d, a + Math.PI, ${type === 'lamp' || type === 'signal' ? 0.25 : 0.05});
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return '${type} ' + ps.length + ' at ' + p.x.toFixed(0) + ',' + p.z.toFixed(0);`,
  })),
  {
    name: 'props-barrier',
    time: 'day',
    body: `
      const w = g.barriers.where[Math.floor(g.barriers.where.length / 5)].panel;
      const fx = Math.sin(w.h), fz = -Math.cos(w.h);
      place(w.x - fx * 6, w.z - fz * 6, w.h); step(5);
      const town = g.slice.town;
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 20; i++) step(1);
      g.hud.setVisible(false);
      const a = w.h + Math.PI + 0.6;
      look(w.x + Math.sin(a) * 3.5, 1.5, w.z - Math.cos(a) * 3.5, a + Math.PI, 0.12);
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return w.x + ',' + w.z;`,
  },
  // FB-1209: Oxford Circus looking west, where the audit saw flat baked fronts past the barriers (and north-west).
  ...([['circus-west', -445, -143, -Math.PI / 2], ['circus-nw', -445, -143, -Math.PI / 4]] as const).map(([n, x, z, h]) => ({
    name: `fix-${n}`,
    time: 'day' as const,
    body: `
      const town = g.slice.town;
      place(${x} + 6, ${z}, ${h}); step(5);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 20; i++) step(1);
      g.hud.setVisible(false);
      look(${x}, 1.7, ${z}, ${h}, 0.08);
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return town.fronts.length + ' fronts';`,
  })),
  // FB-1209: the shop tiles the audit found uncovered inside the barriers, each from in front of its nearest shop unit.
  ...([[-255, 51], [-247, 64], [-148, 141], [-145, 145], [111, -9], [290, 89], [255, 19], [404, 212]] as const).map(([x, z], i) => ({
    name: `tiles-${i}`,
    time: 'day' as const,
    body: `
      const town = g.slice.town;
      const f = town.fronts.filter((f) => f.podium).sort((p, q) => Math.hypot((p.a[0] + p.b[0]) / 2 - ${x}, (p.a[1] + p.b[1]) / 2 - ${z}) - Math.hypot((q.a[0] + q.b[0]) / 2 - ${x}, (q.a[1] + q.b[1]) / 2 - ${z}))[0];
      const mx = f ? (f.a[0] + f.b[0]) / 2 : ${x}, mz = f ? (f.a[1] + f.b[1]) / 2 : ${z};
      const nx = f ? -(f.b[1] - f.a[1]) / f.length : 0, nz = f ? (f.b[0] - f.a[0]) / f.length : 1;
      let D = 9;
      if (f) for (const o of town.fronts) {
        if (o === f) continue;
        const ex = o.b[0] - o.a[0], ez = o.b[1] - o.a[1], den = nx * ez - nz * ex;
        if (Math.abs(den) < 1e-6) continue;
        const t = ((o.a[0] - mx) * ez - (o.a[1] - mz) * ex) / den, u = ((o.a[0] - mx) * nz - (o.a[1] - mz) * nx) / den;
        if (t > 0.5 && u >= -0.05 && u <= 1.05) D = Math.min(D, Math.max(2.5, t - 0.8));
      }
      const h = Math.atan2(-nx, nz);
      place(mx + nx * D * 0.5, mz + nz * D * 0.5, h + Math.PI / 2); step(5);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 20; i++) step(1);
      g.hud.setVisible(false);
      look(mx + nx * D, 1.7, mz + nz * D, h, 0.1);
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return f ? 'front ' + Math.round(mx) + ',' + Math.round(mz) + ' h ' + f.h.toFixed(1) + ' len ' + f.length.toFixed(1) + ' from point ' + Math.hypot(mx - ${x}, mz - ${z}).toFixed(1) + ' D ' + D.toFixed(1) : 'none';`,
  })),
  // LDN-SIGNATURE pieces that are not a front: the Chinatown gate (looking back west down Gerrard Street), the Carnaby
  // arch (from up Carnaby Street) and the Prince Edward's banner (from across Old Compton Street).
  ...([['gate', 239, 274, 0.22], ['arch', -194, 172, 0.3], ['prince', 312, 72, 0.4]] as const).flatMap(([id, cx, cz, pitch]) =>
    (['day', 'night'] as const).map((time) => ({
      name: `sig-${id}${time === 'night' ? '-night' : ''}`,
      time,
      body: `
      const town = g.slice.town;
      const p = town.pieces.find((q) => q.id === '${id}');
      if (!p) return 'no piece';
      const tx = '${id}' === 'prince' ? 306.9 : p.x, tz = '${id}' === 'prince' ? 63.9 : p.z;
      const h = Math.atan2(tx - ${cx}, -(tz - ${cz}));
      place(${cx} - Math.sin(h) * 7, ${cz} + Math.cos(h) * 7, h); step(5);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 20; i++) step(1);
      g.hud.setVisible(false);
      look(${cx}, 1.7, ${cz}, h, ${pitch});
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return town.pieces.map((q) => q.id + '@' + Math.round(q.x) + ',' + Math.round(q.z)).join(' ');`,
    })),
  ),
  // LDN-SIGNATURE: each landmark's main front from across its street (docs/SIGNATURE_FRONTS.md).
  ...(['furniture', 'twigg', 'palace', 'outernot', 'timberly', 'tinsoldier', 'palladino', 'clearroom', 'percy', 'pile', 'lantern', 'shows', 'domino', 'denmark'] as const).flatMap((id) =>
    (['day', 'night'] as const).map((time) => ({
      name: `sig-${id}${time === 'night' ? '-night' : ''}`,
      time,
      body: `
      const town = g.slice.town;
      const f = town.fronts.find((f) => f.sig && f.sig.id === '${id}' && f.sig.main);
      if (!f) return 'not found: ' + JSON.stringify(town.signatures);
      const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2;
      const nx = -(f.b[1] - f.a[1]) / f.length, nz = (f.b[0] - f.a[0]) / f.length;
      // As far back as the street allows: stop short of the first building front behind the camera's line.
      let D = Math.max(17, f.length * 1.3);
      const ox = mx + nx * 0.5, oz = mz + nz * 0.5;
      for (const o of town.fronts) {
        if (o === f) continue;
        const ex = o.b[0] - o.a[0], ez = o.b[1] - o.a[1];
        const den = nx * ez - nz * ex;
        if (Math.abs(den) < 1e-6) continue;
        const t = ((o.a[0] - ox) * ez - (o.a[1] - oz) * ex) / den;
        const u = ((o.a[0] - ox) * nz - (o.a[1] - oz) * nx) / den;
        if (t > 0 && u >= -0.05 && u <= 1.05) D = Math.min(D, Math.max(6, t - 1));
      }
      const h = Math.atan2(-nx, nz);
      place(mx + nx * 6, mz + nz * 6, h); step(5);
      for (let i = 0; i < 4000 && (i < 3 || town.pending > 0); i++) g.updateView(1 / 60);
      for (let i = 0; i < 20; i++) step(1);
      g.hud.setVisible(false);
      look(mx + nx * D, 1.7, mz + nz * D, h, 0.42);
      for (let i = 0; i < 20; i++) g.updateView(1 / 60);
      return JSON.stringify(town.signatures) + ' at ' + Math.round(mx) + ',' + Math.round(mz) + ' len ' + f.length.toFixed(1) + ' h ' + f.h.toFixed(1) + ' D ' + D.toFixed(1) + ' n ' + nx.toFixed(2) + ',' + nz.toFixed(2);`,
    })),
  ),
  ...DIALS,
  { name: 'stunt-wheelie', time: 'day', body: `${STUNT} go(90, () => ({ throttle: S().pitch < 0.6 ? 1 : 0, stunt: true }), () => S().pitch > 0.7); side(); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-wheelie-chase', time: 'day', body: `${STUNT} go(90, () => ({ throttle: S().pitch < 0.6 ? 1 : 0, stunt: true }), () => S().pitch > 0.7); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-hop', time: 'day', body: `${STUNT} go(60, (i) => ({ throttle: 1, ...tap(i) }), () => S().air > 1.3); side(5.5, 1.6); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-backflip-a', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { brake: 1 } : {}) }), () => S().turned > 1.2); side(5.5, 1.8); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-backflip-b', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { brake: 1 } : {}) }), () => S().turned > 3.1); side(5.5, 1.8); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-frontflip-a', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { throttle: 1 } : {}) }), () => S().turned > 1.2); side(5.5, 1.8); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-frontflip-b', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { throttle: 1 } : {}) }), () => S().turned > 3.1); side(5.5, 1.8); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-spin-a', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { steer: 1 } : {}) }), () => S().turned > 1.2); side(5.5, 1.8); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-spin-b', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { steer: 1 } : {}) }), () => S().turned > 3.1); side(5.5, 1.8); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-backflip-chase', time: 'day', body: `${STUNT} go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 8 && i < 16 ? { brake: 1 } : {}) }), () => S().turned > 2.6); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'stunt-fell', time: 'day', body: `${STUNT} for (const t of ['standard', 'flagship', 'battered', 'standard', 'flagship', 'standard', 'battered', 'standard']) g.gameplay.score.bag.push({ tier: t, value: 100 }); g.gameplay.score.phonesHeld = 8; go(90, (i) => ({ throttle: i < 7 ? 1 : 0, ...tap(i), ...(i > 40 ? { brake: 1 } : {}) }), () => g.gameplay.loose.length > 0); go(70, () => ({})); return JSON.stringify([g.bike.speed.toFixed(1), g.gameplay.condition.value, S().mode, S().pitch.toFixed(2), S().air.toFixed(2), S().turned.toFixed(2), g.gameplay.loose.length]);` },
  { name: 'item-row', time: 'day', body: `${ITEM} ['banana', 'hands', 'queue', 'stand', 'feed'].forEach((k, i) => { const [x, z] = to(7, (i - 2) * 1.5); Object.assign(I.spots[i], { x, z, kind: k, wait: 0 }); }); for (const p of G.peds.peds) { const [x, z] = to(5, 0); if (Math.hypot(p.x - x, p.z - z) < 6) p.active = false; } step(1); from(2.6, 0, 1.3, 7, 0, -0.14); return I.spots.length;` },
  { name: 'item-row-night', time: 'night', body: `${ITEM} ['banana', 'hands', 'queue', 'stand', 'feed'].forEach((k, i) => { const [x, z] = to(9, (i - 2) * 1.6); Object.assign(I.spots[i], { x, z, kind: k, wait: 0 }); }); I.held.push('banana', 'queue'); step(1); return I.held.join();` },
  { name: 'hud-items', time: 'day', body: `${ITEM} I.held.push('hands', 'queue'); step(420); g.gameplay.condition.value = 46; step(30); document.getElementById('opening').classList.remove('show'); return I.held.join();` },
  { name: 'hud-free-stash', time: 'day', body: `${ITEM} I.held.push('banana'); G.score.bag.push({ tier: 'standard', value: 100 }); G.score.phonesHeld = 1; step(420); document.getElementById('opening').classList.remove('show'); return document.getElementById('mission').innerText;` },
  // VERSUS: the start, a while in, and the result.
  // D-045: what lies about in a match, in a row; the vest and a ball on its way; the horn; the pigeon; and what a stunt says.
  { name: 'match-row', time: 'day', body: `${MATCH} ['banana', 'ball', 'horn', 'vest', 'bird', 'hands'].forEach((k, i) => { const [x, z] = to(6, (i - 2.5) * 1.35); Object.assign(I.spots[i], { x, z, kind: k, wait: 0 }); }); I.held.push('ball', 'vest'); step(30); return I.spots.length;` },
  { name: 'match-ball', time: 'day', body: `${MATCH} put(it, 15, 1.2, H, 0); use('vest'); use('ball'); step(12); return I.balls.length;` },
  { name: 'match-horn', time: 'day', body: `${MATCH} put(it, 6, 1.6, H, 0); use('horn'); step(12); return it.bike.motion.stun;` },
  { name: 'match-bird', time: 'day', body: `${MATCH} for (let i = 0; i < 6; i++) it.rules.score.bag.push({ tier: 'standard', value: 100 }); it.rules.score.phonesHeld = 6; put(it, 18, 1.5, H, 0); use('bird'); step(24); return I.bird.x - g.bike.curr.x;` },
  { name: 'match-stake', time: 'day', body: `${MATCH} put(it, 7, 1.2, H, 0); Object.assign(me.bike.motion.stunt, { mode: 'air', air: 0.9, vy: 2, axis: 'spin', dir: 1, turning: true, turned: 1.2 }); step(2); return document.getElementById('names').innerText;` },
  { name: 'match-hit', time: 'day', body: `${MATCH} for (let i = 0; i < 6; i++) it.rules.score.bag.push({ tier: 'standard', value: 100 }); it.rules.score.phonesHeld = 6; put(it, 4, 1.4, H, 0); put(me, 0, 0, H, 7); g.bikeInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false }; Object.assign(me.bike.motion.stunt, { mode: 'air', air: 0.9, vy: 3, axis: 'spin', dir: 1, turning: true, turned: 1.2 }); step(26); return document.getElementById('toast').textContent;` },
  { name: 'versus-edge', time: 'day', body: `${AT} g.areaNext = 0; g.actions.startMatch(3); step(30); document.getElementById('opening').classList.remove('show'); const p = g.match.area.panels[Math.floor(g.match.area.panels.length / 2)]; at(p.x - Math.sin(p.h) * -14, 3, p.z + Math.cos(p.h) * -14, p.x, p.z, -0.08); return g.match.area.name;` },
  { name: 'versus-start', time: 'day', body: `g.areaNext = 1; g.actions.startMatch(3); step(30); document.getElementById('opening').classList.remove('show'); return document.getElementById('board').innerText.replace(/\\s+/g, ' ');` },
  { name: 'versus-chase', time: 'day', body: `g.areaNext = 2; g.actions.startMatch(3); step(300); g.gameplay.out = 'patrol'; g.watch(); step(900); document.getElementById('opening').classList.remove('show'); return g.watched.name + ': ' + document.getElementById('board').innerText.replace(/\\s+/g, ' ');` },
  { name: 'hud-items-brief', time: 'dusk', body: `g.startMission('versus'); ${ITEM} I.held.length = 0; I.held.push('feed'); step(480); document.getElementById('opening').classList.remove('show'); return document.getElementById('mission-title').textContent;` },
  // TUTORIAL: the tutorial's panel, a part or two of it.
  ...([['snatch', 2, 'day', ''], ['stash', 4, 'day', 'G.score.bag.push({ tier: \'standard\', value: 100 }); G.score.phonesHeld = 1;'], ['item', 7, 'dusk', ''], ['throw', 8, 'day', ''], ['nudge', 6, 'day', 'R.waited = 60;']] as const).map(([id, n, time, more]) => ({
    name: `hud-tutorial-${id}`,
    time: time as 'day',
    body: `g.startMission('tutorial'); const G = g.gameplay; const R = G.mission.tutorial; const to = (n) => { while (R.at < n) G.skipPart(); }; to(${n}); R.brief = false; ${more} step(200); document.getElementById('opening').classList.remove('show'); return document.getElementById('mission').innerText.replace(/\\n/g, ' / ');`,
  })),
  // And its instructions: the street stopped, somebody or something to look at.
  ...([['ride', 0], ['snatch', 2], ['wheelie', 6], ['throw', 8]] as const).map(([id, n]) => ({
    name: `tutorial-brief-${id}`,
    time: 'day' as const,
    body: `g.startMission('tutorial'); const R = g.gameplay.mission.tutorial; while (R.at < ${n}) g.gameplay.skipPart(); let n = 0; do { step(12); g.stageBrief(0); } while (!g.shot && n++ < 60); g.shotAge = 1.1; g.stageBrief(0); return JSON.stringify([n, g.shot.rider, document.getElementById('brief-card').innerText.replace(/\\n/g, ' / ')]);`,
  })),
  { name: 'hud-items-rest', time: 'night', body: `${ITEM} I.held.push('banana', 'stand'); step(480); g.hud.hurt(20); g.gameplay.condition.value = 20; step(100); document.getElementById('opening').classList.remove('show'); return I.held.join();` },
  { name: 'item-banana', time: 'day', body: `${ITEM} press('banana'); g.bike.placeAt({ x: to(7, 0)[0], z: to(7, 0)[1], heading: H }); const u = officer(-7, 0); let n = 0; while (u.stun <= 0 && n++ < 400) { G.wanted.stars = 1; step(1); } step(12); const k = I.skins[0]; at(k.x + R[0] * 3.4, 1.5, k.z + R[1] * 3.4, k.x, k.z, -0.32); return JSON.stringify([n, u.stun.toFixed(1), I.skins.length]);` },
  { name: 'item-hands', time: 'day', body: `${ITEM} crowd(9, (i) => 4 + (i % 3) * 1.4); press('hands'); step(17); from(8, 5, 2.4, 0, 0, -0.16); return G.score.phonesHeld + ' phones';` },
  { name: 'item-hands-chase', time: 'day', body: `${ITEM} crowd(9, (i) => 4 + (i % 3) * 1.4); press('hands'); step(17); return G.score.phonesHeld + ' phones';` },
  { name: 'item-queue', time: 'day', body: `${ITEM} press('queue'); const u = officer(-9, 4); for (let i = 0; i < 600; i++) { G.wanted.stars = 1; step(1); } const L = I.line; at(L.x + R[0] * 6 - F[0] * 2, 1.9, L.z + R[1] * 6 - F[1] * 2, L.x - F[0] * 3.5, L.z - F[1] * 3.5, -0.1); return JSON.stringify([u.state, L.places.map((p) => (p.ped >= 0 ? 'p' : p.unit >= 0 ? 'o' : '.')).join('')]);` },
  { name: 'item-queue-sign', time: 'day', body: `${ITEM} press('queue'); step(420); const L = I.line; at(L.x + F[0] * 2.6 + R[0] * 0.9, 1.6, L.z + F[1] * 2.6 + R[1] * 0.9, L.x, L.z, -0.06); return '';` },
  { name: 'item-stand', time: 'day', body: `${ITEM} press('stand'); step(60); return G.pips().join();` },
  { name: 'item-feed', time: 'day', body: `${ITEM} press('feed'); g.bike.placeAt({ x: to(6, 0)[0], z: to(6, 0)[1], heading: H }); step(110); const f = I.flock; at(f.x + F[0] * 11 + R[0] * 4, 2.6, f.z + F[1] * 11 + R[1] * 4, f.x, f.z, -0.08); return f.left.toFixed(1);` },
  { name: 'item-feed-close', time: 'day', body: `${ITEM} press('feed'); g.bike.placeAt({ x: to(9, 0)[0], z: to(9, 0)[1], heading: H }); step(110); const f = I.flock; at(f.x + F[0] * 5, 1.3, f.z + F[1] * 5, f.x, f.z, -0.05); return '';` },
];
