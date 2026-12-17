import AsyncCreatableSelect from 'react-select/async-creatable';
import moment from 'moment';
import React, { useContext } from 'react';
import { Button, Col, FormLabel, FormControl, FormGroup, InputGroup, Row, Tab, Tabs, Badge, Form } from 'react-bootstrap';

import ExpenseFormFilesTab from './expense-form-files-tab';
import ExpenseTransactions from './expense-transactions';
import Select from 'components/select';
import { DateFormElement, DatetimeInput, DatetimeLocationBadge } from 'components';
import { UserContext } from 'contexts/user-context';
import { SelectOption } from 'types/common';
import type { ExpenseDraft } from 'types/expenses';
import { components } from 'types/ivy-types';
import { vendorLoader } from 'utils/select-loaders';
import { SingleValue, StylesConfig } from 'react-select';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';

type ExpenseFile = components['schemas']['ExpenseFile'];
type ExpenseFileBinding = components['schemas']['ExpenseFileBinding'];
type Poi = components['schemas']['Poi'];
type FileType = components['schemas']['FileType'];
type PaymentType = components['schemas']['PaymentType'];
type VendorOption = { value: string, label: string, __isNew__?: boolean };

export interface ExpenseFormProps {
    cards: SelectOption[];
    currencies: SelectOption[];
    descriptionSuggestions: string[];
    expense: ExpenseDraft;
    fileTypes: FileType[];
    files?: ExpenseFile[] | null;
    paymentTypes: PaymentType[];
    types: SelectOption[];
    linkFile: (fileId: string, file: ExpenseFileBinding) => Promise<boolean>;
    onChange: (expense: ExpenseDraft) => void;
    uploadFile: (file: File) => Promise<string>;
    vendorPois: Poi[];
}

const ExpenseForm = ({ cards, currencies, descriptionSuggestions, expense, fileTypes, files, types, onChange, paymentTypes, uploadFile, vendorPois, linkFile }: ExpenseFormProps) => {
    const { defaultCurrency } = useContext(UserContext);
    const reactSelectStyles = useReactSelectStyles();
    const selectedVendor = expense.vendor
        ? { value: expense.vendor.id ?? '', label: expense.vendor.name ?? '' }
        : null;

    const onVendorChanged = (changed: SingleValue<VendorOption>) => {
        if (!changed) {
            onChange({ vendor: null });
        }
        else if (changed.__isNew__) {
            onChange({
                vendor: {
                    name: changed.value
                }
            });
        }
        else {
            onChange({
                vendor: {
                    id: changed?.value
                }
            });
        }
    };

    return (
        <Tabs id="expenseFormTabs" defaultActiveKey={1}>
            <Tab className="pt-3" eventKey={1} title="General">
                <Row className="expense-dates">
                    <Col className="mb-3" lg={4}>
                        <DateFormElement
                            label="Date"
                            onChange={date => onChange({ date })}
                            value={expense.date}
                        />
                    </Col>
                    <Col className="mb-3" lg={4}>
                        <DateFormElement
                            label="Date paid"
                            onChange={datePaid => onChange({ datePaid })}
                            value={expense.datePaid}
                        />
                    </Col>
                    <Col className="mb-3" lg={4}>
                        <FormGroup controlId="expense-exact-time">
                            <FormLabel>Exact time (UTC)</FormLabel>
                            <InputGroup>
                                <DatetimeInput
                                    inputProps={{
                                        id: 'expense-exact-time',
                                        className: 'form-control',
                                        placeholder: 'YYYY-MM-DD HH:mm:ss',
                                        ...(!expense.exactTime && { value: '' }),
                                    }}
                                    timeFormat="HH:mm:ss"
                                    value={expense.exactTime ? moment.utc(expense.exactTime) : ''}
                                    onChange={value => onChange({ exactTime: value ? moment.utc(value, 'YYYY-MM-DD HH:mm:ss').toISOString() : null })}
                                />
                                <Button variant="outline-secondary" aria-label="Clear exact time" onClick={() => onChange({ exactTime: null })}>
                                    ×
                                </Button>
                            </InputGroup>
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Type</FormLabel>
                            <Select
                                hideDefaultOption={true}
                                onChange={expenseTypeId => onChange({ expenseType: { id: expenseTypeId } })}
                                options={types}
                                selected={expense.expenseType.id}
                            />
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Vendor</FormLabel>
                            <AsyncCreatableSelect<VendorOption, false>
                                loadOptions={vendorLoader}
                                onChange={onVendorChanged}
                                defaultValue={selectedVendor}
                                defaultOptions
                                isClearable
                                styles={reactSelectStyles as StylesConfig<VendorOption, false>}
                            />
                        </FormGroup>
                    </Col>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Poi</FormLabel>
                            <Select
                                selected={expense.poi?.id}
                                defaultOptionValue="N/A"
                                options={vendorPois}
                                onChange={poiId => onChange({ poi: { id: poiId } })}
                            />
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Currency</FormLabel>
                            <Select
                                hideDefaultOption={true}
                                onChange={currencyId => onChange({ currency: { id: currencyId } })}
                                options={currencies}
                                selected={expense.currency.id}
                            />
                        </FormGroup>
                    </Col>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Amount</FormLabel>
                            <InputGroup>
                                <FormControl
                                    onChange={(x) => onChange({ amount: x.target.value })}
                                    type="number"
                                    value={expense.amount}
                                />
                                <InputGroup.Text id="basic-addon2">{expense.currency?.id}</InputGroup.Text>
                            </InputGroup>
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Payment type</FormLabel>
                            <Select
                                hideDefaultOption={true}
                                onChange={paymentTypeId => onChange({ paymentType: { id: paymentTypeId } })}
                                options={paymentTypes}
                                selected={expense.paymentType?.id}
                            />
                        </FormGroup>
                    </Col>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Card</FormLabel>
                            <Select
                                defaultOptionValue="N/A"
                                onChange={cardId => onChange({ card: { id: cardId } })}
                                options={cards}
                                selected={expense.card?.id}
                            />
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col className="mb-3" lg={12}>
                        <FormGroup controlId="expenseDescription">
                            <FormLabel>Description</FormLabel>
                            <Form.Control
                                as="textarea"
                                value={expense.comment}
                                style={{ height: '100px' }}
                                onChange={x => onChange({ comment: x.target.value })}
                            />
                        </FormGroup>
                        <div className="expense-form-description-suggestions">
                            {descriptionSuggestions && !descriptionSuggestions.some(x => x === expense.comment) &&
                                descriptionSuggestions.map(suggestion =>
                                    <Badge
                                        key={suggestion}
                                        bg="secondary"
                                        className="item cursor-pointer"
                                        onClick={() => onChange({ comment: suggestion })}
                                    >
                                        {suggestion}
                                    </Badge>
                                )}
                        </div>
                    </Col>
                </Row>
            </Tab>
            <Tab className="pt-3" eventKey={2} title="Currency">
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Parent currency</FormLabel>
                            <Select
                                selected={expense.parentCurrency?.id ?? ''}
                                options={currencies}
                                defaultOptionId=""
                                defaultOptionValue="No parent currency"
                                onChange={parentCurrencyId => onChange({ parentCurrency: parentCurrencyId ? { id: parentCurrencyId } : undefined })}
                            />
                        </FormGroup>
                        <FormGroup className="mt-3">
                            <FormLabel>Installment reference</FormLabel>
                            <FormControl
                                value={expense.installmentRef}
                                type="text"
                                onChange={x => onChange({ installmentRef: x.target.value })}
                            />
                        </FormGroup>
                    </Col>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>Amount</FormLabel>
                            <InputGroup>
                                <FormControl
                                    onChange={event => {
                                        const parentAmount = event.target.value;
                                        if (parentAmount !== '' && !expense.parentCurrency?.id) {
                                            onChange({ parentAmount, parentCurrency: defaultCurrency });
                                        } else {
                                            onChange({ parentAmount });
                                        }
                                    }}
                                    type="number"
                                    value={expense.parentAmount ?? ''}
                                />
                                <InputGroup.Text id="basic-addon2">{expense.parentCurrency?.id}</InputGroup.Text>
                            </InputGroup>
                        </FormGroup>
                    </Col>
                </Row>
            </Tab>
            <Tab className="pt-3" eventKey={3} title="Files">
                <ExpenseFormFilesTab
                    fileTypes={fileTypes}
                    files={files}
                    linkFile={linkFile}
                    uploadFile={uploadFile}
                />
            </Tab>
            <Tab className="pt-3" eventKey={5} title="Transactions" mountOnEnter unmountOnExit>
                <ExpenseTransactions expense={expense} onChange={transactions => onChange({ transactions })} />
            </Tab>
            <Tab className="pt-3" eventKey={4} title="Info">
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormLabel className="d-block">Created</FormLabel>
                        <DatetimeLocationBadge dateTime={expense.timestamp} />
                    </Col>
                    <Col className="mb-3" lg={6}>
                        <FormLabel className="d-block">Modified</FormLabel>
                        <DatetimeLocationBadge dateTime={expense.modified} />
                    </Col>
                </Row>
                <Row>
                    <Col className="mb-3" lg={6}>
                        <FormGroup>
                            <FormLabel>External ID</FormLabel>
                            <FormControl
                                value={expense.externalId || ''}
                                type="text"
                                readOnly
                            />
                        </FormGroup>
                    </Col>
                </Row>
            </Tab>
        </Tabs>
    );
};

export default ExpenseForm;
