import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { withAdventDays } from './advent/loader';

// Files starting with "_" (the templates) are not content.
const md = (dir: string) => glob({ pattern: ['**/*.md', '!**/_*.md'], base: `./src/content/${dir}` });

// Former paths that should redirect to this entry, e.g. "/2025-debrief".
const aliases = z.array(z.string().startsWith('/')).default([]);

// Every post and guide must carry a publish date; say so plainly when one is missing.
const date = z.coerce.date({ error: 'needs a valid `date:` (YYYY-MM-DD) in its frontmatter' });

const common = {
  title: z.string(),
  description: z.string(),
  authors: z.array(reference('authors')).min(1),
  // Every tag is a topic: it must match a file in src/content/topics/.
  tags: z.array(reference('topics')).default([]),
  image: z.string().optional(),
  draft: z.boolean().default(false),
  aliases,
};

const blog = defineCollection({
  loader: md('blog'),
  schema: z.object({
    ...common,
    date,
    updated: z.coerce.date().optional(),
  }),
});

const guides = defineCollection({
  // Plus the Advent of Gemara days, one YAML directory each in src/content/advent/ (src/advent/loader.ts).
  loader: withAdventDays(md('guides')),
  schema: z.object({
    ...common,
    layout: z.enum(['how-to', 'explainer']),
    // false hides the label above the title ("How-to guide" / "Explainer").
    eyebrow: z.boolean().default(true),
    date,
    updated: z.coerce.date().optional(),
    weight: z.number().optional(),
    prerequisites: z.array(z.string()).default([]),
    outcome: z.string().optional(),
    testedWith: z.string().optional(),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    // A series intro has `days:` days from `start:` (day 1's date). Day N shows only its date until
    // the guide with `series: <intro id>` and `day: N` is released, then links to it by title.
    start: z.coerce.date().optional(),
    days: z.number().int().positive().optional(),
    series: z.string().optional(),
    day: z.number().int().positive().optional(),
    // An Advent of Gemara day's story, cut at each challenge and branch; set by the loader, not written by hand.
    story: z
      .array(z.object({ html: z.string(), when: z.object({ choice: z.string(), yes: z.boolean() }).optional(), challenge: z.any().optional() }))
      .optional(),
  }),
});

const topics = defineCollection({
  loader: md('topics'),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    // Slugs of blog posts or guides to pin at the top of the topic page.
    featured: z.array(z.string()).default([]),
    aliases,
  }),
});

const authors = defineCollection({
  loader: file('./src/content/authors.yaml'),
  schema: z.object({
    name: z.string(),
    role: z.string().optional(),
    url: z.string().url().optional(),
  }),
});

export const collections = { blog, guides, topics, authors };
