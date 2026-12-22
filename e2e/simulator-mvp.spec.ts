import { expect, test } from '@playwright/test';

test.describe('Simulador 3D Club Fortin Barracas — Fase 1 MVP', () => {
  test('loads cleanly without console/page errors and displays HUD & header', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');

    await expect(page.getByTestId('app-header')).toBeVisible();
    await expect(page.getByTestId('sequencer-hud')).toBeVisible();
    await expect(page.getByTestId('binary-mask-display')).toHaveText(/^[01]{4}$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('supports Freeze zone (<50), 80ms max speed, Blackout > Full On priority, patterns and cameras', async ({
    page,
  }) => {
    await page.goto('/');

    const slider = page.getByTestId('pot-speed-slider');
    const speedBadge = page.getByTestId('speed-status-badge');
    const maskDisplay = page.getByTestId('binary-mask-display');

    // 1. Freeze zone (ADC = 10)
    await slider.fill('10');
    await expect(speedBadge).toContainText('FREEZE');
    const frozenMask = await maskDisplay.textContent();
    await page.waitForTimeout(300);
    await expect(maskDisplay).toHaveText(frozenMask ?? '0001');

    // 2. Max speed (ADC = 1023 -> 80 ms) and verify steps advance
    await slider.fill('1023');
    await expect(speedBadge).toContainText('80 ms');
    const initialMask = await maskDisplay.textContent();
    await expect
      .poll(async () => maskDisplay.textContent(), { timeout: 1500 })
      .not.toBe(initialMask);

    // 3. Blackout -> 0000, momentary Full On overrides to 1111, releasing returns to 0000
    const blackoutBtn = page.getByTestId('btn-blackout');
    await blackoutBtn.click();
    await expect(blackoutBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(maskDisplay).toHaveText('0000');

    const fullOnBtn = page.getByTestId('btn-full-on');
    await fullOnBtn.dispatchEvent('pointerdown');
    await expect(maskDisplay).toHaveText('1111');
    await fullOnBtn.dispatchEvent('pointerup');
    await expect(maskDisplay).toHaveText('0000');

    // Turn off blackout
    await blackoutBtn.click();
    await expect(blackoutBtn).toHaveAttribute('aria-pressed', 'false');

    // 4. Cycle all 3 patterns
    const patternBtn = page.getByTestId('btn-cycle-pattern');
    await expect(patternBtn).toContainText('Giro Normal');
    await patternBtn.click();
    await expect(patternBtn).toContainText('Giro Invertido');
    await patternBtn.click();
    await expect(patternBtn).toContainText('Rebote');
    await patternBtn.click();
    await expect(patternBtn).toContainText('Giro Normal');

    // 5. Camera presets & work lights toggle
    await page.getByTestId('camera-preset-operator').click();
    await expect(page.getByTestId('camera-preset-operator')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await page.getByTestId('camera-preset-top').click();
    await expect(page.getByTestId('camera-preset-top')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await page.getByTestId('camera-preset-front').click();
    await expect(page.getByTestId('camera-preset-front')).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    const workLightsBtn = page.getByTestId('toggle-work-lights');
    await workLightsBtn.click();
    await expect(workLightsBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
