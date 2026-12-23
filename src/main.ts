import '@fontsource-variable/figtree';
import './style.css';
import { WebGLRenderer } from 'three';
import { compare } from './compare.ts';
import type { Model, Step } from './fold/types.ts';
import { models } from './models/index.ts';
import { tap } from './phone.ts';
import { Picker } from './picker.ts';
import { Player, type Moment } from './player.ts';
import { Sound } from './sound/sound.ts';
import { View, type Hold } from './viewer/view.ts';

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = find<HTMLCanvasElement>('paper');
const words = find('fold');
const caption = find('caption');
const hint = find('hint');
const marks = find('marks');
const back = find<HTMLButtonElement>('back');
const replay = find<HTMLButtonElement>('replay');
const next = find<HTMLButtonElement>('next');
const all = find<HTMLButtonElement>('all');
const mute = find<HTMLButtonElement>('mute');

const still = matchMedia('(prefers-reduced-motion: reduce)');
const sound = new Sound();

/** While a fold waits, the paper lifts a little a few times, to show what moves. Times are in seconds. */
const PEEK = { first: 0.7, every: 2.3, long: 1.3, times: 3, far: 0.17 };

interface Table {
  id: string;
  model: Model;
  view: View;
  player: Player;
}

function start(renderer: WebGLRenderer): void {
  /** The model being folded, if one is chosen. */
  let table: Table | undefined;
  /** The screen each model was left on, to come back to. */
  const left = new Map<string, number>();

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

  function hear(moment: Moment, step: Step): void {
    if (moment === 'press') {
      sound.press(step.type !== 'crease');
      // A fold that snapped under the finger has been felt already.
      if (snapped !== table?.player.step) tap();
      snapped = -1;
    }
    if (moment === 'turn') sound.turn();
    if (moment === 'finish') born = now;
  }

  function open(id: string): void {
    const model = models[id];
    const view = new View(renderer, model);
    const player = new Player(model.steps, view.motions.map((m) => m.closedAt), () => still.matches, hear, left.get(id));
    table = { id, model, view, player };
    screen = snapped = -1;
    shown = wing = 0;
    now = asked = performance.now();
    hold = turning = undefined;
    picker.hide();
    canvas.hidden = words.hidden = all.hidden = false;
    find('model').textContent = model.name;
    marks.replaceChildren(...model.steps.map(() => document.createElement('i')));
    label(table);
    fit();
    next.focus({ preventScroll: true });
  }

  /** Back to all the models. */
  function close(): void {
    if (!table) return;
    const { id, view, player } = table;
    // A finished model starts from the blank sheet next time.
    left.set(id, player.finished ? 0 : player.screen);
    table = undefined;
    view.dispose();
    sound.move(0);
    canvas.hidden = words.hidden = all.hidden = true;
    find('model').textContent = '';
    picker.show(id);
  }

  const picker = new Picker(find('choose'), find('models'), models, (id) => {
    sound.wake();
    open(id);
  });
  void picker.draw(renderer, models);
  if (import.meta.env.VITE_COMPARE) compare(sound, find('choose'));
  all.onclick = close;

  const alive = ({ player }: Table) => (player.finished ? (still.matches ? 0 : (now - born) / 1000) : undefined);

  function frame(at: number): void {
    waiting = false;
    if (!table) return;
    const { view, player } = table;
    const passed = Math.max(0, Math.min(64, at - now));
    now = at;
    const before = player.t, on = player.screen;
    player.tick(now);
    if (player.screen !== screen) label(table);
    if (!player.asking || player.screen !== on) asked = now;

    // The arrows step aside as soon as the paper moves.
    const wanted = player.asking ? 1 : 0;
    shown = still.matches ? wanted : approach(shown, wanted, passed / (wanted ? 260 : 110));

    const life = alive(table);
    const camera = view.draw({ step: player.step, t: player.t + peek(table), guide: shown, alive: life }, still.matches ? undefined : passed);

    sound.move(player.screen === on ? (Math.abs(player.t - before) / Math.max(1, passed)) * 1700 : 0);
    if (life !== undefined) beat(table, life);
    if (player.moving || camera || shown !== wanted || peeking(player) || (life !== undefined && life > 0 && life < view.lively)) request();
  }

  function request(): void {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(frame);
  }

  const peeking = (player: Player) => player.asking && !still.matches && (now - asked) / 1000 < PEEK.first + PEEK.every * PEEK.times;
  function peek({ view, player }: Table): number {
    if (!peeking(player)) return 0;
    const s = (now - asked) / 1000 - PEEK.first;
    const within = s < 0 ? 1 : (s % PEEK.every) / PEEK.long;
    return within < 1 ? view.motions[player.step].closedAt * PEEK.far * Math.sin(Math.PI * within) ** 2 : 0;
  }

  /** One soft sound for each downstroke, or each landing. */
  function beat({ view, model }: Table, life: number): void {
    const { swing, effort } = view.wings(life);
    if (wing <= 0 && swing > 0) {
      if (model.ending === 'hop' || model.ending === 'waddle') sound.land();
      else sound.flap(effort);
    }
    wing = swing;
  }

  function label({ model, player }: Table): void {
    screen = player.screen;
    const step = player.finished ? undefined : model.steps[screen - 1];
    caption.textContent = player.finished ? model.finish : (step?.caption ?? model.intro);
    hint.textContent = screen === 1 ? 'Drag the glowing edge, or press Next.'
      : player.finished && !still.matches ? model.tap : '';
    // From the blank sheet, back leads to all the models.
    back.ariaLabel = screen === 0 ? 'Back to all models' : null;
    // Kept focusable, so that keyboard users aren't thrown to the top of the page.
    replay.ariaDisabled = String(!player.canReplay);
    next.textContent = screen === 0 ? 'Start' : player.finished ? 'Fold again' : 'Next';
    const { length } = model.steps;
    marks.ariaLabel = screen === 0 ? `${length} steps` : player.finished ? `All ${length} steps done` : `Step ${screen} of ${length}`;
    [...marks.children].forEach((mark, i) => {
      mark.className = i < screen - 1 ? 'done' : i === screen - 1 ? 'now' : '';
    });
  }

  const press = (action: (player: Player) => void) => {
    if (!table) return;
    sound.wake();
    now = performance.now();
    hold = undefined;
    action(table.player);
    asked = now;
    label(table);
    request();
  };
  const actions = {
    back: () => (table?.player.screen === 0 ? close() : press((player) => player.back(now))),
    replay: () => press((player) => player.replay(now)),
    next: () => press((player) => (player.finished ? player.restart() : player.next(now))),
  };
  back.onclick = actions.back;
  replay.onclick = actions.replay;
  next.onclick = actions.next;
  addEventListener('keydown', (e) => {
    if (!table) return;
    if (e.key === 'ArrowRight' && !table.player.finished) actions.next();
    if (e.key === 'ArrowLeft' && table.player.screen > 0) actions.back();
  });

  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || !table) return;
    const { view, player } = table;
    sound.wake();
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = at(e);
    now = performance.now();
    if (player.finished) {
      if (view.touches(x, y, player.step, player.t, alive(table))) {
        born = now;
        request();
        return;
      }
    } else if (player.screen > 0) {
      const taken = view.grab(x, y, player.step, player.t + peek(table));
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
    if (!e.isPrimary || !table) return;
    const { view, player } = table;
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
      const ready = player.finished ? view.touches(x, y, player.step, player.t, alive(table)) : player.asking && view.grab(x, y, player.step, player.t);
      canvas.classList.toggle('ready', Boolean(ready));
    }
  });
  function letGo(snap = false): void {
    if (hold) table?.player.release(performance.now(), snap);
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
    table?.view.stage.resetView();
    request();
  });

  document.addEventListener('visibilitychange', () => {
    sound.rest(document.hidden);
    request();
  });
  // A phone can take the drawing away while the app is in the background.
  canvas.addEventListener('webglcontextrestored', request);

  function fit(): void {
    if (!table || !canvas.clientWidth) return;
    const { view, player } = table;
    view.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2));
    // Draw at once, because changing the size empties the canvas.
    view.draw({ step: player.step, t: player.t, guide: shown, alive: alive(table) });
    request();
  }
  new ResizeObserver(fit).observe(canvas);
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

try {
  start(new WebGLRenderer({ canvas, antialias: true, alpha: true }));
} catch (error) {
  console.error(error);
  const sorry = document.createElement('p');
  sorry.textContent = "This browser can't show the paper in 3D. Try a recent version of Safari, Chrome or Firefox.";
  find('choose').replaceChildren(sorry);
}
