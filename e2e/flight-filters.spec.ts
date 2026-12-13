import { flight, paged } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

test('filters flights by airports and departure dates across pages', async ({ api, page }) => {
    const origin = { iata: 'SPU', name: 'Split' };
    const destination = { iata: 'ZAG', name: 'Zagreb' };
    const filters = { originid: origin.iata, destinationid: destination.iata, from: '2026-10-01', to: '2026-10-03T23:59:59.9999999' };
    const filterKeys = Object.keys(filters);
    const filteredFlights = Array.from({ length: 11 }, (_, i) => ({
        ...flight,
        id: `filtered-flight-${i}`,
        airline: { id: 'XX', name: 'Filtered Airline' },
        origin,
        destination,
    }));

    api.useScenario([
        ...scenarios.flights,
        { resource: 'airport', query: { search: 'SPU' }, allowedQuery: ['search', 'pagesize'], body: paged(origin) },
        { resource: 'airport', query: { search: 'ZAG' }, allowedQuery: ['search', 'pagesize'], body: paged(destination) },
        ...[1, 2].map(number => ({
            resource: 'flight',
            query: { ...filters, page: String(number), pagesize: '10' },
            allowedQuery: [...filterKeys, 'page', 'pagesize'],
            body: { count: filteredFlights.length, items: filteredFlights.slice((number - 1) * 10, number * 10) },
        })),
        { resource: 'flight', query: { ...filters, pageall: 'true' }, allowedQuery: [...filterKeys, 'pageall'], body: paged(...filteredFlights) },
        { resource: 'flight/stats', query: filters, allowedQuery: filterKeys, body: { distanceTravelled: 10730 } },
        { resource: 'flight', allowedQuery: [...filterKeys, 'page', 'pagesize', 'pageall'], minimumCalls: 0, body: paged(flight) },
        { resource: 'flight/stats', allowedQuery: filterKeys, minimumCalls: 0, body: { distanceTravelled: 250 } },
    ]);

    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto('/flights');
    const unfilteredFlight = page.getByText('ZAG - SPU', { exact: true });
    await expect(unfilteredFlight).toBeVisible();

    const form = page.getByRole('group', { name: 'Flight filters' });
    await form.getByLabel('Origin', { exact: true }).fill('SPU');
    await form.getByRole('option', { name: 'Split (SPU)' }).click();
    await form.getByLabel('Destination', { exact: true }).fill('ZAG');
    await form.getByRole('option', { name: 'Zagreb (ZAG)' }).click();
    await form.getByLabel('Departure from').fill('2026-10-04');
    await form.getByLabel('Departure to').fill('2026-10-03');
    await expect(form.getByRole('alert')).toHaveText('Departure from must be on or before Departure to.');
    await form.getByLabel('Departure from').click();
    await form.locator('.rdtPicker:visible .rdtDay:not(.rdtOld):not(.rdtNew)').filter({ hasText: /^1$/ }).click();
    await expect(form.getByLabel('Departure from')).toHaveValue('2026-10-01');
    const filteredFlight = page.getByText('SPU - ZAG', { exact: true });
    await expect(filteredFlight).toHaveCount(10);
    await expect(unfilteredFlight).toHaveCount(0);
    await expect(page.getByText('10,730 km', { exact: true })).toBeVisible();
    await expect(page.getByText('Filtered Airline', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Load More' }).click();
    await expect(filteredFlight).toHaveCount(11);
    await expect(page.getByRole('button', { name: 'Load More' })).toHaveCount(0);

    await form.getByLabel('Departure from').clear();
    await expect(unfilteredFlight).toBeVisible();
    await expect(filteredFlight).toHaveCount(0);
    await expect(form.getByLabel('Departure from')).toHaveValue('');
    await api.assertLoaded();
});
