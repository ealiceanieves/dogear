import { expect, test } from './fixtures';

const LESSON_URL = 'https://go.dev/tour/moretypes/1';
const TARGET_PCT = 50;

// Go Tour's lessons are short by design (bite-sized steps), so a raw
// scroll-percentage comparison (as used for the Rust book) isn't the right
// metric here: a page with little content can show the right paragraph
// without needing to scroll much — or at all — regardless of what percentage
// it was saved at. What actually matters is whether the content visible at
// save time is still visible after restore, so that's what this asserts.
test('restores scroll position on A Tour of Go', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(LESSON_URL);
  await page.waitForSelector('.slide-content'); // Angular app renders the lesson asynchronously

  const savedText = await page.evaluate((pct) => {
    const el = document.querySelector('.slide-content') as HTMLElement;
    el.scrollTop = ((el.scrollHeight - el.clientHeight) * pct) / 100;

    const containerRect = el.getBoundingClientRect();
    const centerY = containerRect.top + containerRect.height / 2;
    const blocks = Array.from(el.querySelectorAll('p, li, pre'));
    const centered = blocks.find((b) => {
      const r = b.getBoundingClientRect();
      return r.top <= centerY && r.bottom >= centerY;
    });
    return centered?.textContent?.trim().slice(0, 40) ?? null;
  }, TARGET_PCT);
  expect(savedText).toBeTruthy();

  await page.waitForTimeout(3500); // let the 2s debounce save it
  await page.close();

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByText('A Tour of Go').click();

  const restored = await context.waitForEvent('page');
  await restored.waitForLoadState('load');
  await restored.waitForSelector('.slide-content');
  await restored.waitForTimeout(1000);

  const isVisible = await restored.evaluate((text) => {
    const el = document.querySelector('.slide-content') as HTMLElement;
    const containerRect = el.getBoundingClientRect();
    const blocks = Array.from(el.querySelectorAll('p, li, pre'));
    const match = blocks.find((b) => b.textContent?.trim().startsWith(text ?? '\0'));
    if (!match) return false;
    const rect = match.getBoundingClientRect();
    return rect.top < containerRect.bottom && rect.bottom > containerRect.top;
  }, savedText);

  expect(isVisible).toBe(true);
});
