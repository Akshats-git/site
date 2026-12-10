import { z } from 'astro/zod';
import type { Markdown } from '..';

// A blank is its answer in braces: "An audit ends with a {human} opinion."
// Blanks whose order doesn't matter (items in a list) share a group after a bar, and their
// answers are accepted in any order among them: "{guidance|list}, {policy|list} and {audits|list}".
const BLANK = /\{([^{}]+)\}/;
const answerOf = (blank: string) => blank.split('|')[0];
// `layout` says how `text` is shown. paragraph (the default): each line of `text` is its own line on the page.
// note: the text is Markdown, drawn as an elf's handwritten note (the story's <aside class="elf-note">); filled like code, by tapping.
// table: every line has a bar outside braces ("Layer 2 | Capability Catalog, {Control Catalog}"), and the bars split cells.
const CELL = /\|(?![^{]*\})/;
// code: the text is a highlighted YAML block (same renderer as the story's fenced blocks).
// shortcut: code blocks are always YAML; add a language field if a day ever needs another.
// Each blank is swapped for a marker the highlighter keeps whole, then the marker for the blank button.
// shortcut: braces always mean a blank, so YAML flow mappings ({a: b}) can't appear in the text.
// A note's marker has no underscores, which Markdown would read as emphasis.
const MARKER = /__blank_\d+__|@@blank\d+@@/;

export const schema = z
  .strictObject({
    type: z.literal('fill-in-the-blank'),
    text: z.string().regex(BLANK, 'needs at least one {blank}, written as the answer in braces'),
    layout: z.enum(['paragraph', 'note', 'table', 'code']).default('paragraph'),
    // Extra words in the bank, each with the hint shown when it's put in a blank.
    decoys: z.record(z.string(), z.string()).default({}),
    correct: z.string(),
    // Shown when a word from the text is in the wrong blank.
    hint: z.string(),
  })
  .superRefine((c, ctx) => {
    if (c.layout === 'table' && !c.text.trim().split('\n').every((l) => CELL.test(l))) {
      ctx.addIssue({ code: 'custom', path: ['text'], message: 'layout: table needs a bar (|) outside braces on every line' });
    }
    const answers = c.text.split(BLANK).filter((_, i) => i % 2).map(answerOf);
    for (const word of Object.keys(c.decoys)) {
      if (answers.includes(word)) ctx.addIssue({ code: 'custom', path: ['decoys', word], message: 'is also a blank\'s answer' });
    }
  });

export const prepare = async (c: z.infer<typeof schema>, md: Markdown) => {
  const answers = c.text.split(BLANK).filter((_, i) => i % 2).map(answerOf);
  const decoys = Object.keys(c.decoys);
  const lines = c.text.trim().split('\n');
  const table = c.layout === 'table';
  let n = 0;
  // Text, then { answer, group, n } for each blank, alternating.
  const toParts = (s: string) =>
    s.split(BLANK).map((part, i) => (i % 2 ? { answer: answerOf(part), group: part.split('|')[1] ?? '', n: ++n } : part));
  let code: unknown[] | undefined;
  let note: unknown[] | undefined;
  if (c.layout === 'code' || c.layout === 'note') {
    const blanks = toParts(c.text).filter((part) => typeof part === 'object');
    let i = 0;
    const marked = c.text.trim().replace(new RegExp(BLANK, 'g'), () => (c.layout === 'code' ? `__blank_${i++}__` : `@@blank${i++}@@`));
    const html = await md.block(c.layout === 'code' ? '```yaml\n' + marked + '\n```' : marked);
    const pieces = html.split(MARKER);
    if (pieces.length !== blanks.length + 1) throw new Error('fill-in-the-blank: the renderer split a blank; keep each {blank} inside one YAML key or value, or one run of Markdown text');
    // HTML, then a blank, alternating; the HTML pieces are unbalanced and only make sense joined.
    const joined = pieces.flatMap((piece, k) => (k < blanks.length ? [piece, blanks[k]] : [piece]));
    if (c.layout === 'code') code = joined;
    else note = joined;
  }
  return {
    table,
    note,
    code,
    // Rows of cells of parts. Without a table, each row has one cell.
    rows: code || note ? [] : lines.map((l) => (table ? l.split(CELL).map((cell) => cell.trim()) : [l]).map(toParts)),
    // One tile per blank (a word used twice gets two tiles), plus the decoys.
    words: [...answers, ...decoys].sort((a, b) => a.localeCompare(b)),
    decoys: Object.fromEntries(decoys.map((word, i) => [word, `decoy-${i}`])),
    correct: await md.block(c.correct),
    hints: {
      hint: await md.block(c.hint),
      unfinished: await md.block('Fill every blank first.'),
      ...Object.fromEntries(await Promise.all(decoys.map(async (word, i) => [`decoy-${i}`, await md.block(c.decoys[word])]))),
    },
  };
};
