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
