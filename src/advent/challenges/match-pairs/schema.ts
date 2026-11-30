import { z } from 'astro/zod';
import type { Markdown } from '..';
import { shuffle } from '../sentence-scramble/schema';

// Each pair is `[left, right]`. A left label may repeat ("Layer 1" three times): it is shown once and takes all its rights.
export const schema = z
  .strictObject({
    type: z.literal('match-pairs'),
    prompt: z.string(),
    pairs: z.array(z.tuple([z.string(), z.string()])).min(2, 'needs at least 2 pairs'),
    correct: z.string(),
    // Shown when a picked pair doesn't match.
    hint: z.string(),
  })
  .superRefine((c, ctx) => {
    const rights = c.pairs.map(([, r]) => r);
    rights.forEach((r, i) => {
      if (rights.indexOf(r) !== i) ctx.addIssue({ code: 'custom', path: ['pairs', i, 1], message: `\`${r}\` is on the right twice` });
    });
  });

export const prepare = async (c: z.infer<typeof schema>, md: Markdown) => {
  const keyOf = new Map(c.pairs.map(([l, r]) => [r, l]));
  // The left column keeps its order; the right is shuffled, the same on every build.
  const rights = shuffle(c.pairs.map(([, r]) => r), c.pairs.flat().join('|'));
  return {
    prompt: await md.block(c.prompt),
    // Each left label once, with how many rights it takes.
    lefts: [...Map.groupBy(c.pairs, ([l]) => l)].map(([text, ps]) => ({ text, count: ps.length })),
    rights: rights.map((r) => ({ text: r, key: keyOf.get(r)! })),
    correct: await md.block(c.correct),
    hints: { hint: await md.block(c.hint), unfinished: await md.block('Match every pair first.') },
  };
};
