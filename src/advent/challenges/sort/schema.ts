import { z } from 'astro/zod';
import type { Markdown } from '..';
import { shuffle } from '../sentence-scramble/schema';

// Terms sorted into sections: `bins:` maps each section's name to the terms that belong in it.
export const schema = z
  .strictObject({
    type: z.literal('sort'),
    prompt: z.string(),
    bins: z.record(z.string(), z.array(z.string()).min(1)),
    correct: z.string(),
    // Shown when some terms were in the wrong section (they go back to the bank).
    hint: z.string(),
  })
  .superRefine((c, ctx) => {
    if (Object.keys(c.bins).length < 2) ctx.addIssue({ code: 'custom', path: ['bins'], message: 'needs at least 2 sections' });
    const all = Object.values(c.bins).flat();
    all.forEach((t, i) => {
      if (all.indexOf(t) !== i) ctx.addIssue({ code: 'custom', path: ['bins'], message: `\`${t}\` is listed twice` });
    });
  });

export const prepare = async (c: z.infer<typeof schema>, md: Markdown) => {
  const names = Object.keys(c.bins);
  const terms = names.flatMap((name, bin) => c.bins[name].map((text) => ({ text, bin })));
  // Shuffled the same on every build.
  const order = shuffle(terms.map((t) => t.text), terms.map((t) => t.text).join('|'));
  return {
    prompt: await md.block(c.prompt),
    bins: names,
    terms: order.map((text) => terms.find((t) => t.text === text)!),
    correct: await md.block(c.correct),
    hints: { hint: await md.block(c.hint), unfinished: await md.block('Sort every term first.') },
  };
};
