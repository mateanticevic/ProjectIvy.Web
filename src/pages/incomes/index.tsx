import { formatNumber } from 'utils/format-helper';
import React from 'react';
import { Badge, Button, Card, Col, Container, FormGroup, FormLabel, Row, Table, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';
import moment from 'moment';

import api from 'api/main';
import { DateFormElement, DistributionCard, FormattedNumber, Pagination, Select } from 'components';
import { GroupByTime } from 'consts/groupings';
import { UserContext } from 'contexts/user-context';
import { Page } from 'pages/page';
import { IncomeFilters } from 'types/incomes';
import { PagedItems } from 'types/paging';
import { KeyValuePair } from 'types/grouping';
import IncomeModal from './income-modal';
import { components } from 'types/ivy-types';
import { RiPlayListAddLine } from 'react-icons/ri';
import { FaLink } from 'react-icons/fa';

type Currency = components['schemas']['Currency'];
type Income = components['schemas']['Income'];
type IncomeSource = components['schemas']['IncomeSource'];
type IncomeType = components['schemas']['IncomeType'];
type IncomeBinding = components['schemas']['IncomeBinding'];
type User = components['schemas']['User'];
type Salary = components['schemas']['Salary'];
type Transaction = components['schemas']['Transaction'];

const sumByOptions = [
    { value: GroupByTime.ByMonthOfYear, name: 'Month of year' },
    { value: GroupByTime.ByYear, name: 'Year' },
];

const maps = {
    [GroupByTime.ByMonthOfYear]: api.income.getSumByMonthOfYear,
    [GroupByTime.ByYear]: api.income.getSumByYear,
};

interface State {
    currencies: Currency[];
    filters: IncomeFilters;
    groupBy: GroupByTime;
    income: IncomeBinding;
    editingId?: string;
    selectedSalary?: Salary;
    linkedTransactions?: Transaction[];
    incomes: PagedItems<Income>;
    isLoading: boolean;
    isModalOpen: boolean;
    sources: IncomeSource[];
    sum: number;
    sumByTime: KeyValuePair<number>[];
    types: IncomeType[];
}

class IncomesPage extends Page<unknown, State> {

    user = this.context as User;
    state: State = {
        currencies: [],
        filters: {
            from: moment().month(0).date(1).format('YYYY-MM-DD'),
            page: 1,
            pageSize: 10,
        },
        groupBy: GroupByTime.ByMonthOfYear,
        income: {
            amount: 0,
            currencyId: this.user.defaultCurrency?.id,
        },
        incomes: {
            count: 0,
            items: []
        },
        isLoading: true,
        isModalOpen: false,
        sources: [],
        sum: 0,
        sumByTime: [],
        types: [],
    };

    componentDidMount() {
        this.onFiltersChanged();
        Promise.all(
            [api.currency.get().then(currencies => this.setState({ currencies })),
                api.income.getSources().then(sources => this.setState({ sources })),
                api.common.getIncomeTypes().then(types => this.setState({ types }))]
        ).then(() => this.setState({ isLoading: false }));
    }

    render() {
        const { currencies, filters, income, incomes, isLoading, sources, sum, types } = this.state;
        const user = this.context as User;

        if (isLoading) {
            return this.renderDefaultSkeleton();
        }

        return (
            <Container>
                <Row>
                    <Col lg={3}>
                        <Card>
                            <Card.Body>
                                <div className="form-grid">
                                    <Button onClick={this.onNewIncome}>
                                        <RiPlayListAddLine /> New income
                                    </Button>
                                </div>
                                <FormGroup>
                                    <FormLabel>Currency</FormLabel>
                                    <Select
                                        defaultOptionId=""
                                        options={currencies}
                                        selected={filters.currencyId ?? ''}
                                        onChange={currencyId => this.onFiltersChanged({ currencyId: currencyId || undefined })}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel>Source</FormLabel>
                                    <Select
                                        defaultOptionId=""
                                        options={sources}
                                        selected={filters.sourceId ?? ''}
                                        onChange={sourceId => this.onFiltersChanged({ sourceId: sourceId || undefined })}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel>Type</FormLabel>
                                    <Select
                                        defaultOptionId=""
                                        options={types}
                                        selected={filters.typeId ?? ''}
                                        onChange={typeId => this.onFiltersChanged({ typeId: typeId || undefined })}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel id="linked-to-salary-label">Linked to salary</FormLabel>
                                    <ToggleButtonGroup
                                        type="radio"
                                        name="linkedToSalary"
                                        size="sm"
                                        aria-labelledby="linked-to-salary-label"
                                        value={filters.linkedToSalary === undefined ? '' : String(filters.linkedToSalary)}
                                        onChange={value => this.onFiltersChanged({ linkedToSalary: value === '' ? undefined : value === 'true' })}
                                    >
                                        <ToggleButton id="linked-to-salary-both" value="">Both</ToggleButton>
                                        <ToggleButton id="linked-to-salary-yes" value="true">Yes</ToggleButton>
                                        <ToggleButton id="linked-to-salary-no" value="false">No</ToggleButton>
                                    </ToggleButtonGroup>
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel id="linked-to-transactions-label">Linked to transactions</FormLabel>
                                    <ToggleButtonGroup
                                        type="radio"
                                        name="hasTransactions"
                                        size="sm"
                                        aria-labelledby="linked-to-transactions-label"
                                        value={filters.hasTransactions === undefined ? '' : String(filters.hasTransactions)}
                                        onChange={value => this.onFiltersChanged({ hasTransactions: value === '' ? undefined : value === 'true' })}
                                    >
                                        <ToggleButton id="linked-to-transactions-both" value="">Both</ToggleButton>
                                        <ToggleButton id="linked-to-transactions-yes" value="true">Yes</ToggleButton>
                                        <ToggleButton id="linked-to-transactions-no" value="false">No</ToggleButton>
                                    </ToggleButtonGroup>
                                </FormGroup>
                                <FormGroup>
                                    <DateFormElement
                                        label="From"
                                        onChange={date => this.onFiltersChanged({ from: date ?? undefined })}
                                        value={filters.from}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <DateFormElement
                                        label="To"
                                        onChange={date => this.onFiltersChanged({ to: date ?? undefined })}
                                        value={filters.to}
                                    />
                                </FormGroup>
                            </Card.Body>
                        </Card>
                    </Col>
                    <Col lg={6}>
                        <Card>
                            <Card.Header>Incomes ({formatNumber(incomes.count)})</Card.Header>
                            <Card.Body>
                                <Table responsive>
                                    <tbody>
                                        {incomes.items.map(income =>
                                            <tr key={income.id ?? income.timestamp}>
                                                <td>{moment(income.timestamp).format('Do MMMM YYYY')}</td>
                                                <td>
                                                    <Badge bg="primary">
                                                        {income.type?.name}
                                                        {income.salary && <FaLink className="ms-2 text-reset" title="Linked to salary" aria-label="Linked to salary" role="img" />}
                                                    </Badge>
                                                </td>
                                                <td>{income.description}</td>
                                                <td>
                                                    <FormattedNumber number={income.amount} />
                                                </td>
                                                <td>{income.currency.code}</td>
                                                <td>
                                                    <Button size="sm" disabled={!income.id} onClick={() => this.onEditIncome(income)}>Edit</Button>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </Table>
                                <Pagination
                                    page={filters.page}
                                    pages={Math.ceil(incomes.count / filters.pageSize)}
                                    onPageChange={page => this.onFiltersChanged({ page })}
                                />
                            </Card.Body>
                            <Card.Footer>
                                <FormattedNumber number={sum} />&nbsp;{user?.defaultCurrency?.code}
                            </Card.Footer>
                        </Card>
                        <DistributionCard
                            countByOptions={sumByOptions}
                            data={this.state.sumByTime}
                            name="Sum"
                            onGroupByChange={this.onGroupByChanged}
                        />
                        <IncomeModal
                            key={this.state.editingId ?? 'new'}
                            currencies={this.state.currencies}
                            income={income}
                            isOpen={this.state.isModalOpen}
                            isEditing={!!this.state.editingId}
                            selectedSalary={this.state.selectedSalary}
                            linkedTransactions={this.state.linkedTransactions}
                            sources={sources}
                            types={types}
                            onClose={() => this.setState({ isModalOpen: false })}
                            onChange={this.onIncomeChanged}
                            onSave={this.onModalSave}
                        />
                    </Col>
                </Row>
            </Container >
        );
    }

    onFiltersChanged = (changed?: Partial<IncomeFilters>) => {
        if (changed?.from && !moment(changed.from, 'YYYY-MM-DD', true).isValid()) {
            return;
        }
        if (changed?.to && !moment(changed.to, 'YYYY-MM-DD', true).isValid()) {
            return;
        }

        const filters: IncomeFilters = {
            ...this.resolveFilters(this.state.filters, changed),
            ...(changed ? { page: changed.page ?? 1 } : {}),
        };

        // Query-string values are strings when restoring filters from the URL.
        for (const key of ['linkedToSalary', 'hasTransactions'] as const) {
            const value = String(filters[key]);
            if (value === 'true' || value === 'false') {
                filters[key] = value === 'true';
            } else {
                delete filters[key];
            }
        }

        (['currencyId', 'sourceId', 'typeId', 'from', 'to'] as const).forEach(key => {
            if (!filters[key]) {
                delete filters[key];
            }
        });

        this.pushHistoryState(filters);
        this.setState({ filters }, this.onGroupByChanged);
        api.income.get(filters)
            .then(incomes => this.setState({ incomes }));
        api.income.getSum(filters)
            .then(sum => this.setState({ sum }));
    };

    onGroupByChanged = (groupBy?: GroupByTime) => {
        if (groupBy) {
            this.setState({ groupBy });
        }
        maps[groupBy ?? this.state.groupBy](this.state.filters).then(sumByTime => this.setState({ sumByTime }));
    };

    onIncomeChanged = (changed: Partial<IncomeBinding>) => {
        this.setState({
            income: {
                ...this.state.income,
                ...changed,
            }
        });
    };

    onNewIncome = () => this.setState({
        editingId: undefined,
        selectedSalary: undefined,
        linkedTransactions: undefined,
        income: {
            amount: 0,
            currencyId: this.user.defaultCurrency?.id,
            date: moment().format('YYYY-MM-DD'),
        },
        isModalOpen: true,
    });

    onEditIncome = (income: Income) => this.setState({
        editingId: income.id ?? undefined,
        selectedSalary: income.salary,
        linkedTransactions: income.transactions ?? undefined,
        income: {
            amount: income.amount,
            currencyId: income.currency?.id,
            date: income.timestamp,
            description: income.description,
            salaryId: income.salary?.id ?? null,
            transactionIds: income.transactions?.flatMap(transaction => transaction.id ? [transaction.id] : []),
            sourceId: income.source?.id,
            typeId: income.type?.id,
        },
        isModalOpen: true,
    });

    onModalSave = async () => {
        const { editingId, income } = this.state;
        if (editingId) {
            await api.income.put(editingId, income);
        } else {
            await api.income.post(income);
        }
        this.onFiltersChanged();
    };
}

IncomesPage.contextType = UserContext;

export default IncomesPage;
