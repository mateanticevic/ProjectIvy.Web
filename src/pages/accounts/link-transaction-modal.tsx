import React, { useEffect, useState } from 'react';
import moment from 'moment';
import { Alert, Button, FormLabel, Modal } from 'react-bootstrap';
import Select from 'react-select';

import api from 'api/main';
import { components } from 'types/ivy-types';
import { formatAmount } from 'utils/format-helper';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';

type Transaction = components['schemas']['TransactionWithAccount'];
type Option = { value: string; label: string };

interface Props {
    transaction: Transaction;
    onClose: () => void;
    onLinked: (linkedTransactionId: string) => void;
}

const describe = ({ created, amount, account, description }: Transaction) => {
    const currency = account?.currency;
    return [
        moment(created).format('D MMM YYYY'),
        amount != null && `${formatAmount(amount)} ${currency?.code || currency?.symbol || currency?.id || ''}`.trim(),
        account?.name,
        description,
    ].filter(Boolean).join(' · ');
};

const LinkTransactionModal = ({ transaction, onClose, onLinked }: Props) => {
    const { id, created, amount } = transaction;
    const styles = useReactSelectStyles<Option, false>();
    const [options, setOptions] = useState<Option[]>();
    const [selected, setSelected] = useState<Option | null>(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!id || !created || !amount) return;
        const amountFilter = amount < 0 ? { AmountGreaterThanOrEqual: 0 } : { AmountLessThanOrEqual: 0 };
        let ignore = false;
        const from = moment(created).subtract(1, 'day').format('YYYY-MM-DD');
        const to = moment(created).add(1, 'day').format('YYYY-MM-DD');
        api.transactions.get({ From: from, To: to, PageAll: true, ExcludeId: [id], HasLinkedTransaction: false, ...amountFilter })
            .then(({ items }) => {
                if (ignore) return;
                setOptions((items ?? []).flatMap(item => {
                    if (item.linkedTransactionId || !item.amount || Math.sign(item.amount) === Math.sign(amount)) return [];
                    if (!item.id || item.id === id || !item.created || !moment(item.created).isBetween(from, to, 'day', '[]')) return [];
                    return [{ value: item.id, label: describe(item) }];
                }));
            })
            .catch(() => { if (!ignore) setError('Could not load transactions.'); });
        return () => { ignore = true; };
    }, [id, created, amount]);

    const link = async () => {
        if (!id || !selected || saving) return;
        setSaving(true);
        setError('');
        try {
            await api.transactions.link({ transactionId: id, linkedTransactionId: selected.value });
            onLinked(selected.value);
        } catch {
            setError('Could not link transactions. Please try again.');
            setSaving(false);
        }
    };

    return (
        <Modal show onHide={() => !saving && onClose()} backdrop="static" size="lg">
            <Modal.Header closeButton={!saving}>
                <Modal.Title>Link transaction</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p className="text-break">{describe(transaction)}</p>
                {options?.length ? (
                    <>
                        <FormLabel htmlFor="linked-transaction">Link to</FormLabel>
                        <Select<Option, false>
                            inputId="linked-transaction"
                            placeholder="Select a transaction"
                            options={options}
                            value={selected}
                            onChange={setSelected}
                            isDisabled={saving}
                            styles={styles}
                        />
                    </>
                ) : !error && (
                    <div role="status">{options ? 'No matching transactions within one day.' : 'Loading transactions…'}</div>
                )}
                {error && <Alert className="mt-2 mb-0" variant="danger">{error}</Alert>}
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
                <Button disabled={!selected || saving} onClick={link}>{saving ? 'Linking…' : 'Link'}</Button>
            </Modal.Footer>
        </Modal>
    );
};

export default LinkTransactionModal;
