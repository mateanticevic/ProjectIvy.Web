import { test, expect } from './fixtures';
import { scenarios } from './scenarios';
import { buildRoute } from '../src/pages/trip-overview/route';
import { trip, expense } from './data';

test('groups trip expenses by type within each currency', async ({ api, page }) => {
    api.useScenario(scenarios.trip);
    const expenses = [
        expense,
        { ...expense, id: '2', amount: 17.5, comment: 'Dinner' },
        { ...expense, id: '3', amount: 70, expenseType: { name: 'Transport' }, comment: 'Train' },
        { ...expense, id: '4', amount: 15, currency: { code: 'USD' }, comment: 'Breakfast' },
    ];
    await page.route('**/test-api/trip/trip-1', route => route.fulfill({ json: { ...trip, expenses, totalSpent: 113 } }));
    await page.route('**/test-api/tracking?*', route => route.fulfill({ json: samples }));
    await page.goto('/trips/trip-1');
    await expect(page.locator('.route-legend')).toHaveText('GroundFlight');
    await expect(page.getByRole('heading', { name: trip.name })).toBeVisible();
    await expect(page.locator('.trip-stats')).toContainText('Beer1 L');
    await expect(page.getByRole('heading', { name: 'Flights' })).toBeVisible();
    await expect(page.getByText('ZAG → SPU')).toBeVisible();
    await expect(page.locator('.timeline')).toHaveCount(0);
    const groups = page.locator('.expense-types');
    await expect(groups.first()).toContainText('Food30%30,00 EUR');
    await expect(groups.last()).toContainText('Food100%15,00 USD');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText('4 expenses ↓').click();
    await expect(page.getByText('Dinner')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for (const [label, resource] of [['Edit cities', 'city'], ['Link expense', 'expense']]) {
        const response = page.waitForResponse(url => new URL(url.url()).pathname === '/test-api/' + resource);
        await page.getByRole('button', { name: label }).click();
        expect((await response).ok()).toBeTruthy();
    }
});

const samples = [6, 7, 10, 11].map(hour => ({
    timestamp: new Date(Date.UTC(2026, 9, 3, hour)).toISOString(), lat: 45, lng: hour,
}));

test('splits a GPS gap across a flight without a solid line underneath', () => {
    const route = buildRoute([...samples].reverse());
    expect(route.map(segment => [segment.flight, segment.path.map(point => point.lng)])).toEqual([
        [false, [6, 7]], [true, [7, 10]], [false, [10, 11]],
    ]);
});

test('only gaps over 100 km between consecutive GPS points count as flights', () => {
    const start = { lat: 0, lng: 0 };
    const middle = { lat: 0, lng: 0.5 };
    const end = { lat: 0, lng: 0.9 };
    expect(buildRoute([start, end])).toEqual([{ flight: true, path: [start, end] }]);
    expect(buildRoute([start, middle, end])).toEqual([{ flight: false, path: [start, middle, end] }]);
    expect(buildRoute([start, { lat: 0, lng: 0.89 }])[0].flight).toBe(false);
    expect(buildRoute([])).toEqual([]);
    expect(buildRoute([start])).toEqual([{ flight: false, path: [start] }]);
});

test('trip actions use white text on primary badges in both themes', async ({ api, page }) => {
    api.useScenario(scenarios.trip);
    const expenses = Array.from({ length: 11 }, (_, i) => ({ ...expense, id: String(i) }));
    await page.route('**/test-api/trip/trip-1', route => route.fulfill({ json: { ...trip, expenses } }));
    await page.goto('/trips/trip-1');
    const actions = page.locator('.trip-action');
    await expect(actions).toHaveCount(4);
    for (const theme of ['light', 'dark']) {
        if (theme === 'dark') await page.getByLabel('Toggle theme', { exact: true }).click();
        await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
        for (const action of await actions.all()) {
            await expect(action).toHaveCSS('color', 'rgb(255, 255, 255)');
            await expect(action).toHaveCSS('background-color', 'rgb(89, 8, 57)');
        }
    }
});

test('hides the Flights card for trips without flights', async ({ api, page }) => {
    api.useScenario(scenarios.trip.map(response => response.resource === 'flight'
        ? { ...response, body: { items: [], count: 0 } }
        : response));
    await page.goto('/trips/trip-1');
    await api.assertLoaded();
    await expect(page.getByRole('heading', { name: 'Route' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Flights' })).toHaveCount(0);
});

test('shows the nine largest spending types and combines the rest into Other', async ({ api, page }) => {
    api.useScenario(scenarios.trip);
    const expenses = Array.from({ length: 12 }, (_, i) => ({
        ...expense, id: String(i), amount: i + 1, expenseType: { name: `Type ${i + 1}` },
    }));
    await page.route('**/test-api/trip/trip-1', route => route.fulfill({ json: { ...trip, expenses } }));
    await page.goto('/trips/trip-1');
    const rows = page.locator('.expense-types > div');
    await expect(rows).toHaveCount(10);
    await expect(rows.first()).toContainText('Type 12');
    await expect(rows.nth(8)).toContainText('Type 4');
    await expect(rows.last()).toContainText('Other8%6,00 EUR');
});
