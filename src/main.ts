import '@fontsource-variable/figtree';
import './style.css';
import { WebGLRenderer } from 'three';
import type { Model } from './fold/types.ts';
import butterfly from './models/butterfly.json' with { type: 'json' };
import { tap } from './phone.ts';
import { Player } from './player.ts';
import { Sound } from './sound/sound.ts';
import { View, type Hold } from './viewer/view.ts';

const model = butterfly as unknown as Model;
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = find<HTMLCanvasElement>('paper');
const caption = find('caption');
const hint = find('hint');
const marks = find('marks');
const back = find<HTMLButtonElement>('back');
const replay = find<HTMLButtonElement>('replay');
const next = find<HTMLButtonElement>('next');
const mute = find<HTMLButtonElement>('mute');

const still = matchMedia('(prefers-reduced-motion: reduce)');
const sound = new Sound();

/** While a fold waits, the paper lifts a little a few times, to show what moves. Times are in seconds. */
const PEEK = { first: 0.7, every: 2.3, long: 1.3, times: 3, far: 0.17 };

function start(view: View): void {
  const player = new Player(model.steps, view.motions.map((m) => m.closedAt), () => still.matches, (moment, step) => {
    if (moment === 'press') {
      sound.press(step.type !== 'crease');
      // A fold that snapped under the finger has been felt already.
      if (snapped !== player.step) tap();
      snapped = -1;
    }
    if (moment === 'turn') sound.turn();
    if (moment === 'finish') born = now;
  });

  let now = performance.now();
  let waiting = false;
  let asked = now;
  let born = 0;
  let shown = 0;
  let wing = 0;
  let screen = -1;
  let hold: Hold | undefined;
  let turning: { x: number; y: number } | undefined;
  /** The step that last snapped shut under the finger. */
  let snapped = -1;

  const alive = () => (player.finished ? (still.matches ? 0 : (now - born) / 1000) : undefined);

  function frame(at: number): void {
    waiting = false;
    const passed = Math.max(0, Math.min(64, at - now));
    now = at;
    const before = player.t, on = player.screen;
    player.tick(now);
    if (player.screen !== screen) label();
    if (!player.asking || player.screen !== on) asked = now;

    // The arrows step aside as soon as the paper moves.
    const wanted = player.asking ? 1 : 0;
    shown = still.matches ? wanted : approach(shown, wanted, passed / (wanted ? 260 : 110));

    const life = alive();
    const camera = view.draw({ step: player.step, t: player.t + peek(), guide: shown, alive: life }, still.matches ? undefined : passed);

    sound.move(player.screen === on ? (Math.abs(player.t - before) / Math.max(1, passed)) * 1700 : 0);
    if (life !== undefined) beat(life);
    if (player.moving || camera || shown !== wanted || peeking() || (life !== undefined && life > 0 && life < view.lively)) request();
  }

  function request(): void {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(frame);
  }

  const peeking = () => player.asking && !still.matches && (now - asked) / 1000 < PEEK.first + PEEK.every * PEEK.times;
  function peek(): number {
    if (!peeking()) return 0;
    const s = (now - asked) / 1000 - PEEK.first;
    const within = s < 0 ? 1 : (s % PEEK.every) / PEEK.long;
    return within < 1 ? view.motions[player.step].closedAt * PEEK.far * Math.sin(Math.PI * within) ** 2 : 0;
  }

  /** One soft sound for each downstroke, or each landing. */
  function beat(life: number): void {
    const { swing, effort } = view.wings(life);
    if (wing <= 0 && swing > 0) {
      if (model.ending === 'hop') sound.press(false);
      else sound.flap(effort);
    }
    wing = swing;
  }

  function label(): void {
    screen = player.screen;
    const step = player.finished ? undefined : model.steps[screen - 1];
    caption.textContent = player.finished ? model.finish : (step?.caption ?? model.intro);
    hint.textContent = screen === 1 ? 'Drag the glowing edge, or press Next.'
      : player.finished && !still.matches ? model.tap : '';
    // Kept focusable, so that keyboard users aren't thrown to the top of the page.
    back.ariaDisabled = String(screen === 0);
    replay.ariaDisabled = String(!player.canReplay);
    next.textContent = screen === 0 ? 'Start' : player.finished ? 'Fold again' : 'Next';
    const { length } = model.steps;
    marks.ariaLabel = screen === 0 ? `${length} steps` : player.finished ? `All ${length} steps done` : `Step ${screen} of ${length}`;
    [...marks.children].forEach((mark, i) => {
      mark.className = i < screen - 1 ? 'done' : i === screen - 1 ? 'now' : '';
    });
  }

  const press = (action: () => void) => {
    sound.wake();
    now = performance.now();
    hold = undefined;
    action();
    asked = now;
    label();
    request();
  };
  const actions = {
    back: () => press(() => player.back(now)),
    replay: () => press(() => player.replay(now)),
    next: () => press(() => (player.finished ? player.restart() : player.next(now))),
  };
  back.onclick = actions.back;
  replay.onclick = actions.replay;
  next.onclick = actions.next;
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && !player.finished) actions.next();
    if (e.key === 'ArrowLeft') actions.back();
  });

  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    sound.wake();
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = at(e);
    now = performance.now();
    if (player.finished) {
      if (view.touches(x, y, player.step, player.t, alive())) {
        born = now;
        request();
        return;
      }
    } else if (player.screen > 0) {
      const taken = view.grab(x, y, player.step, player.t + peek());
      if (taken && player.grab()) {
        hold = taken;
        canvas.classList.add('holding');
        request();
        return;
      }
    }
    turning = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    const { x, y } = at(e);
    if (hold) {
      // A button may have moved things on while the finger was down.
      if (!player.held) {
        hold = undefined;
        return;
      }
      const { t, snap } = view.pull(hold, x, y, player.step);
      player.pull(t);
      if (snap) {
        snapped = player.step;
        tap();
        letGo(true);
      }
      request();
    } else if (turning) {
      view.stage.orbit((turning.x - e.clientX) * 0.007, (e.clientY - turning.y) * 0.007);
      turning = { x: e.clientX, y: e.clientY };
      request();
    } else if (e.pointerType === 'mouse') {
      const ready = player.finished ? view.touches(x, y, player.step, player.t, alive()) : player.asking && view.grab(x, y, player.step, player.t);
      canvas.classList.toggle('ready', Boolean(ready));
    }
  });
  function letGo(snap = false): void {
    if (hold) player.release(performance.now(), snap);
    hold = undefined;
    turning = undefined;
    canvas.classList.remove('holding', 'ready');
    asked = performance.now();
    request();
  }
  canvas.addEventListener('pointerup', (e) => {
    if (!e.isPrimary) return;
    sound.wake();
    letGo();
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (e.isPrimary) letGo();
  });
  canvas.addEventListener('dblclick', () => {
    view.stage.resetView();
    request();
  });

  document.addEventListener('visibilitychange', () => {
    sound.rest(document.hidden);
    request();
  });
  // A phone can take the drawing away while the app is in the background.
  canvas.addEventListener('webglcontextrestored', request);

  new ResizeObserver(() => {
    view.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2));
    // Draw at once, because changing the size empties the canvas.
    view.draw({ step: player.step, t: player.t, guide: shown, alive: alive() });
    request();
  }).observe(canvas);
  label();
}

/** Move a value towards a goal by at most `by`. */
function approach(value: number, goal: number, by: number): number {
  return goal > value ? Math.min(goal, value + by) : Math.max(goal, value - by);
}

function labelMute(): void {
  mute.ariaPressed = String(sound.muted);
  mute.title = sound.muted ? 'Sound is off' : 'Sound is on';
}
mute.onclick = () => {
  sound.setMuted(!sound.muted);
  labelMute();
};
labelMute();

find('model').textContent = model.name;
marks.append(...model.steps.map(() => document.createElement('i')));
try {
  start(new View(new WebGLRenderer({ canvas, antialias: true, alpha: true }), model));
} catch (error) {
  console.error(error);
  caption.textContent = "This browser can't show the paper in 3D. Try a recent version of Safari, Chrome or Firefox.";
}
