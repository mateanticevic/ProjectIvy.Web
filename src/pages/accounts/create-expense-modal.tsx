import React, { useEffect, useState } from 'react';
import moment from 'moment';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import AsyncCreatableSelect from 'react-select/async-creatable';

import api from 'api/main';
import { components } from 'types/ivy-types';
import { formatAmount } from 'utils/format-helper';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';
import { vendorLoader } from 'utils/select-loaders';

type VendorOption = { value: string; label: string; __isNew__?: boolean };

interface Props {
    transaction: components['schemas']['TransactionWithAccount'];
    onClose: () => void;
    onCreated: (expenseId: string) => void;
}

const CreateExpenseModal = ({ transaction, onClose, onCreated }: Props) => {
    const [types, setTypes] = useState<components['schemas']['ExpenseType'][]>([]);
    const [paymentTypes, setPaymentTypes] = useState<components['schemas']['PaymentType'][]>([]);
    const [expenseTypeId, setExpenseTypeId] = useState('');
    const [vendor, setVendor] = useState<VendorOption | null>(null);
    const [paymentTypeId, setPaymentTypeId] = useState('');
    const [comment, setComment] = useState(transaction.description ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const styles = useReactSelectStyles<VendorOption, false>();
    const date = moment(transaction.created).format('YYYY-MM-DD');
    const currency = transaction.account?.currency;
    const amount = Math.abs(transaction.amount!);

    useEffect(() => {
        Promise.all([api.expenseType.get(), api.common.getPaymentTypes()])
            .then(([expenseTypes, payments]) => {
                setTypes(expenseTypes);
                setPaymentTypes(payments);
            })
            .catch(() => setError('Could not load expense or payment types.'));
    }, []);

    const createExpense = async () => {
        if (!transaction.id || !currency?.id || !expenseTypeId || !paymentTypeId || saving) return;
        setSaving(true);
        setError('');
        try {
            const expenseId = await api.expense.post({
                date,
                datePaid: date,
                currencyId: currency.id,
                amount,
                comment,
                expenseTypeId,
                paymentTypeId,
                vendorId: vendor?.__isNew__ ? undefined : vendor?.value,
                vendorName: vendor?.__isNew__ ? vendor.label : undefined,
                transactionIds: [transaction.id],
            });
            onCreated(expenseId);
        } catch {
            setError('Could not create the expense. Please try again.');
            setSaving(false);
        }
    };

    return (
        <Modal show backdrop="static" onHide={() => !saving && onClose()}>
            <Modal.Header closeButton={!saving}>
                <Modal.Title>Create expense</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p>{date} · {formatAmount(amount)} {currency?.code || currency?.id}</p>
                <div className="form-grid">
                    <Form.Group controlId="transaction-expense-type">
                        <Form.Label>Expense type</Form.Label>
                        <Form.Select value={expenseTypeId} onChange={event => setExpenseTypeId(event.target.value)} disabled={saving}>
                            <option value="">Select an expense type</option>
                            {types.map(type => <option key={type.id} value={type.id!}>{type.name}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <Form.Group>
                        <Form.Label htmlFor="transaction-vendor">Vendor</Form.Label>
                        <AsyncCreatableSelect<VendorOption, false>
                            inputId="transaction-vendor"
                            defaultOptions
                            loadOptions={(search, callback) => {
                                vendorLoader(search, callback).catch(() => callback([]));
                            }}
                            value={vendor}
                            onChange={setVendor}
                            isClearable
                            isDisabled={saving}
                            styles={styles}
                        />
                    </Form.Group>
                    <Form.Group controlId="transaction-payment-type">
                        <Form.Label>Payment type</Form.Label>
                        <Form.Select value={paymentTypeId} onChange={event => setPaymentTypeId(event.target.value)} disabled={saving}>
                            <option value="">Select a payment type</option>
                            {paymentTypes.map(type => <option key={type.id} value={type.id!}>{type.name}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <Form.Group controlId="transaction-expense-comment">
                        <Form.Label>Comment</Form.Label>
                        <Form.Control
                            as="textarea"
                            rows={3}
                            value={comment}
                            onChange={event => setComment(event.target.value)}
                            disabled={saving}
                        />
                    </Form.Group>
                </div>
                {error && <Alert className="mt-2 mb-0" variant="danger">{error}</Alert>}
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
                <Button onClick={createExpense} disabled={!expenseTypeId || !paymentTypeId || saving}>
                    {saving ? 'Creating…' : 'Create expense'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default CreateExpenseModal;
