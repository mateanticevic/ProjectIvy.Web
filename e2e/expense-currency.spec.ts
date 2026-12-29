import { test, expect } from './fixtures';
import { currency, expense, paged } from './data';
import { scenarios } from './scenarios';

const usd = { id: 'USD', code: 'USD', name: 'US Dollar', symbol: '$' };

for (const mode of ['create', 'edit']) {
    test(`defaults the parent currency when entering an amount on ${mode}`, async ({ page, api }) => {
        api.useScenario([
            ...scenarios.expenses.map(mock => {
                if (mock.resource === 'currency') return { ...mock, body: [currency, usd] };
                if (mock.resource === 'expense') return { ...mock, body: paged({ ...expense, currency: usd }) };
                return mock;
            }),
            { resource: 'expense/top/description', body: [], allowedQuery: ['description', 'typeid'], minimumCalls: 0 },
        ]);
        await page.goto('/expenses');
        await api.assertLoaded();

        if (mode === 'create') {
            await page.getByRole('button', { name: 'New expense', exact: true }).click();
        } else {
            await page.getByText(expense.comment, { exact: true }).click();
        }

        const dialog = page.getByRole('dialog');
        await dialog.getByRole('tab', { name: 'Currency', exact: true }).click();
        const panel = dialog.getByRole('tabpanel', { name: 'Currency', exact: true });
        const amount = panel.getByRole('spinbutton');
        const parentCurrency = panel.getByRole('combobox');

        await expect(parentCurrency).toHaveValue('');
        await amount.fill('0');
        await expect(parentCurrency).toHaveValue(currency.id);
        await parentCurrency.selectOption(usd.id);
        await amount.fill('12.50');
        await expect(parentCurrency).toHaveValue(usd.id);
    });
}

test('keeps the default currency total visible when toggling spending by currency', async ({ page, api }) => {
    api.useScenario(scenarios.expenses.map(mock => mock.resource === 'expense/sum/bycurrency'
        ? { ...mock, body: [{ key: currency, value: 8 }, { key: usd, value: 5 }] }
        : mock));
    await page.goto('/expenses');
    await api.assertLoaded();

    const total = page.locator('.list-group-item').filter({ hasText: /^Total.*EUR/ });
    const toggle = page.getByText('Spending by currency');
    const breakdown = page.locator('details').filter({ has: toggle }).locator('.list-group-item');
    await expect(toggle).toBeVisible();
    await expect(total).toBeVisible();
    await expect(breakdown.first()).toBeHidden();
    await toggle.click();
    await expect(total).toBeVisible();
    await expect(breakdown).toContainText(['EUR', 'USD']);
    await expect(breakdown.last()).toBeVisible();
    await toggle.click();
    await expect(breakdown.last()).toBeHidden();
    await expect(total).toBeVisible();
});
