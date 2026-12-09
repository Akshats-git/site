import { z } from 'astro/zod';
import type { Markdown } from '..';

// A story branch, not a quiz: either answer is right. `{% if <id> %}` in the story shows prose for Yes.
export const schema = z.strictObject({
  type: z.literal('choice'),
  prompt: z.string(),
  yes: z.string().default('Yes'),
  no: z.string().default('No'),
});

export const prepare = async (c: z.infer<typeof schema>, md: Markdown) => ({
  prompt: await md.block(c.prompt),
  yes: await md.inline(c.yes),
  no: await md.inline(c.no),
  correct: '',
  hints: {},
});
