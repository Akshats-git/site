// Advent of Gemara days: each directory src/content/advent/<name>/ becomes the guide
// advent-of-gemara-<name> (day-N directories are day N of the series). index.yaml holds the guide's
// frontmatter fields and a `story:` Markdown block; a line `{% include "file.yaml" %}` in the story
// places the challenge in that file. Lines `{% if <id> %}`, `{% else %}` and `{% endif %}` around story show it
// only when the reader answered Yes (or, after else, No) to the choice <id>, included above. Branches nest and may
// include challenges, which then only count for readers who took that branch. Any mistake
// fails the build, naming the file.
import { readdir, readFile } from 'node:fs/promises';
import type { Loader, LoaderContext } from 'astro/loaders';
import { parse } from 'yaml';
import { challengeTypes, type Markdown } from './challenges';

const ROOT = 'src/content/advent';
const INCLUDE = /^\{% include "([^"/]+\.yaml)" %\}$/;
const BRANCH = /^\{% (?:if ([\w-]+)|(else)|endif) %\}$/;
const DAY_MS = 86_400_000;
// Wrong answers before a challenge's Skip button appears; a challenge file may set `skip-after:`
// (0: the button is there from the start).
const SKIP_AFTER = 3;

class AdventError extends Error {
  constructor(file: string, message: string) {
    super(`${file}: ${message}`);
  }
}

async function readYaml(file: string) {
  try {
    return parse(await readFile(file, 'utf8'));
  } catch (e) {
    throw new AdventError(file, e instanceof Error ? e.message : String(e));
  }
}

async function loadChallenge(dir: string, file: string, md: Markdown) {
  const path = `${dir}/${file}`;
  const raw = await readYaml(path);
  const type = challengeTypes[raw?.type];
  if (!type) throw new AdventError(path, `\`type:\` must be one of ${Object.keys(challengeTypes).join(', ')}`);
  // A challenge file's name ends in its type, e.g. audit-definition-multiple-choice.yaml. Day 1 keeps its
  // older names: the name is the id readers' progress is saved under, and Day 1 was live before this rule.
  if (!dir.endsWith('/day-1') && !file.endsWith(`-${raw.type}.yaml`)) {
    throw new AdventError(path, `is a ${raw.type} challenge, so its name must end in -${raw.type}.yaml`);
  }
  const { 'skip-after': skipAfter = SKIP_AFTER, ...fields } = raw;
  if (!Number.isInteger(skipAfter) || skipAfter < 0) throw new AdventError(path, '`skip-after:` must be a whole number, 0 or more');
  const result = type.schema.safeParse(fields);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.') || 'file'}: ${i.message}`);
    throw new AdventError(path, issues.join('; '));
  }
  return { id: file.replace(/\.yaml$/, ''), type: raw.type as string, skipAfter, ...(await type.prepare(result.data, md)) };
}

async function loadDay(ctx: LoaderContext, name: string) {
  const dir = `${ROOT}/${name}`;
  const index = `${dir}/index.yaml`;
  const { story, ...meta } = (await readYaml(index)) ?? {};
  if (typeof story !== 'string') throw new AdventError(index, 'needs a `story: |` block');

  const block = async (text: string) => (await ctx.renderMarkdown(text)).html;
  const md: Markdown = { block, inline: async (text) => (await block(text)).replace(/^<p>([\s\S]*)<\/p>\s*$/, '$1') };

  // The story, cut at each include and branch line: [{ html, when?, challenge? }, ..., { html }], where `when`
  // lists every answer (`<choice>=yes|no`) the reader must have given for that segment to show.
  const segments = [];
  const included = new Set<string>();
  const choices = new Map<string, string[]>(); // each choice id: the branch it was included in
  let text: string[] = [];
  const stack: { choice: string; yes: boolean }[] = [];
  const branch = () => stack.map((b) => `${b.choice}=${b.yes ? 'yes' : 'no'}`);
  const flush = async (challenge?: Awaited<ReturnType<typeof loadChallenge>>) => {
    segments.push({ html: await block(text.join('\n')), ...(stack.length && { when: branch() }), ...(challenge && { challenge }) });
    text = [];
  };
  for (const line of story.split('\n')) {
    if (!line.startsWith('{%')) {
      text.push(line);
      continue;
    }
    const tag = BRANCH.exec(line.trim());
    if (tag) {
      const [, choice, isElse] = tag;
      const top = stack.at(-1);
      if (choice) {
        const from = choices.get(choice);
        if (!from) throw new AdventError(index, `\`${line.trim()}\` needs a choice challenge ${choice}.yaml included above it`);
        // A reader who hasn't seen the choice could never answer it, so it must be included in this branch or around it.
        if (!from.every((b) => branch().includes(b))) throw new AdventError(index, `\`${line.trim()}\` is outside the branch that includes ${choice}.yaml`);
      }
      if (!choice && !top) throw new AdventError(index, `\`${line.trim()}\` has no {% if %} before it`);
      if (isElse && !top!.yes) throw new AdventError(index, `{% if ${top!.choice} %} has two {% else %}`);
      await flush();
      if (choice) stack.push({ choice, yes: true });
      else if (isElse) top!.yes = false;
      else stack.pop();
      continue;
    }
    const file = INCLUDE.exec(line.trim())?.[1];
    if (!file) throw new AdventError(index, `\`${line.trim()}\` is not an include. Write {% include "file.yaml" %} on its own line.`);
    if (included.has(file)) throw new AdventError(index, `includes ${file} twice`);
    if (!(await readdir(dir)).includes(file)) throw new AdventError(index, `includes ${file}, which is not in ${dir}`);
    included.add(file);
    const challenge = await loadChallenge(dir, file, md);
    if (challenge.type === 'choice') choices.set(challenge.id, branch());
    await flush(challenge);
  }
  if (stack.length) throw new AdventError(index, `{% if ${stack.at(-1)!.choice} %} has no {% endif %}`);
  await flush();

  const unused = (await readdir(dir)).filter((f) => f !== 'index.yaml' && !included.has(f));
  if (unused.length) throw new AdventError(dir, `${unused.join(', ')} not included by index.yaml (challenge files must end in .yaml and be included once)`);

  const id = `advent-of-gemara-${name}`;
  if (ctx.store.has(id) && ctx.store.get(id)!.filePath !== index) {
    throw new AdventError(index, `src/content/guides/${id}.md has the same URL; keep one of the two`);
  }
  const day = Number(/^day-(\d+)$/.exec(name)?.[1]) || undefined;
  const data = await ctx.parseData({
    id,
    filePath: index,
    data: { layout: 'explainer', series: 'advent-of-gemara', ...(day && { day }), ...meta, story: segments },
  });

  // A day released early would leak its story, so its date must be the one the calendar gives it.
  const start = (ctx.store.get('advent-of-gemara')?.data.start as Date | undefined)?.valueOf();
  const date = (data.date as Date).valueOf();
  if (day && start !== undefined && date !== start + (day - 1) * DAY_MS) {
    const expected = new Date(start + (day - 1) * DAY_MS).toISOString().slice(0, 10);
    throw new AdventError(index, `day ${day} must be dated ${expected}, the date the calendar shows for it`);
  }
  ctx.store.set({ id, data, filePath: index, digest: ctx.generateDigest(data) });
}

async function loadDays(ctx: LoaderContext) {
  const dirs = (await readdir(ROOT, { withFileTypes: true })).filter((d) => d.isDirectory() && !d.name.startsWith('_'));
  for (const { name } of dirs) await loadDay(ctx, name);
}

/** The guides collection: Markdown guides from `base`, then the Advent of Gemara days. */
export const withAdventDays = (base: Loader): Loader => ({
  name: 'guides-and-advent-days',
  load: async (ctx) => {
    await base.load(ctx);
    await loadDays(ctx);
    ctx.watcher?.on('all', (_event, path) => {
      if (path.includes(ROOT)) loadDays(ctx).catch((e) => ctx.logger.error(e.message));
    });
  },
});
