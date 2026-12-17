import React from 'react';
import { Badge, Card, Dropdown } from 'react-bootstrap';
import { FaUniversity, FaCreditCard, FaMoneyBill, FaFile, FaLink, FaShoppingCart } from 'react-icons/fa';
import { RiExchangeDollarLine, RiMore2Fill, RiScissorsLine } from 'react-icons/ri';
import { SiRevolut } from 'react-icons/si';

import { DatetimeLocationMarker } from 'components';
import ExpenseTypeIcon from 'components/expense-type-icon';
import { Name } from 'types/common';
import { PaymentType } from 'consts/service';
import { components } from 'types/ivy-types';
import { vendorUrl } from 'utils/cdn-helper';
import { formatAmount } from 'utils/format-helper';

type Expense = components['schemas']['Expense'];

interface Props {
    expense: Expense;
    onClick(expense: Expense);
    onSplit?: (expense: Expense) => void;
}

const renderPaymentTypeIcon = (name: Name) => {
    switch (name?.id) {
    case PaymentType.Cash:
        return <FaMoneyBill title={name.name} />;
    case PaymentType.CreditCard:
        return <FaCreditCard title={name.name} />;
    case PaymentType.CreditCardOnline:
        return <FaShoppingCart title={name.name} />;
    case PaymentType.Revolut:
        return <SiRevolut title={name.name} />;
    case PaymentType.WireTransfer:
        return <FaUniversity title={name.name} />;
    default:
        return null;
    }
};

const ExpenseItem = ({ expense, onClick, onSplit }: Props) => {
    const amountFormatted = formatAmount(expense!.amount!);
    const amountWholePart = amountFormatted.substring(0, amountFormatted.indexOf('.'));
    const amountDecimalPart = amountFormatted.substring(amountFormatted.indexOf('.'));
    return (
        <Card className={expense.needsReview ? 'bg-warning-subtle' : undefined} onClick={() => onClick(expense)}>
            <Card.Body className="expense-item">
                <Badge
                    className="expense-type-badge"
                    title={expense!.expenseType!.name}
                >
                    <ExpenseTypeIcon typeId={expense!.expenseType!.id} />
                </Badge>
                <img
                    className="expense-item-icon"
                    src={vendorUrl(expense?.vendor?.id)}
                    onError={x => (x.target as HTMLImageElement).src=''}
                />
                <div className="expense-item-content">
                    <div className="expense-item-title">
                        {expense!.comment?.length > 0 ? expense.comment : expense!.expenseType!.name}
                    </div>
                    <div className="expense-item-date">
                        {expense.vendor &&
                            expense.vendor.name
                        }
                    </div>
                </div>
                <div className="expense-item-payment">
                    <div className="expense-item-payment-type">
                        <div className="expense-item-flags align-items-center">
                            {onSplit &&
                                <Dropdown align="end" onClick={event => event.stopPropagation()}>
                                    <Dropdown.Toggle
                                        id={`expense-actions-${expense.id}`}
                                        bsPrefix="expense-actions-toggle"
                                        variant="link"
                                        size="sm"
                                        className="p-1 lh-1 text-body-secondary"
                                        aria-label="Expense actions"
                                        title="Expense actions"
                                    >
                                        <RiMore2Fill aria-hidden="true" />
                                    </Dropdown.Toggle>
                                    <Dropdown.Menu className="text-start">
                                        <Dropdown.Item as="button" className="d-flex align-items-center gap-2" onClick={() => onSplit(expense)}>
                                            <RiScissorsLine aria-hidden="true" /> Split
                                        </Dropdown.Item>
                                    </Dropdown.Menu>
                                </Dropdown>
                            }
                            {expense.exactTime &&
                                <span style={{ display: 'contents' }} onClick={event => event.stopPropagation()}>
                                    <DatetimeLocationMarker dateTime={expense.exactTime} />
                                </span>
                            }
                            {renderPaymentTypeIcon(expense!.paymentType!)}
                            {expense.parentCurrency &&
                                <RiExchangeDollarLine title={`Parent currency ${expense.parentCurrency.code}`} />
                            }
                            {expense.files?.length > 0 &&
                                <FaFile title={`Has ${expense.files.length} linked files`} />
                            }
                            {expense.transactions?.length > 0 &&
                                <FaLink title="Linked transactions" />
                            }
                        </div>
                    </div>
                    <span className="expense-item-amount">{amountWholePart}</span>
                    <span className="expense-item-amount-decimal">{amountDecimalPart}  {expense!.currency!.code}</span>
                </div>
            </Card.Body>
        </Card>
    );
};

export default ExpenseItem;
