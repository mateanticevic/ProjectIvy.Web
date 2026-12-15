import { expense, paged } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

test('shows Created and Modified location badges in the expense Info tab', async ({ page, api }) => {
    api.useScenario(scenarios.expenses.filter(mock => mock.resource !== 'expense'));
    const timestamp = '2026-10-03T08:15:12.123Z';
    const modified = '2026-10-04T10:30:45.456Z';
    await page.route('**/test-api/expense?*', route => route.fulfill({ json: paged({ ...expense, timestamp, modified }) }));
    const lookups: (string | null)[] = [];
    await page.route('**/test-api/tracking/lastLocation*', route => {
        lookups.push(new URL(route.request().url()).searchParams.get('at'));
        return route.fulfill({ json: { tracking: { latitude: 45.81, longitude: 15.98 } } });
    });
    await page.goto('/expenses');
    await api.assertLoaded();
    await page.getByText(expense.comment, { exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Info', exact: true }).click();
    const map = page.getByRole('region', { name: 'Map' });
    for (const [label, time] of [['Created', '08:15:12'], ['Modified', '10:30:45']]) {
        const field = dialog.getByText(label, { exact: true }).locator('..');
        const badge = field.getByRole('button', { name: new RegExp(time) });
        await badge.click();
        await expect(map).toBeInViewport();
        await badge.click();
        await expect(map).toBeHidden();
    }
    expect(lookups).toEqual([timestamp, modified]);
});
