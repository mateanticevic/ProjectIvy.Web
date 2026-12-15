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
