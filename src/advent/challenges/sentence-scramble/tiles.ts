// Tap-to-place tiles, shared by sentence-scramble (words) and word-scramble (letters): tap a tile in the
// bank to add it to the end of the line, tap a placed tile to put it back.

// Moves a tile from the bank to the end of the line.
export const place = (line: HTMLElement, tile: HTMLButtonElement) => {
  const placed = document.createElement('button');
  placed.type = 'button';
  placed.className = 'advent-tile';
  placed.textContent = tile.textContent;
  placed.dataset.from = tile.dataset.tile;
  placed.setAttribute('aria-label', `Remove ${tile.textContent}`);
  line.append(placed);
  tile.disabled = true;
  return placed;
};

export const wireTiles = (type: string) => {
  for (const form of document.querySelectorAll<HTMLFormElement>(`form[data-type="${type}"]`)) {
    const line = form.querySelector<HTMLElement>('[data-line]')!;
    form.querySelector('[data-bank]')!.addEventListener('click', (event) => {
      const tile = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tile]');
      if (tile && !tile.disabled) place(line, tile);
    });
    line.addEventListener('click', (event) => {
      const placed = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-from]');
      if (!placed || placed.disabled) return;
      form.querySelector<HTMLButtonElement>(`[data-tile="${placed.dataset.from}"]`)!.disabled = false;
      placed.remove();
    });
  }
};

// Puts the answer's tiles in order, for Skip and for a returning reader. `match` finds a free bank tile per item.
export const solveTiles = (form: HTMLFormElement, items: string[], match: (tile: string, item: string) => boolean) => {
  const line = form.querySelector<HTMLElement>('[data-line]')!;
  // Clear the reader's tiles first: a skip can come with a wrong order in place.
  line.replaceChildren();
  form.querySelectorAll<HTMLButtonElement>('[data-tile]').forEach((t) => (t.disabled = false));
  for (const item of items) {
    const tile = [...form.querySelectorAll<HTMLButtonElement>('[data-tile]:not(:disabled)')].find((t) => match(t.textContent!, item));
    if (tile) place(line, tile).disabled = true;
  }
};

// The text of the placed tiles, in order.
export const placed = (form: HTMLFormElement) => [...form.querySelectorAll('[data-line] [data-from]')].map((b) => b.textContent!);
