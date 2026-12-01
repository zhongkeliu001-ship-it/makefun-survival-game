// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The island, its palms and rocks, the castaway, the wolves, the campfire glow
// and the night are all flat canvas shapes — no image files, no network.
import { BUILD, BUILD_ORDER, DAY_END, DAY_LENGTH, FIELD, FONT, ISLAND, MEADOW, PALETTE, RESCUE_DAY } from './config.js';
import { KIND_BUSH, KIND_FISH, KIND_PALM, KIND_ROCK } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_RESCUED = 'rescued';

const PANEL = { width: 640, top: 140, line: 32, bottom: 74 };

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawWater(state) {
    const t = state.timeOfDay;
    context.fillStyle = PALETTE.waterDeep;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun / moon arc across the sky above the water.
    const arcT = t < DAY_END ? t / DAY_END : (t - DAY_END) / (1 - DAY_END);
    const sx = 120 + arcT * (FIELD.width - 240);
    const sy = 150 - Math.sin(arcT * Math.PI) * 110;
    if (t < DAY_END) {
      circle(sx, sy, 34, '#ffd23e');
      circle(sx, sy, 44, 'rgba(255, 210, 62, 0.25)');
    } else {
      circle(sx, sy, 26, '#e8e4d0');
      circle(sx - 10, sy - 6, 22, PALETTE.waterDeep);
    }
    // Gentle wave rings.
    context.strokeStyle = 'rgba(255,255,255,0.10)';
    context.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const wx = 140 + i * 230;
      const wy = 60 + ((i * 97) % 600);
      context.beginPath();
      context.arc(wx, wy, 18 + 6 * Math.sin(state.elapsed * 1.2 + i * 2), 0.15 * Math.PI, 0.85 * Math.PI);
      context.stroke();
    }
    // Stars at night.
    const dark = world.darkness();
    if (dark > 0.15) {
      context.fillStyle = `rgba(255,255,255,${0.75 * dark})`;
      for (let i = 0; i < 40; i += 1) {
        const px = (i * 331) % FIELD.width;
        const py = (i * 173) % 260;
        const r = 1 + (i % 3) * 0.6;
        context.beginPath();
        context.arc(px, py, r, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawIsland(state) {
    // Shallow water ring, wet sand, dry sand, grass.
    ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx + 34, ISLAND.ry + 30, PALETTE.waterShallow);
    ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx + 6, ISLAND.ry + 6, PALETTE.sandWet);
    ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx, ISLAND.ry, PALETTE.sand);
    ellipse(MEADOW.cx, MEADOW.cy, MEADOW.rx, MEADOW.ry, PALETTE.grass);
    // Jungle tufts in the meadow.
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 26; i += 1) {
      const px = 300 + ((i * 167) % 680);
      const py = 220 + ((i * 113) % 330);
      context.beginPath();
      context.ellipse(px, py, 14, 7, 0.4, 0, Math.PI * 2);
      context.fill();
    }
    // Shells and pebbles on the sand.
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const px = ISLAND.cx + Math.cos(a) * (ISLAND.rx - 14);
      const py = ISLAND.cy + Math.sin(a) * (ISLAND.ry - 12);
      circle(px, py, 3, i % 2 ? '#fff3d6' : '#b9c2c9');
    }
  }

  function drawNode(state, node) {
    const x = node.x;
    const y = node.y;
    if (node.kind === KIND_PALM) {
      const sway = Math.sin(state.elapsed * 0.8 + node.sway) * 3;
      context.strokeStyle = PALETTE.palmTrunk;
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + 6, y - 26, x + 10 + sway, y - 52);
      context.stroke();
      const topX = x + 10 + sway;
      const topY = y - 52;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        context.fillStyle = i % 2 ? PALETTE.palmLeaf : PALETTE.palmLeafDark;
        context.beginPath();
        context.ellipse(topX + Math.cos(a) * 20, topY + Math.sin(a) * 9, 22, 7, a, 0, Math.PI * 2);
        context.fill();
      }
      if (node.amount > 0) {
        circle(topX - 8, topY + 8, 6, PALETTE.coconut);
        circle(topX + 8, topY + 10, 6, PALETTE.coconut);
      } else {
        // A stump, waiting to regrow.
        context.fillStyle = PALETTE.palmTrunk;
        context.fillRect(x - 7, y - 10, 14, 10);
      }
    } else if (node.kind === KIND_ROCK) {
      context.fillStyle = node.amount > 0 ? PALETTE.rock : PALETTE.rockDark;
      context.beginPath();
      context.moveTo(x - 20, y + 8);
      context.lineTo(x - 12, y - 16);
      context.lineTo(x + 6, y - 20);
      context.lineTo(x + 20, y + 8);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.25)';
      context.beginPath();
      context.moveTo(x - 12, y - 16);
      context.lineTo(x + 6, y - 20);
      context.lineTo(x + 2, y - 6);
      context.closePath();
      context.fill();
    } else if (node.kind === KIND_BUSH) {
      circle(x - 12, y - 4, 13, PALETTE.jungle);
      circle(x + 12, y - 4, 13, PALETTE.jungle);
      circle(x, y - 12, 15, PALETTE.jungle);
      if (node.amount > 0) {
        circle(x - 10, y - 8, 4, PALETTE.berry);
        circle(x + 8, y - 14, 4, PALETTE.berry);
        circle(x + 2, y - 2, 4, PALETTE.berry);
      }
    } else if (node.kind === KIND_FISH) {
      const bob = Math.sin(state.elapsed * 1.5 + node.bob) * 3;
      ellipse(x, y + bob, 30, 12, 'rgba(255,255,255,0.18)');
      if (node.amount > 0) {
        for (let i = 0; i < node.amount; i += 1) {
          const fx = x - 14 + i * 14;
          const fy = y + bob + (i % 2 ? -4 : 4);
          context.fillStyle = PALETTE.fish;
          context.beginPath();
          context.ellipse(fx, fy, 8, 4, 0, 0, Math.PI * 2);
          context.fill();
          context.beginPath();
          context.moveTo(fx - 8, fy);
          context.lineTo(fx - 14, fy - 5);
          context.lineTo(fx - 14, fy + 5);
          context.closePath();
          context.fill();
        }
      }
    }
  }

  function drawStructure(state, s) {
    if (s.kind === 'campfire') {
      // Stone ring.
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        circle(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 5, PALETTE.rockDark);
      }
      // Logs.
      context.strokeStyle = PALETTE.palmTrunk;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(s.x - 12, s.y + 4); context.lineTo(s.x + 12, s.y - 2);
      context.moveTo(s.x - 12, s.y - 2); context.lineTo(s.x + 12, s.y + 4);
      context.stroke();
      // Flame, flickering with time.
      const flick = 1 + Math.sin(state.elapsed * 9 + s.x) * 0.15 + Math.sin(state.elapsed * 17) * 0.08;
      const fh = 26 * flick;
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.moveTo(s.x - 10, s.y);
      context.quadraticCurveTo(s.x - 12, s.y - fh, s.x, s.y - fh - 8);
      context.quadraticCurveTo(s.x + 12, s.y - fh, s.x + 10, s.y);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.moveTo(s.x - 5, s.y);
      context.quadraticCurveTo(s.x - 6, s.y - fh * 0.55, s.x, s.y - fh * 0.7);
      context.quadraticCurveTo(s.x + 6, s.y - fh * 0.55, s.x + 5, s.y);
      context.closePath();
      context.fill();
      // Warm glow on the ground.
      const glow = context.createRadialGradient(s.x, s.y - 6, 4, s.x, s.y - 6, 90);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.28)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      context.fillStyle = glow;
      context.fillRect(s.x - 90, s.y - 96, 180, 180);
    } else if (s.kind === 'shelter') {
      // A-frame of leaning logs with a leaf roof.
      context.fillStyle = PALETTE.shelterWood;
      context.beginPath();
      context.moveTo(s.x - 34, s.y + 14);
      context.lineTo(s.x, s.y - 34);
      context.lineTo(s.x + 34, s.y + 14);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.shelterLeaf;
      context.beginPath();
      context.moveTo(s.x - 30, s.y + 8);
      context.lineTo(s.x, s.y - 30);
      context.lineTo(s.x + 30, s.y + 8);
      context.closePath();
      context.fill();
      context.fillStyle = '#241a10';
      context.beginPath();
      context.moveTo(s.x - 14, s.y + 14);
      context.lineTo(s.x, s.y - 8);
      context.lineTo(s.x + 14, s.y + 14);
      context.closePath();
      context.fill();
    }
  }

  function drawWolf(state, wolf) {
    const x = wolf.x;
    const y = wolf.y;
    const ang = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
    const flip = Math.cos(ang) < 0 ? -1 : 1;
    context.save();
    context.translate(x, y);
    context.scale(flip, 1);
    // Tail, body, head, snout, ears.
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(-16, -2); context.lineTo(-30, -8); context.lineTo(-28, 4); context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    context.fill();
    circle(16, -6, 10, PALETTE.wolf);
    context.beginPath();
    context.moveTo(18, -2); context.lineTo(30, 0); context.lineTo(18, 4); context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.moveTo(10, -14); context.lineTo(13, -24); context.lineTo(17, -14); context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(18, -14); context.lineTo(22, -24); context.lineTo(25, -13); context.closePath();
    context.fill();
    circle(22, -8, 2.2, PALETTE.wolfEye);
    // Legs, trotting.
    const trot = Math.sin(state.elapsed * 10 + wolf.phase) * 4;
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-10, 8); context.lineTo(-12 + trot, 16);
    context.moveTo(10, 8); context.lineTo(12 - trot, 16);
    context.stroke();
    // Health pips.
    for (let i = 0; i < wolf.hp; i += 1) {
      context.fillStyle = PALETTE.wolfEye;
      context.fillRect(8 + i * 8, -30, 6, 4);
    }
    context.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    const x = p.x;
    const y = p.y;
    const bob = p.moving ? Math.sin(state.elapsed * 12) * 2 : 0;
    // Shadow.
    ellipse(x, y + 16, 16, 6, 'rgba(0,0,0,0.25)');
    // Legs.
    context.strokeStyle = '#5a4632';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x - 5, y + 4); context.lineTo(x - 6, y + 14 + bob);
    context.moveTo(x + 5, y + 4); context.lineTo(x + 6, y + 14 - bob);
    context.stroke();
    // Body (red shirt), arms, head, straw hat.
    context.fillStyle = PALETTE.playerShirt;
    context.beginPath();
    context.ellipse(x, y - 2, 13, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.playerSkin;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x - 11, y - 6); context.lineTo(x - 17, y + 2);
    context.moveTo(x + 11, y - 6); context.lineTo(x + 17, y + 2);
    context.stroke();
    circle(x, y - 20, 11, PALETTE.playerSkin);
    // Straw hat.
    context.fillStyle = PALETTE.playerHat;
    context.beginPath();
    context.ellipse(x, y - 26, 16, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(x, y - 28, 9, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Axe swing arc.
    if (p.swingT > 0) {
      const prog = 1 - p.swingT / 0.25;
      const a0 = p.facing - 1.2 + prog * 2.4;
      context.strokeStyle = 'rgba(255,255,255,0.85)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y, 52, a0 - 0.3, a0 + 0.3);
      context.stroke();
      const hx = x + Math.cos(a0) * 52;
      const hy = y + Math.sin(a0) * 52;
      context.strokeStyle = '#8a5a2b';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + Math.cos(a0) * 34, y + Math.sin(a0) * 34);
      context.lineTo(hx, hy);
      context.stroke();
      context.fillStyle = '#c8ccd2';
      context.beginPath();
      context.arc(hx, hy, 7, 0, Math.PI * 2);
      context.fill();
    }
    // Torch glow around the player.
    if (p.inv.torch > 0) {
      const glow = context.createRadialGradient(x, y, 6, x, y, 95);
      glow.addColorStop(0, 'rgba(255, 190, 90, 0.22)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      context.fillStyle = glow;
      context.fillRect(x - 95, y - 95, 190, 190);
      circle(x + 18, y - 4, 4, PALETTE.fireCore);
    }
  }

  function bar(x, y, w, h, frac, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#222a33';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, w * clamp(frac, 0, 1), h);
    // Label sits to the left of the bar so it never collides with the next bar.
    text(label, x - 10, y + h / 2, 15, PALETTE.text, 'right', 'middle');
  }

  function drawHud(state, screen) {
    const p = state.player;
    // Top-left: day + clock.
    const night = world.isNight();
    const clockFrac = state.timeOfDay;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(16, 14, 250, 64);
    text(`Day ${state.day} of ${RESCUE_DAY - 1} — ${night ? 'Night' : 'Day'}`, 28, 40, 20, PALETTE.text, 'left', 'alphabetic');
    // Clock bar: daylight gold, night dark blue, marker for now.
    context.fillStyle = '#3a4a5c';
    context.fillRect(28, 52, 226, 8);
    context.fillStyle = night ? '#2b3a6e' : '#f2c94c';
    context.fillRect(28, 52, 226 * clockFrac, 8);
    context.fillStyle = '#fff';
    context.fillRect(28 + 226 * clockFrac - 1, 48, 3, 16);
    // Top-centre: score.
    text(`Score ${state.score}`, FIELD.width / 2, 40, 22, PALETTE.text, 'center', 'alphabetic');
    // Top-right: health + hunger, labels to the left of each bar.
    bar(FIELD.width - 268, 20, 180, 14, p.health / 100, PALETTE.health, `Health ${Math.ceil(p.health)}`);
    bar(FIELD.width - 268, 52, 180, 14, p.hunger / 100, PALETTE.hunger, `Hunger ${Math.ceil(p.hunger)}`);
    // Bottom-left: inventory, one chip per item: name above its count.
    const inv = p.inv;
    const slots = [
      ['Wood', inv.wood, '#a0713f'], ['Stone', inv.stone, '#8d9299'],
      ['Berry', inv.berry, '#c0392b'], ['Coconut', inv.coconut, '#7a4a21'],
      ['Fish', inv.fish, '#7fc4d8'], ['Cooked', inv.cooked, '#e8833a'],
      ['Meat', inv.meat, '#b06a5a'], ['Torch', inv.torch, '#ffd23e'],
    ];
    let ix = 16;
    for (const [name, count, color] of slots) {
      context.fillStyle = 'rgba(0,0,0,0.45)';
      context.fillRect(ix, FIELD.height - 54, 76, 40);
      context.fillStyle = color;
      context.fillRect(ix + 6, FIELD.height - 47, 10, 10);
      text(name, ix + 22, FIELD.height - 38, 12, PALETTE.muted, 'left', 'alphabetic');
      text(String(count), ix + 38, FIELD.height - 20, 16, PALETTE.text, 'center', 'alphabetic');
      ix += 82;
    }
    // Bottom-right: build selection + context hint.
    const recipe = world.selectedBuild();
    const canBuild = inv.wood >= recipe.wood && inv.stone >= recipe.stone;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(FIELD.width - 396, FIELD.height - 52, 380, 38);
    text(`Q: ${recipe.name} (${recipe.wood} wood${recipe.stone ? ` + ${recipe.stone} stone` : ''})  B: Build`, FIELD.width - 386, FIELD.height - 32, 14, canBuild ? PALETTE.text : PALETTE.muted, 'left', 'alphabetic');
    // Context hint above the inventory.
    const hint = contextHint(state);
    if (hint) {
      text(hint, FIELD.width / 2, FIELD.height - 66, 16, '#ffe9a8', 'center', 'alphabetic');
    }
    // Transient message.
    if (state.messageT > 0 && state.message) {
      text(state.message, FIELD.width / 2, 96, 18, '#ffe9a8', 'center', 'alphabetic');
    }
    // Night warning.
    if (night && state.wolves.length > 0) {
      text(`Wolves! ${state.wolves.length} on the hunt — stay by the fire!`, FIELD.width / 2, 122, 18, '#ff8a7a', 'center', 'alphabetic');
    }
  }

  function contextHint(state) {
    const p = state.player;
    const node = world.nearestNode(84);
    if (node) {
      if (node.kind === KIND_PALM) return 'E: Chop palm (wood + maybe a coconut)';
      if (node.kind === KIND_ROCK) return 'E: Break rock (stone)';
      if (node.kind === KIND_BUSH) return 'E: Pick berries';
      if (node.kind === KIND_FISH) return 'E: Catch fish';
    }
    if (world.nearestCampfire(130) && p.inv.fish > 0) return 'C: Cook fish at the campfire';
    if (world.nearestShelter(90) && world.isNight()) return 'R: Sleep in the shelter until dawn';
    if (p.inv.berry > 0) return '1: Eat berry   2: Eat coconut   3: Eat fish   4: Eat cooked fish   5: Eat meat';
    return '';
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 16, 24, 0.82)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', 'alphabetic');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center', 'alphabetic');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.fireCore, 'center', 'alphabetic');
  }

  const TITLE_LINES = [
    'Washed ashore with nothing but an axe.',
    'Gather wood, stone and food. Build a campfire and a shelter.',
    'Wolves hunt at night — fire keeps them back.',
    'Survive 5 nights. A rescue boat comes at dawn on day 6.',
    'Move: WASD / arrows or click.  E: gather   Space: swing axe',
    'Q: choose build   B: build   C: cook fish   R: sleep   1–5: eat',
    '',
  ];

  /** Paint one frame: the island, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWater(state);
    drawIsland(state);
    // Draw in depth order: nodes and structures sorted by y, then wolves, then player.
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, fn: () => drawNode(state, node) });
    for (const s of state.structures) drawables.push({ y: s.y, fn: () => drawStructure(state, s) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    for (const wolf of state.wolves) drawWolf(state, wolf);
    drawPlayer(state);
    // Night darkness over everything except the light pools.
    const dark = world.darkness();
    if (dark > 0) {
      context.fillStyle = `rgba(6, 10, 24, ${0.62 * dark})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      // Punch light back around campfires and the torch.
      for (const s of state.structures) {
        if (s.kind !== 'campfire') continue;
        const glow = context.createRadialGradient(s.x, s.y - 8, 10, s.x, s.y - 8, 150);
        glow.addColorStop(0, `rgba(255, 170, 60, ${0.34 * dark})`);
        glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
        context.fillStyle = glow;
        context.fillRect(s.x - 150, s.y - 158, 300, 300);
      }
      if (state.player.inv.torch > 0) {
        const p = state.player;
        const glow = context.createRadialGradient(p.x, p.y, 8, p.x, p.y, 110);
        glow.addColorStop(0, `rgba(255, 190, 90, ${0.3 * dark})`);
        glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
        context.fillStyle = glow;
        context.fillRect(p.x - 110, p.y - 110, 220, 220);
      }
    }
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = best > 0 ? `Best score: ${best}` : 'Gather by day. Survive the night.';
      drawPanel('Castaway Isle', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The island wins', [
        `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} — score ${state.score}.`,
        `Gathered ${state.gathered} things, built ${state.built}, drove off ${state.wolvesKilled} wolves.`,
        `Best score: ${best}`,
      ], 'Press Space or click to try again');
    } else if (screen === SCREEN_RESCUED) {
      drawPanel('Rescued!', [
        `At dawn on day ${RESCUE_DAY} a boat spots your campfire smoke.`,
        `You survived ${state.day - 1} nights — score ${state.score}.`,
        `Gathered ${state.gathered} things, built ${state.built}, drove off ${state.wolvesKilled} wolves.`,
        `Best score: ${best}`,
      ], 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
