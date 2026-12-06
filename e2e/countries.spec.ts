import { test, expect } from './fixtures';
import { scenarios, type MockResponse } from './scenarios';

const countries = [
    { id: 'HR', name: 'Croatia' },
    { id: 'AT', name: 'Austria' },
    { id: 'GB', name: 'United Kingdom of Great Britain and Northern Ireland' },
    { id: 'FR', name: 'France' },
    { id: 'DE', name: 'Germany' },
    { id: 'IT', name: 'Italy' },
    { id: 'ES', name: 'Spain' },
    { id: 'PT', name: 'Portugal' },
    { id: 'SI', name: 'Slovenia' },
    { id: 'CH', name: 'Switzerland' },
    { id: 'BE', name: 'Belgium' },
];

const mocks: MockResponse[] = [
    { resource: 'country', body: { count: countries.length, items: countries }, query: { pageall: 'true' }, allowedQuery: ['pageall'] },
    { resource: 'country/visited', body: [countries[0], countries[3]], allowedQuery: [] },
];

test('Travel navigation opens the alphabetical country grid with visited flags', async ({ page, api }) => {
    api.useScenario([...scenarios.journal, ...mocks]);
    await page.goto('/journal');
    const travel = page.getByRole('region', { name: 'Travel', exact: true });
    const link = travel.getByRole('link', { name: 'Countries', exact: true });
    await link.click();
    await expect(page).toHaveURL(/\/countries$/);
    await expect(link).toHaveAttribute('aria-current', 'page');
    const items = page.locator('.countries-grid > li');
    await expect(items).toHaveText(countries.map(country => country.name).sort((a, b) => a.localeCompare(b)));
    for (const country of countries) {
        const item = items.filter({ has: page.getByText(country.name, { exact: true }) });
        await expect(item.locator(`.flag-icon-${country.id.toLowerCase()}`)).toBeVisible();
        await expect(item.getByRole('img', { name: 'Visited', exact: true })).toHaveCount(['HR', 'FR'].includes(country.id) ? 1 : 0);
    }
    await api.assertLoaded();
});

for (const theme of ['light', 'dark']) {
    test(`country grid responds to screen sizes in ${theme} theme`, async ({ page, api }) => {
        api.useScenario(mocks);
        await page.addInitScript(value => localStorage.setItem('theme', value), theme);
        await page.goto('/countries');
        await expect(page.locator('.countries-grid > li')).toHaveCount(countries.length);
        for (const [width, columns] of [[320, 2], [575, 2], [576, 4], [767, 4], [768, 6], [1199, 6], [1200, 8], [1399, 8], [1400, 10], [1920, 10]]) {
            await page.setViewportSize({ width, height: 1000 });
            await expect.poll(() => page.locator('.countries-grid').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length)).toBe(columns);
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        }
        await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
        await expect(page.getByRole('img', { name: 'Visited', exact: true })).toHaveCount(2);
        const flag = page.locator('.countries-grid > li').filter({ hasText: 'Croatia' }).locator('.countries-flag');
        const flagBox = await flag.boundingBox();
        const checkBox = await flag.getByRole('img', { name: 'Visited', exact: true }).boundingBox();
        expect(Math.abs(checkBox!.x + checkBox!.width / 2 - flagBox!.x - flagBox!.width)).toBeLessThan(2);
        expect(Math.abs(checkBox!.y + checkBox!.height / 2 - flagBox!.y)).toBeLessThan(2);
        await page.screenshot({ path: `test-results/countries-${theme}.png`, fullPage: true });
        await api.assertLoaded();
    });
}

test('waits for visited countries before showing the grid', async ({ page, api }) => {
    api.useScenario(mocks);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/test-api/country/visited*', async route => {
        await gate;
        await route.fallback();
    });
    await page.goto('/countries');
    await expect(page.getByRole('status')).toHaveText(' Loading countries…');
    await expect(page.locator('.countries-grid')).toHaveCount(0);
    release();
    await expect(page.locator('.countries-grid > li')).toHaveCount(countries.length);
    await expect(page.getByRole('status')).toHaveCount(0);
    await api.assertLoaded();
});

test('shows an empty state when no countries are returned', async ({ page, api }) => {
    api.useScenario(mocks.map(mock => ({ ...mock, body: mock.resource === 'country' ? { count: 0, items: [] } : [] })));
    await page.goto('/countries');
    await expect(page.getByText('No countries found.', { exact: true })).toBeVisible();
    await expect(page.locator('.countries-grid')).toHaveCount(0);
    await api.assertLoaded();
});

for (const resource of ['country', 'country/visited']) {
    test(`shows an error when ${resource} fails`, async ({ page, api }) => {
        api.useScenario(mocks.filter(mock => mock.resource !== resource));
        await page.route(`**/test-api/${resource}?*`, route => route.fulfill({ status: 500, body: 'Failed' }));
        await page.goto('/countries');
        await expect(page.getByRole('alert')).toHaveText('Unable to load countries. Please try again later.');
        await expect(page.locator('.countries-grid')).toHaveCount(0);
        await api.assertLoaded();
    });
}
