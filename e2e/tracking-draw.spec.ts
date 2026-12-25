import { test, expect } from './fixtures';
import { scenarios } from './scenarios';
import { tracking } from './data';

test('empty tracking leaves existing layers intact and allows another draw', async ({ page, api }) => {
    api.useScenario(scenarios.tracking);
    let empty = false;
    await page.route('**/test-api/tracking?*', route => route.fulfill({ json: empty ? [] : [tracking] }));
    await page.goto('/tracking');
    await api.assertLoaded();
    const draw = page.getByRole('button', { name: 'Draw', exact: true });
    const layers = page.locator('button[aria-controls^="polyline-layer-"]');
    await draw.click();
    await expect(layers).toHaveCount(1);

    empty = true;
    await draw.click();
    await expect(page.locator('.toast-body')).toHaveText('No tracking data found for the selected dates.');
    await expect(layers).toHaveCount(1);
    await expect(draw).toBeEnabled();

    empty = false;
    await draw.click();
    await expect(layers).toHaveCount(2);
});

test('all years draws available days and only reports an entirely empty result', async ({ page, api }) => {
    api.useScenario(scenarios.tracking);
    await page.clock.setFixedTime(new Date('2027-10-03T12:00:00+02:00'));
    let empty = false;
    let requests = 0;
    await page.route('**/test-api/tracking?*', route => {
        requests++;
        const from = new URL(route.request().url()).searchParams.get('from');
        return route.fulfill({ json: !empty && from?.startsWith('2026') ? [tracking] : [] });
    });
    await page.goto('/tracking');
    await api.assertLoaded();
    await page.getByLabel('All years on this date').check();
    const draw = page.getByRole('button', { name: 'Draw', exact: true });
    await draw.click();
    await expect(page.locator('button[aria-controls^="polyline-layer-"]')).toHaveCount(1);
    await expect(page.locator('.toast')).toBeHidden();
    expect(requests).toBe(2);

    empty = true;
    await draw.click();
    await expect(page.locator('.toast-body')).toHaveText('No tracking data found for the selected dates.');
    expect(requests).toBe(4);
    await expect(draw).toBeEnabled();
});

test('failed tracking requests remain distinct from empty results', async ({ page, api }) => {
    api.useScenario(scenarios.tracking);
    await page.route('**/test-api/tracking?*', route => route.fulfill({ status: 500 }));
    await page.goto('/tracking');
    await api.assertLoaded();
    const draw = page.getByRole('button', { name: 'Draw', exact: true });
    await draw.click();
    await expect(page.locator('.toast-body')).toHaveText('Could not load tracking data.');
    await expect(draw).toBeEnabled();
});

test('delete rectangle confirms unique timestamps and preserves outside points', async ({ page, api }) => {
    api.useScenario(scenarios.tracking);
    const points = [10, 15, 30].map((longitude, index) => ({
        ...tracking, longitude, timestamp: new Date(Date.parse(tracking.timestamp) + index * 1000).toISOString(),
    }));
    const requests: number[][] = [];
    await page.route('**/test-api/tracking?*', route => route.fulfill({ json: points }));
    await page.route('**/test-api/tracking', route => {
        expect(route.request().method()).toBe('DELETE');
        requests.push(route.request().postDataJSON());
        return route.fulfill({ status: 200 });
    });
    await page.goto('/tracking');
    await api.assertLoaded();
    const draw = page.getByRole('button', { name: 'Draw', exact: true });
    await draw.click();
    await draw.click();
    const layers = page.locator('button[aria-controls^="polyline-layer-"]');
    await expect(layers).toHaveCount(2);
    await page.locator('label[for="map-mode-delete"]').click();
    const canvas = page.getByLabel('Select tracking points');
    const select = async (x: number) => {
        await canvas.dragTo(canvas, { sourcePosition: { x, y: 500 }, targetPosition: { x: 50, y: 400 } });
    };
    await select(200);
    await expect(page.getByText('2 selected', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await select(200);
    expect(requests).toEqual([]);
    const confirm = page.getByRole('button', { name: 'Confirm delete' });
    await confirm.click();
    await expect(confirm).toBeHidden();
    expect(requests).toEqual([points.slice(0, 2).map(point => Date.parse(point.timestamp))]);
    await select(350);
    await expect(page.getByText('1 selected', { exact: true })).toBeVisible();
    await confirm.click();
    await expect(layers).toHaveCount(0);
});

test('Show trackings shares delete dots and leaves map gestures enabled', async ({ page, api }) => {
    api.useScenario(scenarios.tracking);
    await page.route('**/test-api/tracking?*', route => route.fulfill({ json: [tracking] }));
    await page.goto('/tracking');
    await api.assertLoaded();
    await page.getByRole('button', { name: 'Draw', exact: true }).click();
    await page.locator('button[aria-controls^="polyline-layer-"]').click();
    const toggle = page.locator('.form-check').filter({ hasText: 'Show trackings' }).locator('input');
    await toggle.check();
    const dots = page.getByLabel('Tracking points', { exact: true });
    await expect(dots).toHaveCSS('pointer-events', 'none');
    const pixel = (canvas: HTMLCanvasElement) => Array.from(canvas.getContext('2d')!.getImageData(160, 442, 1, 1).data);
    await expect.poll(() => dots.evaluate(pixel)).toEqual([33, 37, 41, 255]);
    await page.locator('label[for="map-mode-delete"]').click();
    await expect(dots).toHaveCount(0);
    await expect.poll(() => page.getByLabel('Select tracking points').evaluate(pixel)).toEqual([33, 37, 41, 255]);
    await page.locator('label[for="map-mode-drag"]').click();
    await expect(dots).toBeVisible();
    await toggle.uncheck();
    await expect(dots).toHaveCount(0);
});

test('clicking a tracking line shows the local day nearest the click', async ({ page, api }) => {
    api.useScenario(scenarios.tracking);
    let timestamp = '2026-10-03T11:00:00Z';
    await page.route('**/test-api/tracking?*', route => route.fulfill({ json: [
        tracking, { ...tracking, longitude: 16, timestamp },
    ] }));
    await page.goto('/tracking');
    await api.assertLoaded();
    const draw = page.getByRole('button', { name: 'Draw', exact: true });
    const lines = page.getByRole('button', { name: 'Polyline', exact: true });
    await draw.click();
    await expect(lines).toHaveCount(1);
    timestamp = '2026-10-03T23:00:00Z';
    await draw.click();
    await expect(lines).toHaveCount(2);
    const popup = page.getByRole('region', { name: 'Map' }).getByRole('dialog');
    await lines.first().click();
    await expect(popup).toHaveText(/, 3 .* 2026/);
    await lines.last().click();
    await expect(popup).toHaveText(/, 4 .* 2026/);
    await page.locator('label[for="map-mode-drop"]').click();
    await expect(popup).toBeHidden();
});
