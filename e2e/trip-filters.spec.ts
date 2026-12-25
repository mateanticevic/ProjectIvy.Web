import { test, expect } from './fixtures';
import { scenarios } from './scenarios';
import { country, trip } from './data';

test('country filtering replaces accumulated trips and survives reload', async ({ page, api }) => {
    api.useScenario(scenarios.trips);
    await page.route('**/test-api/country/visited?*countryId=HR', route => route.fulfill({ json: [country] }));
    await page.setViewportSize({ width: 800, height: 900 });
    const other = { ...trip, id: 'other', name: 'Other trip', countries: [] };
    await page.route('**/test-api/trip?*', route => {
        const query = new URL(route.request().url()).searchParams;
        const filtered = query.get('countryId') === country.id;
        const firstPage = query.get('page') === '1';
        const items = filtered ? (firstPage ? [trip] : []) : (firstPage ? [other] : [trip]);
        return route.fulfill({ json: { count: filtered ? 1 : 11, items } });
    });
    await page.goto('/trips');
    await page.getByRole('button', { name: 'Load More' }).click();
    await expect(page.getByText(trip.name)).toBeVisible();
    await expect(page.getByText(other.name)).toBeVisible();
    await page.getByRole('combobox').first().fill(country.name);
    await page.getByRole('option', { name: country.name }).click();
    await expect(page.getByText(other.name)).toHaveCount(0);
    await expect(page.getByText(trip.name)).toBeVisible();
    await page.reload();
    await expect(page.getByText(trip.name)).toBeVisible();
    await page.getByLabel('Remove Croatia').click();
    await expect(page.getByText(other.name)).toBeVisible();
    await expect(page.getByText(trip.name)).toHaveCount(0);
});

test('trip cards count both calendar dates even for short overnight trips', async ({ page, api }) => {
    api.useScenario(scenarios.trips);
    const overnight = { ...trip, timestampStart: '2026-10-31T23:00:00', timestampEnd: '2026-11-01T01:00:00' };
    const sameDay = { ...trip, id: 'day', name: 'Day trip', timestampEnd: trip.timestampStart };
    await page.route('**/test-api/trip?*', route => route.fulfill({ json: { count: 2, items: [overnight, sameDay] } }));
    await page.goto('/trips');
    await expect(page.getByRole('heading', { level: 2, name: /^(Planned|[0-9]{4})$/ })).toHaveText(['2026']);
    await expect(page.locator('.trip-item').first()).toHaveCSS('cursor', 'pointer');
    await expect(page.locator('.trip-item').filter({ hasText: overnight.name })).toContainText(/(October|listopad) · 2 days/i);
    await expect(page.locator('.trip-item').filter({ hasText: sameDay.name }).locator('small')).toHaveText(/ · 1 day$/);
});

test('trip date filters send the selected range and omit cleared dates', async ({ page, api }) => {
    api.useScenario(scenarios.trips);
    await page.route('**/test-api/country/visited?*', route => route.fulfill({ json: [country] }));
    await page.route('**/test-api/trip?*', route => route.fulfill({ json: { count: 1, items: [trip] } }));
    await page.goto('/trips');
    await expect(page.getByText(trip.name)).toBeVisible();
    const from = page.getByLabel('From', { exact: true });
    await expect(from).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    const requests: string[] = [];
    page.on('request', request => {
        if (request.url().includes('/test-api/trip?')) requests.push(request.url());
    });
    await from.pressSequentially('2026-02-30');
    await expect(from).toHaveValue('2026-02-30');
    expect(requests).toEqual([]);

    const changeDate = async (label: string, value: string) => {
        const request = page.waitForRequest('**/test-api/trip?*');
        await page.getByLabel(label, { exact: true }).fill(value);
        return new URL((await request).url()).searchParams;
    };
    expect((await changeDate('From', '2026-10-01')).get('from')).toBe('2026-10-01');
    const range = await changeDate('To', '2026-10-31');
    expect(range.get('from')).toBe('2026-10-01');
    expect(range.get('to')).toBe('2026-10-31');
    expect((await changeDate('From', '')).has('from')).toBe(false);
    expect((await changeDate('To', '')).has('to')).toBe(false);
});

test('trip split button opens the trip and stay forms', async ({ page, api }) => {
    api.useScenario(scenarios.trips);
    await page.goto('/trips');
    await page.getByRole('button', { name: 'New trip' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('New trip')).toBeVisible();
    await expect(dialog.getByPlaceholder('YYYY-MM-DD HH:mm')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'More trip actions' }).click();
    await page.getByText('Add Stay', { exact: true }).click();
    await expect(dialog.getByText('Add Stay', { exact: true })).toBeVisible();
});

test('trip search filters results, survives reload and clears', async ({ page, api }) => {
    api.useScenario(scenarios.trips);
    const term = 'Šibenik + Krka';
    await page.route('**/test-api/country/visited?*', route => route.fulfill({ json: [country] }));
    await page.route('**/test-api/trip?*', route => {
        const query = new URL(route.request().url()).searchParams;
        const items = query.has('search') ? [{ ...trip, name: query.get('search') }] : [trip];
        return route.fulfill({ json: { count: 1, items } });
    });
    await page.goto('/trips');
    const search = page.getByRole('searchbox', { name: 'Search trips' });
    const button = await page.getByRole('button', { name: 'New trip' }).boundingBox();
    expect((await search.boundingBox())!.y).toBeGreaterThan(button!.y + button!.height);
    await search.fill(term);
    await expect(page.getByText(term)).toBeVisible();
    await page.reload();
    await expect(search).toHaveValue(term);
    await expect(page.getByText(term)).toBeVisible();
    await search.clear();
    await expect(page.getByText(trip.name)).toBeVisible();
    expect(new URL(page.url()).searchParams.has('search')).toBe(false);
});

test('trips default to newest first and can be sorted across years by duration', async ({ page, api }) => {
    api.useScenario(scenarios.trips);
    const longer = { ...trip, id: 'long', name: 'Long trip', timestampStart: '2024-01-01', timestampEnd: '2024-02-01' };
    await page.route('**/test-api/trip?*', route => {
        const query = new URL(route.request().url()).searchParams;
        const items = query.get('orderBy') === 'duration' ? [longer, trip] : [trip, longer];
        return route.fulfill({ json: { count: 2, items } });
    });
    await page.goto('/trips');
    const sort = page.getByLabel('Sort by');
    const names = page.locator('.trip-item h5');
    await expect(names).toHaveText([trip.name, longer.name]);
    await sort.selectOption('duration');
    await expect(names).toHaveText([longer.name, trip.name]);
    await expect(page.locator('.trip-item').first()).toContainText('2024');
    await page.reload();
    await expect(sort).toHaveValue('duration');
    await expect(names).toHaveText([longer.name, trip.name]);
    await sort.selectOption('date');
    await expect(names).toHaveText([trip.name, longer.name]);
});
