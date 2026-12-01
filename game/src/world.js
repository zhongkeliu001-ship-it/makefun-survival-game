// The game's rules and state, with no drawing and no browser in it: the castaway, the
// island's palms, rocks, berry bushes and fishing spots, the campfires and shelters you
// build, the wolves that come at night, and the day/night clock. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  BUILD, BUILD_ORDER, DAY_END, DAY_LENGTH, FIELD, FOOD, ISLAND, MEADOW,
  PLAYER, RESCUE_DAY, RESOURCE, SCORE, WOLF,
} from './config.js';

export const KIND_PALM = 'palm';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FISH = 'fish';

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DIE = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_COOK = 32;
export const EVENT_REST = 64;
export const EVENT_DAWN = 128;
export const EVENT_HOWL = 256;
export const EVENT_OVER = 512;
export const EVENT_RESCUED = 1024;
export const EVENT_DENIED = 2048;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Is (x, y) inside the ellipse, shrunk by `margin`? */
function insideIsland(x, y, margin) {
  const dx = (x - ISLAND.cx) / (ISLAND.rx - margin);
  const dy = (y - ISLAND.cy) / (ISLAND.ry - margin);
  return dx * dx + dy * dy <= 1;
}

function ellipsePoint(random, rx, ry, shrink) {
  const a = random() * Math.PI * 2;
  const r = Math.sqrt(random()) * shrink;
  return { x: ISLAND.cx + Math.cos(a) * rx * r, y: ISLAND.cy + Math.sin(a) * ry * r };
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, facing: -Math.PI / 2, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    inv: { wood: 0, stone: 0, berry: 0, coconut: 0, fish: 0, cooked: 0, meat: 0, torch: 0 },
    gatherCd: 0, attackCd: 0, swingT: 0, moving: false,
  };
  const nodes = [];
  const structures = [];
  const wolves = [];
  const state = {
    player, nodes, structures, wolves,
    day: 1, timeOfDay: 0.12, // a little after dawn
    score: 0, gathered: 0, built: 0, wolvesKilled: 0, cooked: 0,
    buildIndex: 0, over: false, rescued: false, nightSpawned: false,
    elapsed: 0, message: '', messageT: 0,
  };

  function scatterNodes() {
    nodes.length = 0;
    for (let i = 0; i < 8; i += 1) {
      const p = ellipsePoint(random, MEADOW.rx + 60, MEADOW.ry + 45, 0.95);
      nodes.push({ kind: KIND_PALM, x: p.x, y: p.y, amount: RESOURCE.palmWood, max: RESOURCE.palmWood, regrowT: 0, sway: random() * 6.28 });
    }
    for (let i = 0; i < 6; i += 1) {
      const p = ellipsePoint(random, MEADOW.rx, MEADOW.ry, 0.9);
      nodes.push({ kind: KIND_ROCK, x: p.x, y: p.y, amount: RESOURCE.rockStone, max: RESOURCE.rockStone, regrowT: 0 });
    }
    for (let i = 0; i < 5; i += 1) {
      const p = ellipsePoint(random, MEADOW.rx, MEADOW.ry, 0.9);
      nodes.push({ kind: KIND_BUSH, x: p.x, y: p.y, amount: RESOURCE.bushBerries, max: RESOURCE.bushBerries, regrowT: 0 });
    }
    for (let i = 0; i < 3; i += 1) {
      // Fishing spots sit on the wet sand at the water's edge.
      const a = (i / 3) * Math.PI * 2 + random() * 1.2;
      nodes.push({
        kind: KIND_FISH, x: ISLAND.cx + Math.cos(a) * (ISLAND.rx - 26), y: ISLAND.cy + Math.sin(a) * (ISLAND.ry - 22),
        amount: RESOURCE.fishSpot, max: RESOURCE.fishSpot, regrowT: 0, bob: random() * 6.28,
      });
    }
  }

  function reset() {
    player.x = ISLAND.cx;
    player.y = ISLAND.cy + 40;
    player.facing = -Math.PI / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.inv = { wood: 0, stone: 0, berry: 0, coconut: 0, fish: 0, cooked: 0, meat: 0, torch: 0 };
    player.gatherCd = 0;
    player.attackCd = 0;
    player.swingT = 0;
    player.moving = false;
    structures.length = 0;
    wolves.length = 0;
    state.day = 1;
    state.timeOfDay = 0.12;
    state.score = 0;
    state.gathered = 0;
    state.built = 0;
    state.wolvesKilled = 0;
    state.cooked = 0;
    state.buildIndex = 0;
    state.over = false;
    state.rescued = false;
    state.nightSpawned = false;
    state.elapsed = 0;
    state.message = '';
    state.messageT = 0;
    scatterNodes();
  }

  function isNight() {
    return state.timeOfDay >= DAY_END;
  }

  /** 0 in full daylight, 1 in the dark of night, ramping at dusk and dawn. */
  function darkness() {
    const t = state.timeOfDay;
    if (t < DAY_END - 0.06) return 0;
    if (t < DAY_END + 0.03) return (t - (DAY_END - 0.06)) / 0.09;
    if (t < 0.94) return 1;
    return Math.max(0, (1 - t) / 0.06);
  }

  function nearestNode(maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const node of nodes) {
      if (node.amount <= 0) continue;
      const d = dist(player.x, player.y, node.x, node.y);
      if (d < bestD) { bestD = d; best = node; }
    }
    return best;
  }

  function nearestCampfire(maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const s of structures) {
      if (s.kind !== 'campfire') continue;
      const d = dist(player.x, player.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function nearestShelter(maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const s of structures) {
      if (s.kind !== 'shelter') continue;
      const d = dist(player.x, player.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function say(message) {
    state.message = message;
    state.messageT = 3;
  }

  function spawnWolves() {
    const count = Math.min(1 + Math.floor(state.day / 2), 4);
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      wolves.push({
        x: ISLAND.cx + Math.cos(a) * (ISLAND.rx - 30),
        y: ISLAND.cy + Math.sin(a) * (ISLAND.ry - 24),
        hp: WOLF.health, attackCd: 0, phase: random() * 6.28,
      });
    }
  }

  function harvest(node) {
    player.gatherCd = PLAYER.gatherCooldown;
    player.facing = Math.atan2(node.y - player.y, node.x - player.x);
    node.amount -= 1;
    if (node.amount <= 0) node.regrowT = node.kind === KIND_FISH ? RESOURCE.fishRespawnSeconds : RESOURCE.regrowSeconds;
    if (node.kind === KIND_PALM) {
      player.inv.wood += 1;
      if (random() < RESOURCE.palmCoconutChance) player.inv.coconut += 1;
    } else if (node.kind === KIND_ROCK) {
      player.inv.stone += 1;
    } else if (node.kind === KIND_BUSH) {
      player.inv.berry += 2;
    } else if (node.kind === KIND_FISH) {
      player.inv.fish += 1;
    }
    state.gathered += 1;
    state.score += SCORE.perGather;
    return EVENT_GATHER;
  }

  function gather() {
    if (player.gatherCd > 0 || state.over || state.rescued) return 0;
    const node = nearestNode(PLAYER.gatherRange);
    if (!node) return EVENT_DENIED;
    return harvest(node);
  }

  /** Gather the resource nearest to the clicked point, if the player can reach it. */
  function gatherAt(x, y) {
    if (player.gatherCd > 0 || state.over || state.rescued) return 0;
    let best = null;
    let bestD = Infinity;
    for (const node of nodes) {
      if (node.amount <= 0) continue;
      const d = dist(node.x, node.y, x, y);
      if (d < bestD) { bestD = d; best = node; }
    }
    if (!best || bestD > 60) return 0;
    if (dist(player.x, player.y, best.x, best.y) > PLAYER.gatherRange) return EVENT_DENIED;
    return harvest(best);
  }

  function attack() {
    if (player.attackCd > 0 || state.over || state.rescued) return 0;
    player.attackCd = PLAYER.attackCooldown;
    player.swingT = 0.25;
    let events = 0;
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      const d = dist(player.x, player.y, wolf.x, wolf.y);
      if (d > PLAYER.attackRange) continue;
      const ang = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      let diff = Math.abs(ang - player.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc) continue;
      wolf.hp -= 1;
      if (wolf.hp <= 0) {
        wolves.splice(i, 1);
        player.inv.meat += 2;
        state.wolvesKilled += 1;
        state.score += SCORE.perWolf;
        events |= EVENT_WOLF_DIE;
      }
    }
    return events;
  }

  function selectedBuild() {
    return BUILD[BUILD_ORDER[state.buildIndex]];
  }

  function build() {
    if (state.over || state.rescued) return 0;
    const recipe = selectedBuild();
    if (recipe.key === 'torch' && player.inv.torch > 0) { say('You already carry a torch.'); return EVENT_DENIED; }
    if (player.inv.wood < recipe.wood || player.inv.stone < recipe.stone) {
      say(`Need ${recipe.wood} wood${recipe.stone ? ` and ${recipe.stone} stone` : ''} for a ${recipe.name}.`);
      return EVENT_DENIED;
    }
    player.inv.wood -= recipe.wood;
    player.inv.stone -= recipe.stone;
    if (recipe.key === 'torch') {
      player.inv.torch = 1;
    } else {
      const bx = player.x + Math.cos(player.facing) * 46;
      const by = player.y + Math.sin(player.facing) * 46;
      structures.push({ kind: recipe.key, x: Math.max(ISLAND.cx - ISLAND.rx + 40, Math.min(ISLAND.cx + ISLAND.rx - 40, bx)), y: Math.max(ISLAND.cy - ISLAND.ry + 40, Math.min(ISLAND.cy + ISLAND.ry - 40, by)), lit: true });
    }
    state.built += 1;
    state.score += SCORE.perBuild;
    return EVENT_BUILD;
  }

  function cook() {
    if (state.over || state.rescued) return 0;
    if (!nearestCampfire(130)) { say('Stand by a campfire to cook.'); return EVENT_DENIED; }
    if (player.inv.fish <= 0) { say('No raw fish to cook.'); return EVENT_DENIED; }
    player.inv.fish -= 1;
    player.inv.cooked += 1;
    state.cooked += 1;
    state.score += SCORE.perCook;
    return EVENT_COOK;
  }

  function eat(kind) {
    if (state.over || state.rescued) return 0;
    if (player.inv[kind] <= 0) return EVENT_DENIED;
    if (player.hunger >= PLAYER.maxHunger) { say('Already full.'); return EVENT_DENIED; }
    player.inv[kind] -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD[kind]);
    return EVENT_EAT;
  }

  function rest() {
    if (state.over || state.rescued) return 0;
    if (!isNight()) { say('You can only sleep at night.'); return EVENT_DENIED; }
    if (!nearestShelter(90)) { say('Build a shelter first, then rest beside it.'); return EVENT_DENIED; }
    // Sleep until dawn: the wolves leave, you heal, and a new day begins.
    wolves.length = 0;
    state.nightSpawned = false;
    state.timeOfDay = 0;
    state.day += 1;
    state.score += SCORE.perDay;
    player.health = Math.min(PLAYER.maxHealth, player.health + 30);
    player.hunger = Math.max(0, player.hunger - 25);
    if (state.day >= RESCUE_DAY) {
      state.rescued = true;
      return EVENT_REST | EVENT_RESCUED;
    }
    return EVENT_REST | EVENT_DAWN;
  }

  /**
   * One fixed step. `move` is {x, y} in -1..1. Returns event bit flags.
   */
  function step(dt, move) {
    if (state.over || state.rescued) return 0;
    let events = 0;
    state.elapsed += dt;
    if (state.messageT > 0) state.messageT -= dt;

    // --- clock ---
    const wasNight = isNight();
    state.timeOfDay += dt / DAY_LENGTH;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      state.score += SCORE.perDay;
      state.nightSpawned = false;
      wolves.length = 0;
      events |= EVENT_DAWN;
      if (state.day >= RESCUE_DAY) {
        state.rescued = true;
        return events | EVENT_RESCUED;
      }
    }
    if (!wasNight && isNight() && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolves();
      events |= EVENT_HOWL;
    }

    // --- hunger / health ---
    player.hunger -= (isNight() ? PLAYER.hungerDrainNight : PLAYER.hungerDrain) * dt;
    if (player.hunger <= 0) {
      player.hunger = 0;
      player.health -= PLAYER.starveDamage * dt;
    }
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      return events | EVENT_OVER;
    }

    // --- movement ---
    const len = Math.hypot(move.x, move.y);
    player.moving = len > 0.05;
    if (player.moving) {
      const nx = player.x + (move.x / len) * PLAYER.speed * dt;
      const ny = player.y + (move.y / len) * PLAYER.speed * dt;
      if (insideIsland(nx, player.y, PLAYER.radius + 6)) player.x = nx;
      if (insideIsland(player.x, ny, PLAYER.radius + 6)) player.y = ny;
      player.facing = Math.atan2(move.y, move.x);
    }
    if (player.gatherCd > 0) player.gatherCd -= dt;
    if (player.attackCd > 0) player.attackCd -= dt;
    if (player.swingT > 0) player.swingT -= dt;

    // --- regrowth ---
    for (const node of nodes) {
      if (node.amount <= 0 && node.regrowT > 0) {
        node.regrowT -= dt;
        if (node.regrowT <= 0) node.amount = node.max;
      }
    }

    // --- wolves ---
    const speed = Math.min(WOLF.speed + WOLF.speedPerDay * (state.day - 1), WOLF.maxSpeed);
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      if (wolf.attackCd > 0) wolf.attackCd -= dt;
      const d = dist(wolf.x, wolf.y, player.x, player.y);
      // Wolves circle outside a campfire's glow and outside torchlight.
      let blocked = false;
      for (const s of structures) {
        if (s.kind === 'campfire' && dist(wolf.x, wolf.y, s.x, s.y) < WOLF.fireKeepOut) { blocked = true; break; }
      }
      const torchKeep = player.inv.torch > 0 ? WOLF.torchKeepOut : 0;
      if (d < torchKeep) blocked = true;
      if (d > PLAYER.radius + WOLF.radius + 4 && !blocked) {
        const wobble = Math.sin(state.elapsed * 2 + wolf.phase) * 0.35;
        const ang = Math.atan2(player.y - wolf.y, player.x - wolf.x) + wobble;
        wolf.x += Math.cos(ang) * speed * dt;
        wolf.y += Math.sin(ang) * speed * dt;
      } else if (blocked) {
        // Prowl around the edge of the light, waiting for a gap.
        const ang = Math.atan2(wolf.y - player.y, wolf.x - player.x) + 0.9 * dt;
        const keep = player.inv.torch > 0 && d < torchKeep ? torchKeep + 12 : WOLF.fireKeepOut + 8;
        wolf.x = player.x + Math.cos(ang) * keep;
        wolf.y = player.y + Math.sin(ang) * keep;
      }
      if (d <= PLAYER.radius + WOLF.radius + 6 && wolf.attackCd <= 0) {
        wolf.attackCd = WOLF.attackCooldown;
        player.health -= WOLF.damage;
        events |= EVENT_HIT;
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          return events | EVENT_OVER;
        }
      }
    }

    return events;
  }

  reset();
  return {
    state, reset, step, gather, gatherAt, attack, build, cook, eat, rest,
    isNight, darkness, nearestNode, nearestCampfire, nearestShelter, selectedBuild,
    cycleBuild() { state.buildIndex = (state.buildIndex + 1) % BUILD_ORDER.length; },
    selectBuild(key) {
      const index = BUILD_ORDER.indexOf(key);
      if (index !== -1) state.buildIndex = index;
    },
  };
}
