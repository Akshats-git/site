import { z } from 'astro/zod';
import type { Markdown } from '..';

// A blank is its answer in braces: "An audit ends with a {human} opinion."
// Blanks whose order doesn't matter (items in a list) share a group after a bar, and their
// answers are accepted in any order among them: "{guidance|list}, {policy|list} and {audits|list}".
const BLANK = /\{([^{}]+)\}/;
const answerOf = (blank: string) => blank.split('|')[0];
// Each line of `text` is its own line on the page. When every line has a bar outside braces
// ("Layer 2 | Capability Catalog, {Control Catalog}"), the text is a table and the bars split cells.
const CELL = /\|(?![^{]*\})/;

export const schema = z
  .strictObject({
    type: z.literal('fill-in-the-blank'),
    text: z.string().regex(BLANK, 'needs at least one {blank}, written as the answer in braces'),
    // Extra words in the bank, each with the hint shown when it's put in a blank.
    decoys: z.record(z.string(), z.string()).default({}),
    correct: z.string(),
    // Shown when a word from the text is in the wrong blank.
    hint: z.string(),
  })
  .superRefine((c, ctx) => {
    const answers = c.text.split(BLANK).filter((_, i) => i % 2).map(answerOf);
    for (const word of Object.keys(c.decoys)) {
      if (answers.includes(word)) ctx.addIssue({ code: 'custom', path: ['decoys', word], message: 'is also a blank\'s answer' });
    }
  });

export const prepare = async (c: z.infer<typeof schema>, md: Markdown) => {
  const answers = c.text.split(BLANK).filter((_, i) => i % 2).map(answerOf);
  const decoys = Object.keys(c.decoys);
  const lines = c.text.trim().split('\n');
  const table = lines.length > 1 && lines.every((l) => CELL.test(l));
  let n = 0;
  // Text, then { answer, group, n } for each blank, alternating.
  const toParts = (s: string) =>
    s.split(BLANK).map((part, i) => (i % 2 ? { answer: answerOf(part), group: part.split('|')[1] ?? '', n: ++n } : part));
  return {
    table,
    // Rows of cells of parts. Without a table, each row has one cell.
    rows: lines.map((l) => (table ? l.split(CELL).map((cell) => cell.trim()) : [l]).map(toParts)),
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
