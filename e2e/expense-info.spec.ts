import { expense, paged } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

test('opens the expense location from the card and the Info tab', async ({ page, api }) => {
    api.useScenario(scenarios.expenses.filter(mock => mock.resource !== 'expense'));
    const exactTime = '2026-10-03T07:12:34.789Z';
    const timestamp = '2026-10-03T08:15:12.123Z';
    const modified = '2026-10-04T10:30:45.456Z';
    await page.route('**/test-api/expense?*', route => route.fulfill({ json: paged({ ...expense, exactTime, timestamp, modified }) }));
    const lookups: (string | null)[] = [];
    await page.route('**/test-api/tracking/lastLocation*', route => {
        lookups.push(new URL(route.request().url()).searchParams.get('at'));
        const at = lookups.at(-1);
        return route.fulfill({ json: {
            tracking: { latitude: 45.81, longitude: 15.98 },
            city: { name: 'Zagreb' },
            location: at === exactTime ? { name: 'Market' } : null,
            flight: at === modified ? { origin: { iata: 'ZAG' }, destination: { iata: 'LHR' } } : null,
        } });
    });
    await page.goto('/expenses');
    await api.assertLoaded();
    const marker = page.getByRole('button', { name: /Show location at .*07:12:34 UTC/ });
    const map = page.getByRole('region', { name: 'Map' });
    const iconColor = await page.locator('.expense-item-flags').evaluate(element => getComputedStyle(element).color);
    await expect(marker).toHaveCSS('color', iconColor);
    await marker.hover();
    await expect(marker).toHaveCSS('color', iconColor);
    await marker.click();
    await expect(map).toBeInViewport();
    await expect(page.locator('.popover').getByText('Market', { exact: true })).toBeVisible();
    await expect(page.locator('.popover time')).toHaveText(/^3 .+ 2026 07:12:34 UTC$/);
    await map.click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await marker.click();
    await expect(map).toBeHidden();

    await page.getByText(expense.comment, { exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Info', exact: true }).click();
    for (const [label, time] of [['Created', '08:15:12'], ['Modified', '10:30:45']]) {
        const field = dialog.getByText(label, { exact: true }).locator('..');
        const badge = field.getByRole('button', { name: new RegExp(time) });
        await badge.click();
        await expect(map).toBeInViewport();
        await expect(page.locator('.popover')).toHaveText(label === 'Created' ? 'Zagreb' : 'ZAG → LHR');
        await expect(page.locator('.popover time')).toHaveCount(0);
        await badge.click();
        await expect(map).toBeHidden();
    }
    expect(lookups).toEqual([exactTime, timestamp, modified]);
});

test('hides the expense marker when only the creation timestamp is available', async ({ page, api }) => {
    api.useScenario(scenarios.expenses.filter(mock => mock.resource !== 'expense'));
    await page.route('**/test-api/expense?*', route => route.fulfill({
        json: paged({ ...expense, timestamp: '2026-10-03T08:15:12.123Z' })
    }));
    await page.goto('/expenses');
    await api.assertLoaded();
    await expect(page.locator('.expense-item-flags')).toBeVisible();
    await expect(page.getByRole('button', { name: /Show location at/ })).toHaveCount(0);
});

for (const clear of [false, true]) {
    test(`saves an expense with ${clear ? 'a cleared' : 'an edited'} exact time`, async ({ page, api }) => {
        api.useScenario([
            ...scenarios.expenses.filter(mock => mock.resource !== 'expense'),
            { resource: 'expense/top/description', body: [], allowedQuery: ['description', 'typeid'], minimumCalls: 0 },
        ]);
        const item = { ...expense, exactTime: '2026-10-03T08:15:12Z' };
        await page.route('**/test-api/expense?*', route => route.fulfill({ json: paged(item) }));
        await page.route(`**/test-api/expense/${expense.id}`, route => route.fulfill({ json: true }));
        await page.goto('/expenses');
        await api.assertLoaded();
        await page.getByText(expense.comment, { exact: true }).click();
        const dialog = page.getByRole('dialog');
        const input = dialog.getByLabel('Exact time (UTC)');
        await expect(input).toHaveValue('2026-10-03 08:15:12');
        if (clear) {
            await dialog.getByRole('button', { name: 'Clear exact time' }).click();
            await expect(input).toHaveValue('');
        } else {
            await input.fill('2026-10-04 11:22:33');
            await input.press('Tab');
        }
        const saved = page.waitForRequest(request => request.method() === 'PUT');
        await dialog.getByRole('button', { name: 'Save', exact: true }).click();
        expect((await saved).postDataJSON().exactTime).toBe(clear ? null : '2026-10-04T11:22:33.000Z');
    });
}
