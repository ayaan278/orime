import '@fontsource-variable/figtree';
import './style.css';
import { WebGLRenderer } from 'three';
import type { Model } from './fold/types.ts';
import butterfly from './models/butterfly.json' with { type: 'json' };
import { Player } from './player.ts';
import { View } from './viewer/view.ts';

const model = butterfly as unknown as Model;
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = find<HTMLCanvasElement>('paper');
const caption = find('caption');
const marks = find('marks');
const back = find<HTMLButtonElement>('back');
const replay = find<HTMLButtonElement>('replay');
const next = find<HTMLButtonElement>('next');

const still = matchMedia('(prefers-reduced-motion: reduce)');
const player = new Player(model.steps, () => still.matches);

const atEnd = () => player.screen === model.steps.length;

function start(view: View): void {
  let waiting = false;
  const request = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame((now) => {
      waiting = false;
      player.tick(now);
      view.draw(player.step, player.t);
      if (player.moving) request();
    });
  };

  const press = (action: (now: number) => void) => {
    action(performance.now());
    label();
    request();
  };
  const actions = {
    back: () => press((now) => player.back(now)),
    replay: () => press((now) => player.replay(now)),
    next: () => press((now) => (atEnd() ? player.restart() : player.next(now))),
  };
  back.onclick = actions.back;
  replay.onclick = actions.replay;
  next.onclick = actions.next;
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && !atEnd()) actions.next();
    if (e.key === 'ArrowLeft') actions.back();
  });

  let held: { id: number; x: number; y: number } | undefined;
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    held = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== held?.id) return;
    view.stage.orbit((held.x - e.clientX) * 0.007, (e.clientY - held.y) * 0.007);
    Object.assign(held, { x: e.clientX, y: e.clientY });
    request();
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    canvas.addEventListener(type, () => (held = undefined));
  }
  canvas.addEventListener('dblclick', () => {
    view.stage.resetView();
    request();
  });

  new ResizeObserver(() => {
    view.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2));
    view.draw(player.step, player.t);
  }).observe(canvas);
}

function label(): void {
  const { screen } = player;
  const step = model.steps[screen - 1];
  caption.textContent = step?.caption ?? model.intro;
  // Kept focusable, so that keyboard users aren't thrown to the top of the page.
  back.ariaDisabled = replay.ariaDisabled = String(screen === 0);
  next.textContent = atEnd() ? 'Fold again' : 'Next';
  marks.ariaLabel = screen === 0 ? `${model.steps.length} steps` : `Step ${screen} of ${model.steps.length}`;
  [...marks.children].forEach((mark, i) => {
    mark.className = i < screen ? 'done' : '';
  });
}

find('model').textContent = model.name;
marks.append(...model.steps.map(() => document.createElement('i')));
label();
try {
  start(new View(new WebGLRenderer({ canvas, antialias: true, alpha: true }), model));
} catch (error) {
  console.error(error);
  caption.textContent = "This browser can't show the paper in 3D. Try a recent version of Safari, Chrome or Firefox.";
}
