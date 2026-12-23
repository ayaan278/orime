import type { Sound } from './sound/sound.ts';

/** A switch between two paper sounds, to choose one by ear. Only in a page made with `npm run compare`, never in the app. */
export function compare(sound: Sound, place: HTMLElement): void {
  const box = document.createElement('div');
  box.id = 'compare';
  box.role = 'group';
  box.ariaLabel = 'Paper sound';
  const title = document.createElement('p');
  title.textContent = 'Which paper sound do you like?';
  box.append(title);
  let playing: ReturnType<typeof setInterval> | undefined;
  const choices = ([['thin', 'A: thin and crisp'], ['soft', 'B: soft and low']] as const).map(([feel, words]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = words;
    button.onclick = () => {
      sound.feel = feel;
      sound.wake();
      choices.forEach((b) => (b.ariaPressed = String(b === button)));
      // One fold: the paper comes over, and a finger sharpens the edge.
      clearInterval(playing);
      const start = performance.now();
      playing = setInterval(() => {
        const t = (performance.now() - start) / 1500;
        sound.move(t < 1 ? Math.sin(Math.PI * t) * 1.1 : 0);
        if (t < 1) return;
        clearInterval(playing);
        sound.press(true);
      }, 16);
    };
    return button;
  });
  choices[0].ariaPressed = 'true';
  box.append(...choices);
  place.append(box);
}
