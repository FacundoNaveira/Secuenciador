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

    const floronesBtn = page.getByTestId('toggle-florones');
    await expect(floronesBtn).toHaveAttribute('aria-pressed', 'true');
    await floronesBtn.click();
    await expect(floronesBtn).toHaveAttribute('aria-pressed', 'false');
    await floronesBtn.click();
    await expect(floronesBtn).toHaveAttribute('aria-pressed', 'true');
  });

  test('supports Unity-style WASD/arrow camera flythrough and drag look without PointerLock errors', async ({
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
    await expect(page.getByTestId('camera-controls-hint')).toBeVisible();

    const operatorBtn = page.getByTestId('camera-preset-operator');
    await operatorBtn.click();
    await expect(operatorBtn).toHaveAttribute('aria-pressed', 'true');

    const canvas = page.locator('[data-testid="scene-canvas-wrapper"] canvas');
    if (await canvas.isVisible()) {
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(120);
      await page.keyboard.up('KeyW');
      await expect(operatorBtn).toHaveAttribute('aria-pressed', 'false');

      const box = await canvas.boundingBox();
      if (box) {
        const cx = box.x + box.width * 0.5;
        const cy = box.y + box.height * 0.4;
        await page.mouse.move(cx, cy);
        await page.mouse.down({ button: 'left' });
        await page.mouse.move(cx + 60, cy + 15, { steps: 3 });
        await expect(page.getByTestId('unity-virtual-cursor')).toHaveCount(0);
        await page.mouse.move(cx + 120, cy + 30, { steps: 3 });
        await page.mouse.up({ button: 'left' });
        await expect(page.getByTestId('unity-virtual-cursor')).toHaveCount(0);
      }
    } else {
      await expect(page.getByTestId('webgl-fallback')).toBeVisible();
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('prevents Full On flashbang on real canvas pixels', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');

    const canvas = page.locator('[data-testid="scene-canvas-wrapper"] canvas');
    if (!(await canvas.isVisible())) {
      await expect(page.getByTestId('webgl-fallback')).toBeVisible();
      expect(pageErrors).toEqual([]);
      return;
    }

    const inspectCanvasPixels = async () => {
      const buf = await canvas.screenshot();
      const base64 = buf.toString('base64');
      return page.evaluate(async (b64) => {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Failed to decode canvas PNG'));
          img.src = `data:image/png;base64,${b64}`;
        });

        const w = 64;
        const h = 36;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d');
        if (!ctx) {
          throw new Error('2D context unavailable');
        }
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);

        let whiteCount = 0;
        const buckets = new Set<string>();
        const totalPixels = w * h;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] ?? 0;
          const g = data[i + 1] ?? 0;
          const b = data[i + 2] ?? 0;
          if (r > 245 && g > 245 && b > 245) {
            whiteCount += 1;
          }
          buckets.add(`${r >> 5}-${g >> 5}-${b >> 5}`);
        }

        return {
          whiteRatio: whiteCount / totalPixels,
          uniqueColorBuckets: buckets.size,
        };
      }, base64);
    };

    const initialStats = await inspectCanvasPixels();
    expect(initialStats.whiteRatio).toBeLessThan(0.5);
    expect(initialStats.uniqueColorBuckets).toBeGreaterThanOrEqual(3);

    const fullOnBtn = page.getByTestId('btn-full-on');
    await fullOnBtn.dispatchEvent('pointerdown');
    await page.waitForTimeout(120);
    const fullOnStats = await inspectCanvasPixels();
    expect(fullOnStats.whiteRatio).toBeLessThan(0.5);
    expect(fullOnStats.uniqueColorBuckets).toBeGreaterThanOrEqual(3);

    await fullOnBtn.dispatchEvent('pointerup');
    await page.waitForTimeout(120);
    const afterReleaseStats = await inspectCanvasPixels();
    expect(afterReleaseStats.whiteRatio).toBeLessThan(0.5);
    expect(afterReleaseStats.uniqueColorBuckets).toBeGreaterThanOrEqual(3);

    expect(pageErrors).toEqual([]);
  });
});
