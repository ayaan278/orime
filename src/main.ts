import '@fontsource-variable/figtree';
import './style.css';
import { WebGLRenderer } from 'three';
import type { Model } from './fold/types.ts';
import { models } from './models/index.ts';
import { tap } from './phone.ts';
import { Picker } from './picker.ts';
import { Player, type Moment } from './player.ts';
import { Saved } from './saved.ts';
import { View, type Hold } from './viewer/view.ts';
import { WorldScreen } from './world/screen.ts';
import { Story } from './world/story.ts';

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
const nav = back.parentElement!;
const logo = find<HTMLAnchorElement>('home');

const NAME = document.title;
const HOME = 'welcome', WORLD = 'world', MODELS = 'list';

const still = matchMedia('(prefers-reduced-motion: reduce)');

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
  const saved = new Saved();
  /** What shows: the home page, the world, the list of all the models, or the name of the one being folded. */
  let place = '';

  let now = performance.now();
  let waiting = false;
  let asked = now;
  let born = 0;
  let shown = 0;
  let screen = -1;
  let hold: Hold | undefined;
  let turning: { x: number; y: number } | undefined;
  /** The step that last snapped shut under the finger. */
  let snapped = -1;

  function felt(moment: Moment): void {
    if (moment === 'press') {
      // A fold that snapped under the finger has been felt already.
      if (snapped !== table?.player.step) tap();
      snapped = -1;
    }
    if (moment === 'finish') {
      born = now;
      if (table && saved.fold(table.id)) world.welcome(table.id);
    }
  }

  /** Go to a place, and tell the browser, so that its own Back button works too. */
  function go(to: string): void {
    if (to === place) return;
    show(to);
    if (location.hash.slice(1) !== to) location.hash = to;
  }

  function show(to: string): void {
    const before = place;
    story.hide();
    if (table) shut(table);
    if (world.open) world.hide();
    picker.hide();
    place = to;
    now = performance.now();
    document.body.className = to === WORLD ? 'world' : to === HOME ? 'world home' : '';
    canvas.hidden = to === MODELS;
    words.hidden = !(to in models);
    all.hidden = to === MODELS;
    find('model').textContent = models[to]?.name ?? '';
    document.title = models[to] ? `${models[to].name} - ${NAME}` : NAME;
    // The logo leads one step up: from folding to the world, and from the world to the home page.
    logo.href = `#${to === WORLD || to === HOME ? HOME : WORLD}`;
    logo.title = to === WORLD || to === HOME ? 'Home page' : 'Your paper world';
    if (to === WORLD || to === HOME) {
      world.show(to === HOME ? models.butterfly : undefined);
      if (to === HOME) story.show();
      fit();
    } else if (to === MODELS) {
      picker.show((id) => saved.has(id), before);
      drawn ??= picker.draw(renderer, models);
    } else open(to);
  }

  function open(id: string): void {
    const model = models[id];
    const view = new View(renderer, model);
    const player = new Player(model.steps, view.motions.map((m) => m.closedAt), () => still.matches, felt, Math.min(model.steps.length, saved.left(id)));
    table = { id, model, view, player };
    screen = snapped = -1;
    shown = 0;
    now = asked = performance.now();
    hold = turning = undefined;
    marks.replaceChildren(...model.steps.map(() => document.createElement('i')));
    label(table);
    fit();
    next.focus({ preventScroll: true });
  }

  function shut({ view }: Table): void {
    table = undefined;
    canvas.classList.remove('holding', 'ready');
    view.dispose();
  }

  const picker = new Picker(find('choose'), find('models'), models, go);
  let drawn: Promise<void> | undefined;
  const world = new WorldScreen(
    renderer,
    { root: find('world'), list: find('homes'), title: find('title'), more: find('more'), go: find('go'), say: find('say') },
    models, saved, () => still.matches, go, request,
  );
  const story = new Story(find('story'), () => still.matches, request);
  find('start').onclick = () => {
    story.glide(performance.now(), () => find('go').focus({ preventScroll: true }));
    request();
  };
  all.onclick = () => go(MODELS);
  logo.onclick = (e) => {
    e.preventDefault();
    const to = logo.hash.slice(1);
    if (to === HOME) story.rewind();
    if (to === place) scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
    else go(to);
  };
  /** Where the address says to be. Without one, new visitors see the home page, and others go straight to their world. */
  const asks = () => {
    const to = location.hash.slice(1);
    return to in models || [HOME, WORLD, MODELS].includes(to) ? to : saved.any ? WORLD : HOME;
  };
  addEventListener('hashchange', () => {
    if (asks() !== place) show(asks());
  });

  const alive = ({ player }: Table) => (player.finished ? (still.matches ? 0 : (now - born) / 1000) : undefined);

  function frame(at: number): void {
    waiting = false;
    if (world.open) {
      look(at, Math.min(100, at - now));
      now = at;
      if (!still.matches) request();
      return;
    }
    if (!table) return;
    const { view, player } = table;
    const passed = Math.max(0, Math.min(64, at - now));
    now = at;
    const on = player.screen;
    player.tick(now);
    if (player.screen !== screen) label(table);
    if (!player.asking || player.screen !== on) asked = now;

    // The arrows step aside as soon as the paper moves.
    const wanted = player.asking ? 1 : 0;
    shown = still.matches ? wanted : approach(shown, wanted, passed / (wanted ? 260 : 110));

    const life = alive(table);
    const camera = view.draw({ step: player.step, t: player.t + peek(table), guide: shown, alive: life }, still.matches ? undefined : passed);

    if (player.moving || camera || shown !== wanted || peeking(player) || (life !== undefined && life > 0 && life < view.lively)) request();
  }

  function look(at: number, passed: number): void {
    if (place === HOME) story.tick(at, passed);
    world.draw(at, passed, place === HOME ? story.p : 1);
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

  function label({ id, model, player }: Table): void {
    screen = player.screen;
    // A finished model starts from the blank sheet next time.
    saved.leave(id, player.finished ? 0 : screen);
    const step = player.finished ? undefined : model.steps[screen - 1];
    caption.textContent = player.finished ? model.finish : (step?.caption ?? model.intro);
    hint.textContent = screen === 1 ? 'Drag the glowing edge, or press Next.'
      : player.finished && !still.matches ? model.tap : '';
    // From the blank sheet, back leads to the world.
    back.ariaLabel = screen === 0 ? 'Back to your paper world' : null;
    // Kept focusable, so that keyboard users aren't thrown to the top of the page.
    replay.ariaDisabled = String(!player.canReplay);
    replay.textContent = player.finished ? 'Fold again' : 'Replay';
    next.textContent = screen === 0 ? 'Start' : player.finished ? 'Take it home' : 'Next';
    nav.className = player.finished ? 'done' : '';
    const { length } = model.steps;
    marks.ariaLabel = screen === 0 ? `${length} steps` : player.finished ? `All ${length} steps done` : `Step ${screen} of ${length}`;
    [...marks.children].forEach((mark, i) => {
      mark.className = i < screen - 1 ? 'done' : i === screen - 1 ? 'now' : '';
    });
  }

  const press = (action: (player: Player) => void) => {
    if (!table) return;
    now = performance.now();
    hold = undefined;
    action(table.player);
    asked = now;
    label(table);
    request();
  };
  const actions = {
    back: () => (table?.player.screen === 0 ? go(WORLD) : press((player) => player.back(now))),
    replay: () => press((player) => (player.finished ? player.restart() : player.replay(now))),
    next: () => (table?.player.finished ? go(WORLD) : press((player) => player.next(now))),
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
      // While the paper lifts to show what moves, it can also be taken where it lies.
      const taken = view.grab(x, y, player.step, player.t + peek(table)) ?? view.grab(x, y, player.step, player.t);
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
    letGo();
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (e.isPrimary) letGo();
  });
  canvas.addEventListener('dblclick', () => {
    table?.view.stage.resetView();
    request();
  });

  document.addEventListener('visibilitychange', request);
  // A phone can take the drawing away while the app is in the background.
  canvas.addEventListener('webglcontextrestored', request);

  function fit(): void {
    if (!canvas.clientWidth) return;
    if (world.open) {
      world.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2));
      look(performance.now(), 0);
      request();
      return;
    }
    if (!table) return;
    const { view, player } = table;
    view.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2));
    // Draw at once, because changing the size empties the canvas.
    view.draw({ step: player.step, t: player.t, guide: shown, alive: alive(table) });
    request();
  }
  new ResizeObserver(fit).observe(canvas);

  show(asks());
  void world.furnish();
  still.addEventListener?.('change', request);

  // To look at the world full without folding everything. Only in the page made for trying it out.
  if (import.meta.env.MODE === 'review') {
    const full = document.createElement('button');
    full.id = 'full';
    full.type = 'button';
    let on = false;
    const say = () => (full.textContent = on ? 'Back to mine' : 'Preview: fill it');
    say();
    full.onclick = () => {
      on = !on;
      say();
      world.fill(on);
    };
    find('world').append(full);
  }
}

/** Move a value towards a goal by at most `by`. */
function approach(value: number, goal: number, by: number): number {
  return goal > value ? Math.min(goal, value + by) : Math.max(goal, value - by);
}

try {
  start(new WebGLRenderer({ canvas, antialias: true, alpha: true }));
} catch (error) {
  console.error(error);
  const sorry = document.createElement('p');
  sorry.textContent = "This browser can't show the paper in 3D. Try a recent version of Safari, Chrome or Firefox.";
  find('choose').replaceChildren(sorry);
  find('choose').hidden = false;
}
