import { test, expect } from './fixtures';
import { scenarios } from './scenarios';

test('card options cover the transaction toggle', async ({ page, api }) => {
    const cards = Array.from({ length: 10 }, (_, id) => ({ id: String(id), name: 'Card ' + id }));
    api.useScenario(scenarios.expenses.map(mock => mock.resource === 'card' ? { ...mock, body: cards } : mock));
    await page.goto('/expenses');
    await api.assertLoaded();
    await page.getByText('More filters', { exact: true }).click();
    const card = page.getByText('Card', { exact: true }).locator('..').getByRole('combobox');
    await card.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await card.click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect.poll(() => page.locator('label[for="has-transactions-all"]').evaluate(label => {
        const rect = label.getBoundingClientRect();
        return !!document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('[role="listbox"]');
    }), { timeout: 2000 }).toBe(true);
});
