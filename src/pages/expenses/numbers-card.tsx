import { formatAmount, formatNumber } from 'utils/format-helper';
import { UserContext } from 'contexts/user-context';
import React, { useContext } from 'react';
import { Badge, Card, ListGroup, ListGroupItem } from 'react-bootstrap';

import { AmountInCurrency } from 'types/expenses';

interface Props {
    expenseCount: number;
    typeCount: number;
    vendorCount: number;
    sum: number;
    sumByCurrency: AmountInCurrency[];
}

const NumbersCard = ({ expenseCount, typeCount, vendorCount, sum, sumByCurrency }: Props) => {

    const user = useContext(UserContext);

    return (
        <Card>
            <Card.Header>Numbers</Card.Header>
            <Card.Body className="padding-0">
                <ListGroup>
                    <ListGroupItem>
                        Count
                        <span className="pull-right">{formatNumber(expenseCount)}</span>
                    </ListGroupItem>
                    <ListGroupItem>
                        Types
                        <span className="pull-right">{formatNumber(typeCount)}</span>
                    </ListGroupItem>
                    <ListGroupItem>
                        Vendors
                        <span className="pull-right">{formatNumber(vendorCount)}</span>
                    </ListGroupItem>
                    <ListGroupItem>
                        Total
                        <span className="pull-right">{formatAmount(sum)} <Badge bg="primary">{user.defaultCurrency.code}</Badge></span>
                    </ListGroupItem>
                </ListGroup>
                {sumByCurrency.length > 0 && (
                    <details>
                        <summary className="px-3 py-2">Spending by currency</summary>
                        <ListGroup>
                            {sumByCurrency.map(item =>
                                <ListGroupItem key={item.key.id}>
                                    {item.key.name}
                                    <span className="pull-right">{formatAmount(item.value)} <Badge bg="primary">{item.key.id}</Badge></span>
                                </ListGroupItem>
                            )}
                        </ListGroup>
                    </details>
                )}
            </Card.Body>
        </Card>
    );
};

export default NumbersCard;
