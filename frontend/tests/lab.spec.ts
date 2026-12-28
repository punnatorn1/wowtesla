import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('lab does not accept files in a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/lab');
  await expect(page.getByText(/Use a desktop browser/)).toBeVisible();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
});

for (const extension of ['ivf', 'webm']) {
  test('render local ' + extension + ' and sample Chromium on Linux', async ({ browser, page }, info) => {
    const file = info.outputPath('test.' + extension);
    execFileSync('ffmpeg', [
      '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30',
      ...(extension === 'webm' ? ['-f', 'lavfi', '-i', 'sine=frequency=440', '-c:a', 'libopus'] : []),
      '-t', '5', '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-threads', '2', file
    ]);
    await page.goto('/lab');
    await page.locator('input[type=file]').setInputFiles(file);
    const cdp = await browser.newBrowserCDPSession();
    async function sample() {
      const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
      let rss = 0;
      for (const { id } of processInfo) {
        if (process.platform !== 'linux') break;
        try {
          const status = readFileSync('/proc/' + id + '/status', 'utf8');
          rss += Number(status.match(/VmRSS:\s+(\d+)/)?.[1] ?? 0);
        } catch { /* A short-lived browser process can exit between samples. */ }
      }
      return { cpu: processInfo.reduce((sum, p) => sum + p.cpuTime, 0), rss };
    }
    const before = await sample();
    const start = performance.now();
    await page.getByRole('button', { name: 'Play' }).click();
    await expect(page.getByText('640 × 360')).toBeVisible();
    let peak = before.rss;
    for (let i = 0; i < 8; i++) {
      await new Promise(resolve => setTimeout(resolve, 500));
      peak = Math.max(peak, (await sample()).rss);
    }
    await expect(page.getByRole('status')).toHaveText('Playback complete.', { timeout: 10000 });
    const after = await sample();
    const elapsed = (performance.now() - start) / 1000;
    const metrics = await page.locator('dd').allTextContents();
    expect(Number(metrics[1])).toBeGreaterThan(0);
    expect(Number(metrics[2])).toBeGreaterThan(0);
    if (extension === 'webm') expect(metrics[3]).toMatch(/ms$/);
    console.log({ extension, metrics, cpuPercent: 100 * (after.cpu - before.cpu) / elapsed,
      sampledRssMiB: peak ? peak / 1024 : undefined });
    await cdp.detach();
  });
}
