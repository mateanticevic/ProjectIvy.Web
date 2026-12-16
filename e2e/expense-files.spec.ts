import { expense } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

test('adds expense files through the file picker and drag and drop', async ({ page, api }) => {
    api.useScenario(scenarios.expenses.map(mock => mock.resource === 'common/expensefiletype'
        ? { ...mock, body: [{ id: 1, name: 'Receipt' }] }
        : mock));
    let uploads = 0;
    await page.route('**/test-api/file?*', route => route.fulfill({ json: `file-${++uploads}` }));
    await page.goto('/expenses');
    await api.assertLoaded();
    await page.getByText(expense.comment, { exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Files' }).click();

    const receipt = { name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('receipt') };
    const chooser = page.waitForEvent('filechooser');
    await dialog.getByRole('button', { name: 'Choose files' }).click();
    await (await chooser).setFiles(receipt);
    await expect(dialog.getByText('application/pdf')).toBeVisible();

    await dialog.getByText('Drag and drop files here').drop({ files: { ...receipt, name: 'invoice.pdf' } });
    await expect(dialog.getByText('application/pdf')).toHaveCount(2);
    expect(uploads).toBe(2);
});
