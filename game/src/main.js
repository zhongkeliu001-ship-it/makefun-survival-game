// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, game over and rescued.
//
// ?seed=N fixes the island layout. ?shot=start|play|night|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  createWorld,
  EVENT_BUILD, EVENT_COOK, EVENT_DAWN, EVENT_DENIED, EVENT_EAT, EVENT_GATHER,
  EVENT_HIT, EVENT_HOWL, EVENT_OVER, EVENT_RESCUED, EVENT_REST, EVENT_WOLF_DIE,
} from './world.js';
import {
  ACTION_ATTACK, ACTION_BUILD, ACTION_CONFIRM, ACTION_COOK, ACTION_CYCLE,
  ACTION_EAT_BERRY, ACTION_EAT_COOKED, ACTION_EAT_COCONUT, ACTION_EAT_FISH,
  ACTION_EAT_MEAT, ACTION_GATHER, ACTION_PAUSE, ACTION_REST, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_RESCUED, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// Debug/test handle: lets a play-test read live state without touching the rules.
window.__castaway = world;
const renderer = createRenderer(canvas, world);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let moveTarget = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    moveTarget = null;
    screen = SCREEN_PLAY;
    announce('Playing. Survive 5 nights — the rescue boat comes at dawn on day 6.');
  }

  function endGame(rescued) {
    screen = rescued ? SCREEN_RESCUED : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(rescued
      ? `Rescued! Score ${world.state.score}. Best ${best}.`
      : `The island wins. Score ${world.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_COOK) audio.cook();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_REST) audio.dawn();
    if (events & EVENT_HOWL) { audio.howl(); announce('Night falls. Wolves are on the hunt.'); }
    if (events & EVENT_DAWN) { audio.dawn(); announce(`Dawn of day ${world.state.day}.`); }
    if (events & EVENT_WOLF_DIE) { audio.wolfDie(); announce('Wolf driven off. +2 meat.'); }
    if (events & EVENT_DENIED) audio.denied();
    if (events & EVENT_HIT) {
      audio.hurt();
      announce(`A wolf bites! Health ${Math.ceil(world.state.player.health)}.`);
    }
    if (events & EVENT_RESCUED) { audio.rescued(); endGame(true); }
    else if (events & EVENT_OVER) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_RESCUED) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Click: gather a resource under the click, or walk there.
    const click = input.takeClick();
    if (click) {
      const events = world.gatherAt(click.x, click.y);
      if (events & EVENT_GATHER) handleEvents(events);
      else moveTarget = click;
    }
    if (actions & ACTION_GATHER) handleEvents(world.gather());
    if (actions & ACTION_ATTACK) { audio.swing(); handleEvents(world.attack()); }
    if (actions & ACTION_BUILD) handleEvents(world.build());
    if (actions & ACTION_CYCLE) world.cycleBuild();
    if (actions & ACTION_COOK) handleEvents(world.cook());
    if (actions & ACTION_REST) handleEvents(world.rest());
    if (actions & ACTION_EAT_BERRY) handleEvents(world.eat('berry'));
    if (actions & ACTION_EAT_COCONUT) handleEvents(world.eat('coconut'));
    if (actions & ACTION_EAT_FISH) handleEvents(world.eat('fish'));
    if (actions & ACTION_EAT_COOKED) handleEvents(world.eat('cooked'));
    if (actions & ACTION_EAT_MEAT) handleEvents(world.eat('meat'));
  }

  function moveVector() {
    const keys = input.keys();
    if (keys.x !== 0 || keys.y !== 0) {
      moveTarget = null;
      return keys;
    }
    if (moveTarget) {
      const p = world.state.player;
      const dx = moveTarget.x - p.x;
      const dy = moveTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 12) {
        moveTarget = null;
        return { x: 0, y: 0 };
      }
      return { x: dx / d, y: dy / d };
    }
    return { x: 0, y: 0 };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 });
      return;
    }
    handleEvents(world.step(STEP, moveVector()));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Castaway Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
