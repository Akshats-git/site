// Tap-to-place tiles, shared by sentence-scramble (words) and word-scramble (letters): tap a tile in the
// bank to add it to the end of the line, tap a placed tile to put it back. With a mouse, tiles can also be
// dragged into any spot in the line, moved within it, or dragged back to the bank (drag does not work on phones).

// Moves a tile from the bank to the end of the line.
export const place = (line: HTMLElement, tile: HTMLButtonElement) => {
  const placed = document.createElement('button');
  placed.type = 'button';
  placed.className = 'advent-tile';
  placed.textContent = tile.textContent;
  placed.dataset.from = tile.dataset.tile;
  placed.setAttribute('aria-label', `Remove ${tile.textContent}`);
  placed.draggable = true;
  line.append(placed);
  tile.disabled = true;
  return placed;
};

export const wireTiles = (type: string) => {
  for (const form of document.querySelectorAll<HTMLFormElement>(`form[data-type="${type}"]`)) {
    const line = form.querySelector<HTMLElement>('[data-line]')!;
    const bank = form.querySelector<HTMLElement>('[data-bank]')!;
    const unplace = (placed: HTMLButtonElement) => {
      const tile = bank.querySelector<HTMLButtonElement>(`[data-tile="${placed.dataset.from}"]`)!;
      tile.disabled = false;
      placed.remove();
      return tile;
    };
    bank.addEventListener('click', (event) => {
      const tile = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tile]');
      if (!tile || tile.disabled) return;
      place(line, tile);

      // Keyboard and assistive technology clicks have no click count.
      if (event.detail === 0) {
        const available = [...bank.querySelectorAll<HTMLButtonElement>('[data-tile]:enabled')];
        const next = available.find((candidate) => tile.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING);
        const target = next ?? available[0] ?? form.querySelector<HTMLButtonElement>('button[type="submit"]');
        target?.focus();
      }
    });
    line.addEventListener('click', (event) => {
      const placed = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-from]');
      if (!placed || placed.disabled) return;
      const tile = unplace(placed);
      if (event.detail === 0) tile.focus();
    });

    // Drag: a bank tile or a placed tile; dropped on the line it goes before or after the tile under the
    // pointer (or at the end), dropped on the bank a placed tile goes back.
    bank.querySelectorAll<HTMLButtonElement>('[data-tile]').forEach((t) => (t.draggable = true));
    let dragging: HTMLButtonElement | null = null;
    let mark: HTMLElement | null = null;
    const unmark = () => {
      delete mark?.dataset.over;
      mark = null;
    };
    form.addEventListener('dragstart', (event) => {
      const tile = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tile], [data-from]');
      if (!tile || tile.disabled) return event.preventDefault();
      dragging = tile;
      event.dataTransfer!.setData('text/plain', tile.textContent!);
    });
    form.addEventListener('dragend', () => {
      dragging = null;
      unmark();
      delete line.dataset.over;
    });
    // The tile the drop lands next to, and on which side; null means the end of the line.
    const spot = (event: DragEvent) => {
      const over = (event.target as HTMLElement).closest<HTMLElement>('[data-from]');
      if (!over || over === dragging) return null;
      const box = over.getBoundingClientRect();
      return { over, side: event.clientX < box.left + box.width / 2 ? 'before' : 'after' } as const;
    };
    line.addEventListener('dragover', (event) => {
      if (!dragging) return;
      event.preventDefault();
      unmark();
      const at = spot(event);
      if (at) (mark = at.over).dataset.over = at.side;
      line.dataset.over = '';
    });
    line.addEventListener('dragleave', (event) => {
      if (!line.contains(event.relatedTarget as Node)) {
        unmark();
        delete line.dataset.over;
      }
    });
    line.addEventListener('drop', (event) => {
      event.preventDefault();
      if (!dragging) return;
      const at = spot(event);
      const tile = dragging.dataset.from ? dragging : place(line, dragging);
      if (at) at.over[at.side](tile);
      else line.append(tile);
    });
    bank.addEventListener('dragover', (event) => {
      if (dragging?.dataset.from) event.preventDefault();
    });
    bank.addEventListener('drop', (event) => {
      event.preventDefault();
      if (dragging?.dataset.from) unplace(dragging);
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
