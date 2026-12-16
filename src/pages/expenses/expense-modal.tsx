import React from 'react';
import { Modal } from 'react-bootstrap';
import FontAwesome from 'react-fontawesome';

import ButtonWithSpinner from 'components/button-with-spinner';
import ExpenseForm, { ExpenseFormProps } from './expense-form';

interface Props extends Omit<ExpenseFormProps, 'linkFile'> {
    isOpen: boolean;
    isSaving: boolean;
    onExpenseAdd: (closeModal: boolean) => void;
    onClose: () => void;
    linkFile: (id: string, ...args: Parameters<ExpenseFormProps['linkFile']>) => Promise<boolean>;
}

const ExpenseModal = ({ cards, currencies, expense, descriptionSuggestions, files, fileTypes, isOpen, isSaving, types, paymentTypes, vendorPois, linkFile, onExpenseAdd, onChange, onClose, uploadFile }: Props) => {
    const header = expense.id ? `Expense #${expense.id}` : 'New expense';

    return (
        <Modal
            backdrop="static"
            show={isOpen}
            onHide={onClose}
            size="lg"
        >
            <Modal.Header closeButton>
                <Modal.Title>{header}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <ExpenseForm
                    cards={cards}
                    currencies={currencies}
                    descriptionSuggestions={descriptionSuggestions}
                    expense={expense}
                    fileTypes={fileTypes}
                    files={files}
                    linkFile={(fileId, expenseFile) => linkFile(expense.id!, fileId, expenseFile)}
                    paymentTypes={paymentTypes}
                    types={types}
                    vendorPois={vendorPois}
                    onChange={onChange}
                    uploadFile={uploadFile}
                />
            </Modal.Body>
            <Modal.Footer>
                <ButtonWithSpinner
                    isLoading={isSaving}
                    onClick={() => onExpenseAdd(true)}
                >
                    <FontAwesome name="save" /> Save
                </ButtonWithSpinner>
            </Modal.Footer>
        </Modal>
    );
};

export default ExpenseModal;
