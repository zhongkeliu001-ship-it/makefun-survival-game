// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (walk to the nearest resource, gather it, build a campfire and a shelter when the
// stock allows, stay by the fire at night), so the frame is what a real game looks like
// and the same seed always gives the same frame.
import { DAY_LENGTH, PLAYER, STEP } from './config.js';
import { EVENT_OVER, EVENT_RESCUED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_RESCUED, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 52; // mid-afternoon: clearly day, campfire and shelter already built
const NIGHT_SECONDS = 114; // past dusk (87 s), wolves closing in on the fire
const END_LIMIT_SECONDS = 600;

/** Walk toward (tx, ty), or stand still when already there. */
function toward(state, tx, ty) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const d = Math.hypot(dx, dy);
  if (d < 10) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}

/** One autopilot decision per step: returns the movement vector. */
function autopilot(world, state) {
  const p = state.player;
  const night = world.isNight();
  // Eat when peckish and there is food.
  if (p.hunger < 45) {
    for (const kind of ['cooked', 'coconut', 'fish', 'berry', 'meat']) {
      if (p.inv[kind] > 0) { world.eat(kind); break; }
    }
  }
  // At night, hug the campfire; the wolves circle outside its glow.
  if (night) {
    const fire = world.nearestCampfire(10000);
    if (fire) {
      const d = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (d > 70) return toward(state, fire.x, fire.y);
      return { x: 0, y: 0 };
    }
    return toward(state, 640, 380);
  }
  // By day: build a campfire, then a shelter, then a torch, as soon as the stock allows.
  if (state.built === 0) {
    world.selectBuild('campfire');
    if (p.inv.wood >= 3 && p.inv.stone >= 2) world.build();
  } else if (state.built === 1) {
    world.selectBuild('shelter');
    if (p.inv.wood >= 5) world.build();
  } else {
    world.selectBuild('torch');
    if (p.inv.wood >= 2 && p.inv.torch === 0) world.build();
  }
  // Cook spare fish while passing a fire.
  if (p.inv.fish > 0 && world.nearestCampfire(130)) world.cook();
  // Gather the nearest thing with anything left in it.
  let target = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestD) { bestD = d; target = node; }
  }
  if (target) {
    if (bestD <= PLAYER.gatherRange * 0.8) {
      world.gather();
      return { x: 0, y: 0 };
    }
    return toward(state, target.x, target.y);
  }
  return { x: 0, y: 0 };
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A castaway who never gathers, never eats and never runs: the wolves find them.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, { x: 0, y: 0 });
      if (events & EVENT_OVER) break;
      if (events & EVENT_RESCUED) break;
    }
    return { screen: state.rescued ? SCREEN_RESCUED : SCREEN_OVER, best: state.score };
  }
  const limit = name === 'night' ? NIGHT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world, state));
    if (events & (EVENT_OVER | EVENT_RESCUED)) break;
  }
  // Keep swinging at any wolf that got too close, so the night frame shows a fight.
  for (let index = 0; index < 30; index += 1) {
    world.attack();
    world.step(STEP, { x: 0, y: 0 });
  }
  return { screen: state.rescued ? SCREEN_RESCUED : SCREEN_PLAY, best: state.score };
}
