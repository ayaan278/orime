// Writes the JSON of every model that is worked out rather than typed. The butterfly is typed by hand.
for (const model of ['boat', 'duck-stand', 'frog', 'crane', 'swan', 'fox', 'dove', 'star']) await import(`./${model}.mjs`);
