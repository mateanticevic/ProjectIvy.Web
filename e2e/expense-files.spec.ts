import { expense } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

test('links one expense file and deletes the remaining upload', async ({ page, api }) => {
    api.useScenario(scenarios.expenses.map(mock => mock.resource === 'common/expensefiletype'
        ? { ...mock, body: [{ id: 'receipt', name: 'Receipt' }] }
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

    const filesPath = `**/test-api/expense/${expense.id}/file`;
    await page.route(`${filesPath}/file-1`, route => route.fulfill({ status: 200 }));
    await page.route(filesPath, route => route.fulfill({ json: [{
        file: { id: 'file-1', size: 7, created: expense.date, type: { id: 'pdf', name: 'PDF' } },
        type: { id: 'receipt', name: 'Receipt' },
        name: 'Lunch',
    }] }));
    await dialog.getByPlaceholder('Name').first().fill('Lunch');
    await dialog.getByRole('button', { name: 'Link', exact: true }).first().click();
    const linked = dialog.getByRole('row').filter({ hasText: 'Receipt (Lunch)' });
    await expect(linked.getByRole('button', { name: 'Download' })).toBeVisible();
    await expect(dialog.getByText('application/pdf')).toHaveCount(1);

    const methods: string[] = [];
    await page.route('**/test-api/file/file-2', route => {
        methods.push(route.request().method());
        return route.fulfill({ status: methods.length === 1 ? 500 : 200 });
    });
    const pending = dialog.getByRole('row').filter({ hasText: 'invoice.pdf' });
    await pending.getByRole('button', { name: 'Delete' }).click();
    await expect(pending.getByRole('alert')).toContainText('Could not delete');
    await pending.getByRole('button', { name: 'Delete' }).click();
    await expect(pending).toHaveCount(0);
    expect(methods).toEqual(['DELETE', 'DELETE']);
    await expect(linked).toBeVisible();
    await expect(linked.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});
