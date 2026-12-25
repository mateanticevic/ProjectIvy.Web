import React from 'react';
import { Button, FormControl, FormLabel, FormGroup, Modal, FloatingLabel, InputGroup } from 'react-bootstrap';
import { FaCalendar } from 'react-icons/fa';

import { DatetimeInput } from 'components';

export type TransactionForm = {
    amount: string;
    date: string;
    description: string;
};

interface Props {
    transaction: TransactionForm;
    isOpen: boolean;
    onChange: (changed: Partial<TransactionForm>) => void;
    onClose: () => void;
    onSave: () => Promise<void>;
}

const TransactionModal = ({ transaction, isOpen, onChange, onClose, onSave }: Props) => {
    return (
        <Modal
            backdrop="static"
            show={isOpen}
            onHide={onClose}
            size="sm"
        >
            <Modal.Header closeButton>
                <Modal.Title>New Transaction</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <div className="form-grid">
                    <FloatingLabel label="Amount">
                        <FormControl
                            type="number"
                            placeholder="Amount"
                            value={transaction.amount}
                            onChange={x => onChange({ amount: x.target.value })}
                        />
                    </FloatingLabel>
                    <FloatingLabel controlId="transaction-description" label="Description">
                        <FormControl
                            placeholder="Description"
                            value={transaction.description}
                            onChange={event => onChange({ description: event.target.value })}
                        />
                    </FloatingLabel>
                    <FormGroup>
                        <FormLabel>Date</FormLabel>
                        <InputGroup>
                            <DatetimeInput
                                value={transaction.date}
                                onChange={date => onChange({ date: date ?? '' })}
                            />
                            <InputGroup.Text>
                                <FaCalendar />
                            </InputGroup.Text>
                        </InputGroup>
                    </FormGroup>
                </div>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="primary" onClick={onSave}>
                    Save
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default TransactionModal;
