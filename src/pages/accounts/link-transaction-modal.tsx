import React, { useEffect, useState } from 'react';
import moment from 'moment';
import { Alert, Button, Col, FormLabel, Modal, Row } from 'react-bootstrap';
import Select from 'react-select';

import api from 'api/main';
import { DatetimeInput } from 'components';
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
    const [range, setRange] = useState(() => ({
        From: moment(created).subtract(1, 'day').format('YYYY-MM-DD'),
        To: moment(created).add(1, 'day').format('YYYY-MM-DD'),
    }));
    const { From: from, To: to } = range;
    const [options, setOptions] = useState<Option[]>();
    const [selected, setSelected] = useState<Option | null>(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const changeDate = (key: keyof typeof range, date: string) => {
        if (range[key] === date) return;
        setRange({ ...range, [key]: date });
        setSelected(null);
        setOptions(undefined);
        setError('');
    };

    useEffect(() => {
        if (!id || !created || !amount || !from || !to || from > to) return;
        const amountFilter = amount < 0 ? { AmountGreaterThanOrEqual: 0 } : { AmountLessThanOrEqual: 0 };
        let ignore = false;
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
    }, [id, created, amount, from, to]);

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
                <Row className="g-2 mb-3">
                    {(['From', 'To'] as const).map(key => (
                        <Col key={key} xs={6}>
                            <FormLabel htmlFor={`link-transaction-${key}`}>{key}</FormLabel>
                            <DatetimeInput
                                inputProps={{ id: `link-transaction-${key}`, placeholder: 'YYYY-MM-DD', disabled: saving }}
                                value={range[key]}
                                onChange={date => changeDate(key, date)}
                            />
                        </Col>
                    ))}
                </Row>
                {!from || !to ? (
                    <div role="status">Enter both dates to search for transactions.</div>
                ) : from > to ? (
                    <div role="status">From must be on or before To.</div>
                ) : options?.length ? (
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
                    <div role="status">{options ? 'No matching transactions in this date range.' : 'Loading transactions…'}</div>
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
