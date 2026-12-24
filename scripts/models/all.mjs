// Writes the JSON of every model that is worked out rather than typed. The butterfly is typed by hand.
for (const model of ['boat', 'duck-stand', 'frog', 'crane', 'lily', 'dragon', 'swan', 'fox', 'dove', 'star', 'plane', 'fortune', 'bomb', 'turtle', 'rabbit']) await import(`./${model}.mjs`);
