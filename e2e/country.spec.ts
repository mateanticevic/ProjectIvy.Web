import { test, expect } from './fixtures';
import type { MockResponse } from './scenarios';

const country = { id: 'HR', name: 'Croatia' };
const cities = [
    { id: 'zagreb', name: 'Zagreb', timeZone: 'Europe/Zagreb', lat: 45.81, lng: 15.98 },
    { id: 'split', name: 'Split', timeZone: 'Europe/Zagreb', lat: 43.51, lng: 16.44 },
    { id: 'unknown', name: 'Unknown', timeZone: null, lat: null, lng: null },
];
const mocks: MockResponse[] = [
    { resource: 'country/hr', body: country, allowedQuery: [] },
    { resource: 'country/hr/city', body: { count: cities.length, items: cities }, query: { pageall: 'true' }, allowedQuery: ['pageall'] },
    { resource: 'city/visited', body: [cities[0], { id: 'vienna', name: 'Vienna' }], allowedQuery: [] },
];

test('links country flags to a table of all country cities', async ({ page, api }) => {
    api.useScenario([
        { resource: 'country', body: { count: 1, items: [country] }, allowedQuery: ['pageall'] },
        { resource: 'country/visited', body: [], allowedQuery: [] },
        ...mocks,
    ]);
    await page.goto('/countries');
    const link = page.getByRole('link', { name: 'Croatia', exact: true });
    await expect(link.locator('.flag-icon-hr')).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/country\/HR$/);
    await expect(page.getByRole('heading', { name: 'Croatia', exact: true })).toBeVisible();
    const map = page.getByRole('region', { name: 'Map' });
    await expect(map).toBeVisible();
    await expect(map).toHaveAttribute('data-fitted-bounds', JSON.stringify({ south: 42, west: 13, north: 47, east: 19 }));
    await expect(map).toHaveAttribute('data-selected');
    expect(JSON.parse((await map.getAttribute('data-selected'))!)).toMatchObject({ strokeColor: '#0759bc', fillOpacity: 0 });
    await expect(map).toHaveAttribute('data-neighbor', 'null');
    await expect(map).not.toHaveAttribute('data-pin');
    const table = page.getByRole('table', { name: 'Cities', exact: true });
    await expect(table.locator('tbody tr')).toHaveCount(3);
    await expect(table.locator('tbody tr td:first-child')).toHaveText(['Split', 'Unknown', 'Zagreb']);
    await expect(table.getByRole('row', { name: 'Split Europe/Zagreb', exact: true })).toBeVisible();
    await expect(table.getByRole('row', { name: 'Unknown —', exact: true })).toBeVisible();
    await expect(table.getByRole('columnheader', { name: 'Visited', exact: true })).toBeVisible();
    await expect(table.getByRole('img', { name: 'Visited', exact: true })).toHaveCount(1);
    await expect(table.getByRole('row', { name: 'Zagreb Europe/Zagreb Visited', exact: true }).getByRole('img', { name: 'Visited', exact: true })).toBeVisible();
    await expect(table.getByRole('row', { name: 'Split Europe/Zagreb', exact: true }).getByRole('img')).toHaveCount(0);
    await api.assertLoaded();
});

test('filters cities by visited status and restores the full list', async ({ page, api }) => {
    api.useScenario(mocks);
    await page.goto('/country/HR');
    const filter = page.getByRole('checkbox', { name: 'Only visited' });
    const names = page.getByRole('table', { name: 'Cities' }).locator('tbody td:first-child');
    await expect(filter).not.toBeChecked();
    await expect(names).toHaveText(['Split', 'Unknown', 'Zagreb']);
    await filter.check();
    await expect(names).toHaveText(['Zagreb']);
    await filter.uncheck();
    await expect(names).toHaveText(['Split', 'Unknown', 'Zagreb']);
    await api.assertLoaded();
});

test('combines city name search with the visited filter', async ({ page, api }) => {
    api.useScenario(mocks);
    await page.goto('/country/HR');
    const search = page.getByRole('searchbox', { name: 'Search by city name' });
    const filter = page.getByRole('checkbox', { name: 'Only visited' });
    const names = page.getByRole('table', { name: 'Cities' }).locator('tbody td:first-child');
    await search.fill(' pLi ');
    await expect(names).toHaveText(['Split']);
    await filter.check();
    await expect(page.getByText('No visited cities found.')).toBeVisible();
    await search.clear();
    await expect(names).toHaveText(['Zagreb']);
    await filter.uncheck();
    await expect(names).toHaveText(['Split', 'Unknown', 'Zagreb']);
    await api.assertLoaded();
});

test('keeps the filter available when no cities have been visited', async ({ page, api }) => {
    api.useScenario(mocks.map(mock => mock.resource === 'city/visited' ? { ...mock, body: [] } : mock));
    await page.goto('/country/HR');
    const filter = page.getByRole('checkbox', { name: 'Only visited' });
    await filter.check();
    await expect(page.getByText('No visited cities found.')).toBeVisible();
    await filter.uncheck();
    await expect(page.getByRole('table', { name: 'Cities' })).toBeVisible();
    await api.assertLoaded();
});

test('opens country cities directly on mobile', async ({ page, api }) => {
    api.useScenario(mocks);
    await page.addInitScript(() => localStorage.setItem('disableBoundaries', 'true'));
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/country/HR');
    const map = page.getByRole('region', { name: 'Map' });
    await expect(map).toHaveAttribute('data-fitted-bounds');
    await expect(map).not.toHaveAttribute('data-selected');
    await expect(map).not.toHaveAttribute('data-pin');
    await expect(page.getByRole('table', { name: 'Cities', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await api.assertLoaded();
});

test('shows an empty country cities state', async ({ page, api }) => {
    api.useScenario(mocks.map(mock => mock.resource.endsWith('/city') ? { ...mock, body: { count: 0, items: [] } } : mock));
    await page.goto('/country/HR');
    await expect(page.getByRole('heading', { name: 'Croatia', exact: true })).toBeVisible();
    await expect(page.getByText('No cities found.', { exact: true })).toBeVisible();
    await api.assertLoaded();
});

test('shows loading until cities finish loading', async ({ page, api }) => {
    api.useScenario(mocks);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/test-api/country/HR/city?*', async route => {
        await gate;
        await route.fallback();
    });
    await page.goto('/country/HR');
    await expect(page.getByRole('status')).toContainText('Loading cities…');
    release();
    await expect(page.getByRole('table', { name: 'Cities', exact: true })).toBeVisible();
    await api.assertLoaded();
});

test('shows an error when country cities cannot be loaded', async ({ page, api }) => {
    api.useScenario(mocks.filter(mock => !mock.resource.endsWith('/city')));
    await page.route('**/test-api/country/HR/city?*', route => route.fulfill({ status: 500, body: 'Failed' }));
    await page.goto('/country/HR');
    await expect(page.getByRole('alert')).toHaveText('Unable to load country cities. Please try again later.');
    await expect(page.getByRole('table')).toHaveCount(0);
    await api.assertLoaded();
});

test('waits for visited cities before showing checkmarks', async ({ page, api }) => {
    api.useScenario(mocks);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/test-api/city/visited', async route => {
        await gate;
        await route.fallback();
    });
    await page.goto('/country/HR');
    await expect(page.getByRole('status')).toContainText('Loading cities…');
    await expect(page.getByRole('table')).toHaveCount(0);
    release();
    await expect(page.getByRole('table').getByRole('img', { name: 'Visited', exact: true })).toHaveCount(1);
    await api.assertLoaded();
});

test('shows an error when visited cities cannot be loaded', async ({ page, api }) => {
    api.useScenario(mocks.filter(mock => mock.resource !== 'city/visited'));
    await page.route('**/test-api/city/visited', route => route.fulfill({ status: 500, body: 'Failed' }));
    await page.goto('/country/HR');
    await expect(page.getByRole('alert')).toHaveText('Unable to load country cities. Please try again later.');
    await expect(page.getByRole('table')).toHaveCount(0);
    await api.assertLoaded();
});
