// Each challenge type's Challenge.astro registers how to check its form. A check returns true for a
// right answer, or the key of the hint to show (a key of the `hints` its schema's `prepare` returned).
export type Check = (form: HTMLFormElement) => true | string;
// Puts the right answer in a solved challenge's inputs, for a reader returning to the day. It sets the
// DOM directly (no clicks), because the form may already be disabled.
export type Solve = (form: HTMLFormElement) => void;

export const checks = new Map<string, Check>();
export const solves = new Map<string, Solve>();
export function registerCheck(type: string, check: Check, solve: Solve) {
  checks.set(type, check);
  solves.set(type, solve);
  // Story.astro marks forms it restored as solved; fill any it reached before this type's script ran.
  document.querySelectorAll<HTMLFormElement>(`form[data-type="${type}"][data-restored]`).forEach(solve);
}
