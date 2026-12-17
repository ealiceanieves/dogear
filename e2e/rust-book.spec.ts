import { expect, test } from './fixtures';

const CHAPTER_URL = 'https://doc.rust-lang.org/book/ch08-02-strings.html';
const TARGET_PCT = 45;
const TOLERANCE_PCT = 5;

test('restores scroll position on the Rust book', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(CHAPTER_URL);

  await page.evaluate((pct) => {
    const el = document.scrollingElement!;
    window.scrollTo(0, ((el.scrollHeight - el.clientHeight) * pct) / 100);
  }, TARGET_PCT);

  // Let the 2s debounce elapse so the content script saves the position.
  await page.waitForTimeout(2500);
  await page.close();

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByText('The Rust Programming Language').click();

  const restored = await context.waitForEvent('page');
  await restored.waitForLoadState('load');
  await restored.waitForTimeout(1500); // restore's own settle + scroll logic

  const restoredPct = await restored.evaluate(() => {
    const el = document.scrollingElement!;
    return (el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100;
  });

  expect(Math.abs(restoredPct - TARGET_PCT)).toBeLessThan(TOLERANCE_PCT);
});
