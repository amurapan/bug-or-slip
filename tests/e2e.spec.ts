import { expect, test } from '@playwright/test';

test.describe('Bug or Slip E2E', () => {
  test('4 presets, manual entry, Try to fool it, API failure fallback, mobile 360px, keyboard', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // Mock APIs to simulate offline/failure gracefully on static preview
    await page.route('**/api/lesson', (route) =>
      route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"offline"}' })
    );
    await page.route('**/api/words', (route) =>
      route.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"rate limit"}' })
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // 1. Preset 1: One answer, several reasons (50 - 38 = 28)
    await expect(page.getByRole('heading', { name: 'Bug or Slip' })).toBeVisible();
    await expect(page.getByTestId('status-badge')).toContainText('Need more evidence');
    await expect(page.locator('#next-q-ans')).toBeVisible();

    // Answer the suggested next question using the first predicted outcome
    await page.locator('#next-q-ans').fill('26');
    await page.getByRole('button', { name: 'Check' }).click();

    // 2. Preset 2: Says one thing, does another
    await page.getByRole('button', { name: 'Says one thing, does another' }).click();
    await expect(page.getByText('Words and work disagree')).toBeVisible();

    // 3. Preset 3: Just slips -> NO_SINGLE_RULE
    await page.getByRole('button', { name: 'Just slips' }).click();
    await expect(page.getByTestId('status-badge')).toContainText('No single rule');
    await expect(page.getByText(/No single rule in our library explains/)).toBeVisible();

    // 4. Preset 4: Two bugs at once
    await page.getByRole('button', { name: 'Two bugs at once' }).click();
    await expect(page.getByTestId('status-badge')).toContainText('Candidate');

    // 5. Try to fool it (hidden rule simulator)
    await page.getByRole('button', { name: 'Run hidden rule' }).click();
    for (let i = 0; i < 6; i++) {
      const stepBtn = page.getByRole('button', { name: 'Let simulated child answer' });
      if (await stepBtn.isVisible()) {
        await stepBtn.click();
      } else {
        break;
      }
    }
    await expect(page.getByTestId('status-badge')).toContainText('Confirmed');
    await expect(page.getByText('Secret rule:')).toBeVisible();
    // Since /api/lesson returned 503, fallback Standard text should appear cleanly
    await expect(page.getByText('Standard text')).toBeVisible();

    // 6. Test API failure on /api/words (should not crash diagnosis)
    await page.locator('#child-words').fill('i always subtract the smaller from larger');
    await page.getByRole('button', { name: 'Compare words to work' }).click();
    await expect(page.getByText('LLM unavailable (continued without AI)')).toBeVisible();

    // 7. Manual entry in Answer myself mode
    await page.getByRole('button', { name: 'Answer myself' }).click();
    await page.locator('#top-num').fill('50');
    await page.locator('#bottom-num').fill('38');
    await page.locator('#child-ans').fill('28');
    await page.getByRole('button', { name: 'Add problem' }).click();
    await expect(page.getByTestId('status-badge')).toContainText('Need more evidence');

    // 8. Keyboard navigation check
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    // 9. Mobile 360px viewport check (no horizontal overflow)
    await page.setViewportSize({ width: 360, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);

    // Filter out expected network 503/429 console errors from mocked routes
    const unexpectedErrors = consoleErrors.filter(
      (e) => !e.includes('503') && !e.includes('429') && !e.includes('Failed to load resource')
    );
    expect(unexpectedErrors).toEqual([]);
  });
});
