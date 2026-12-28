import { test, expect } from '@playwright/test';

for (const width of [390, 1280]) {
  test('search, page, watch, return at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('https://i.ytimg.com/**', route => route.abort());
    await page.route('**/api/search?*', route => {
      const params = new URL(route.request().url()).searchParams;
      expect(params.get('q')).toBe('ocean');
      const second = params.get('page') === 'a+/=';
      return route.fulfill({ json: {
        items: [{ id: 'aB3456789_-', title: second ? 'Reef' : 'Waves', channel: 'Studio',
          thumbnail: 'https://i.ytimg.com/example.jpg', published: '2025-06-09T00:00:00Z' }],
        previous: second ? 'first' : null, next: second ? null : 'a+/='
      } });
    });
    await page.route('https://www.youtube.com/iframe_api', route => route.fulfill({
      contentType: 'application/javascript',
      body: `window.YT = { Player: class {
        constructor(target, options) {
          this.frame = document.createElement('iframe');
          this.frame.title = options.videoId;
          target.replaceWith(this.frame);
          options.events.onReady();
        }
        destroy() { this.frame.remove(); }
      }};
      window.onYouTubeIframeAPIReady();`
    }));
    await page.goto('/');
    await page.getByRole('searchbox').fill('ocean');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('Waves')).toBeVisible();
    await page.getByText('Next →').click();
    await page.getByText('Reef').click();
    await expect(page.locator('iframe')).toHaveAttribute('title', 'aB3456789_-');
    await expect(page.getByRole('heading', { name: 'Reef' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByText('Back to results').click();
    await expect(page.getByText('Reef')).toBeVisible();
    await page.getByText('← Previous').click();
    await expect(page.getByText('Waves')).toBeVisible();
  });
}

test('loading, failure and retry to empty state', async ({ page }) => {
  let retry = false;
  await page.route('**/api/search?*', async route => {
    if (retry) return route.fulfill({ json: { items: [] } });
    await expect(page.getByText('Searching YouTube…')).toBeVisible();
    retry = true;
    await route.fulfill({ status: 503, json: { detail: 'Quota reached' } });
  });
  await page.goto('/?q=empty');
  await expect(page.getByRole('alert')).toContainText('Quota reached');
  await page.getByText('Try again').click();
  await expect(page.getByText(/No videos found/)).toBeVisible();
});
