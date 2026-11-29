// Preview mode for unreleased Advent of Gemara days, in the browser. `?preview=true` turns it on for
// this tab (kept in sessionStorage, so links between days keep it) and `?preview=false` turns it off.
// shortcut: anyone who adds the parameter sees unreleased days, and their content ships in the page
// source anyway (the repo is public); move preview to a private build if early days must stay secret.
export function previewOn(): boolean {
  const param = new URLSearchParams(location.search).get('preview');
  try {
    if (param === 'true') sessionStorage.setItem('advent-preview', '1');
    if (param === 'false') sessionStorage.removeItem('advent-preview');
    return sessionStorage.getItem('advent-preview') === '1';
  } catch {
    return param === 'true'; // No storage: preview lasts for this page only.
  }
}
