// Browser click check: clicks every muscle area on the site and compares
// the exercises shown with checks/expected_mapping.json.
// Usage: node checks/click-check.mjs <site-url>
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const TIMEOUT = 5000; // ms to wait for a click or for the list to update

const url = process.argv[2];
if (!url) {
  console.error('Usage: node checks/click-check.mjs <site-url>');
  process.exit(1);
}

const mapping = JSON.parse(await readFile(new URL('expected_mapping.json', import.meta.url), 'utf8'));

let failures = 0;
function report(ok, text) {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
}
const show = (items) => `[${items.join(', ')}]`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(TIMEOUT);

  let step = 'page load';
  const jsErrors = [];
  page.on('pageerror', (err) => jsErrors.push(`${err.message} (during ${step})`));

  // The areas are added after the data loads, so wait until the network is quiet.
  async function openPage() {
    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    if (!response.ok()) throw new Error(`HTTP ${response.status()}`);
  }
  const shownIds = () =>
    page.locator('#exercise-list li').evaluateAll((items) => items.map((li) => li.dataset.exercise ?? '(no id)'));
  const shownErrors = async () =>
    (await page.locator('.error:visible').allInnerTexts()).map((text) => text.trim()).filter(Boolean);

  // 1. The page opens without an error message.
  await openPage();
  const loadErrors = await shownErrors();
  report(loadErrors.length === 0, `page load: expected no error message, actual ${show(loadErrors)}`);

  // 2. The areas on the page are exactly the areas in the mapping.
  const expectedAreas = Object.entries(mapping).flatMap(([view, groups]) =>
    Object.keys(groups).map((muscle) => `${view}/${muscle}`));
  const pageAreas = await page.locator('[data-muscle]').evaluateAll((els) =>
    els.map((el) => `${el.closest('[data-view]')?.dataset.view ?? '(no view)'}/${el.dataset.muscle}`));
  const missing = expectedAreas.filter((area) => !pageAreas.includes(area));
  const extra = pageAreas.filter((area) => !expectedAreas.includes(area));
  report(missing.length === 0 && extra.length === 0,
    `areas: expected ${show(expectedAreas)}, actual ${show(pageAreas)}, missing ${show(missing)}, extra ${show(extra)}`);

  // 3. Clicking each area shows exactly the expected exercises, in order.
  for (const [index, area] of pageAreas.entries()) {
    if (extra.includes(area)) continue; // already failed above, and there is no right answer to compare with
    const [view, muscle] = area.split('/');
    const expected = mapping[view][muscle];
    step = `click ${area}`;

    // If the right answer is already showing (legs is in both views), start fresh,
    // so an area that does nothing cannot pass with the previous click's list.
    if (same(await shownIds(), expected)) await openPage();

    try {
      await page.locator('[data-muscle]').nth(index).click();
    } catch (err) {
      report(false, `click ${area}: expected a clickable area, actual: ${err.message}`);
      continue;
    }

    let actual = await shownIds();
    const deadline = Date.now() + TIMEOUT;
    while (!same(actual, expected) && Date.now() < deadline) {
      await page.waitForTimeout(100);
      actual = await shownIds();
    }
    const errors = await shownErrors();
    report(same(actual, expected) && errors.length === 0,
      `click ${area}: expected ${show(expected)}, actual ${show(actual)}` +
      (errors.length ? `, error message ${show(errors)}` : ''));
  }

  // 4. Nothing threw a JavaScript error along the way.
  report(jsErrors.length === 0, `JavaScript errors: expected none, actual ${show(jsErrors)}`);
} catch (err) {
  report(false, `could not finish the check of ${url}: ${err.message}`);
} finally {
  await browser.close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
