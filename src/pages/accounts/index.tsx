import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import _ from 'lodash';
import { useDropzone } from 'react-dropzone';
import { getFilesFromEvent } from 'utils/dropzone-helper';
import { Button, ButtonGroup, Card, Col, Container, Dropdown, FormControl, FormGroup, FormLabel, Row, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';
import { FaLink, FaPlus } from 'react-icons/fa';
import { RiPlayListAddLine } from 'react-icons/ri';
import AsyncSelect from 'react-select/async';

import api from 'api/main';
import { DatetimeInput, DatetimeLocationBadge, SmartScroll } from 'components';
import BankAccounts from './bank-accounts';
import AccountModal from './account-modal';
import CreateExpenseModal from './create-expense-modal';
import LinkTransactionModal from './link-transaction-modal';
import TransactionModal, { type TransactionForm } from './transaction-modal';
import { components, paths } from 'types/ivy-types';
import moment from 'moment';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';
import { formatAmount, formatNumber } from 'utils/format-helper';

const bankLoader = async (search: string) => {
    const banks = await api.bank.get({ Search: search });
    return banks.items.map(bank => ({ value: bank.id!, label: bank.name! }));
};

enum AccountFilter {
    Active = 'active',
    Inactive = 'inactive',
    All = 'all'
}

type Account = components['schemas']['Account'];
type Transaction = components['schemas']['Transaction'];
type Currency = components['schemas']['Currency'];

const linkFilters = [
    { key: 'HasLinkedExpense', label: 'Has linked expense' },
    { key: 'HasLinkedTransaction', label: 'Has linked transaction' },
] as const;

type TransactionFilters = Pick<
    NonNullable<paths['/Account/{accountId}/transaction']['get']['parameters']['query']>,
    'From' | 'To' | typeof linkFilters[number]['key']
> & { direction?: 'ingress' | 'egress' };

type AccountBinding = {
    name: string;
    iban?: string;
    bankId?: string;
    currencyId?: string;
    active?: boolean;
};

const emptyTransaction = (): TransactionForm => ({
    amount: '',
    date: moment().format('YYYY-MM-DD'),
    description: '',
});

const AccountsPage: React.FC<{ toast: (title: string, message: string) => void }> = ({ toast }) => {
    const navigate = useNavigate();
    const { accountId } = useParams();
    const [accountsLoaded, setAccountsLoaded] = useState(false);
    const selectedAccountId = useRef<string | null | undefined>(undefined);
    const [isImporting, setIsImporting] = useState(false);
    const [relinkingAccountIds, setRelinkingAccountIds] = useState<Set<string>>(new Set());
    const [accounts, setAccounts] = useState<{ count: number; items: Account[] }>({
        count: 0,
        items: [],
    });
    const [accountsPage, setAccountsPage] = useState(0);
    const [selectedAccount, setSelectedAccount] = useState<Account | undefined>();
    const [transactions, setTransactions] = useState<{ count: number; items: Transaction[] }>({
        count: 0,
        items: [],
    });
    const [transactionSearch, setTransactionSearch] = useState('');
    const [transactionFilters, setTransactionFilters] = useState<TransactionFilters>({});
    const appliedFilters = useRef(transactionFilters);
    const appliedTransactionSearch = useRef('');
    const transactionRequestVersion = useRef(0);
    const [transactionsPage, setTransactionsPage] = useState(1);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [expenseTransaction, setExpenseTransaction] = useState<components['schemas']['TransactionWithAccount']>();
    const [transactionToLink, setTransactionToLink] = useState<Transaction>();
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
    const [newAccount, setNewAccount] = useState<AccountBinding>({
        name: '',
        active: true,
    });
    const [newTransaction, setNewTransaction] = useState(emptyTransaction);
    const [currencies, setCurrencies] = useState<Currency[]>([]);
    const [editingAccountId, setEditingAccountId] = useState<string | undefined>();
    const [accountFilter, setAccountFilter] = useState<AccountFilter>(AccountFilter.Active);
    const [selectedBanks, setSelectedBanks] = useState<{ value: string; label: string }[]>([]);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const accountRequestVersion = useRef(0);
    const reactSelectStyles = useReactSelectStyles();

    const accountParams = {
        ...(accountFilter === AccountFilter.All ? {} : { IsActive: accountFilter === AccountFilter.Active }),
        ...(selectedBanks.length ? { BankIds: selectedBanks.map(bank => bank.value) } : {}),
        ...(debouncedSearch ? { Search: debouncedSearch } : {}),
    };

    const loadAccounts = async () => {
        const version = ++accountRequestVersion.current;
        const accountsResponse = await api.account.get({ ...accountParams, Page: 0 });
        if (version !== accountRequestVersion.current) return;
        setAccounts({
            count: accountsResponse?.count ?? 0,
            items: accountsResponse?.items ?? []
        });
        setAccountsPage(0);
        setAccountsLoaded(true);
    };

    useEffect(() => {
        const loadData = async () => {
            setCurrencies(await api.currency.get());
        };
        loadData();
    }, []);

    useEffect(() => {
        const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => clearTimeout(timeout);
    }, [search]);

    useEffect(() => {
        loadAccounts().catch(error => {
            console.error('Failed to load accounts:', error);
        });
        return () => { accountRequestVersion.current++; };
    }, [accountFilter, selectedBanks, debouncedSearch]);

    const loadTransactions = async (accountId: string, page = 1) => {
        if (selectedAccountId.current !== accountId) return;
        const version = page === 1 ? ++transactionRequestVersion.current : transactionRequestVersion.current;
        const term = appliedTransactionSearch.current;
        const { direction, ...transactionParams } = appliedFilters.current;
        const filters = {
            ...transactionParams,
            ...(direction === 'ingress' ? { AmountGreaterThanOrEqual: 0.01 } : {}),
            ...(direction === 'egress' ? { AmountLessThanOrEqual: -0.01 } : {}),
            ...(term ? { Search: term } : {}),
            ...(page > 1 ? { Page: page } : {}),
        };
        const response = await api.account.getTransactions(accountId, Object.keys(filters).length ? filters : undefined);
        if (version !== transactionRequestVersion.current) return;
        setTransactions(current => ({
            count: response.count ?? 0,
            items: page === 1 ? response.items ?? [] : [...current.items, ...(response.items ?? [])],
        }));
        setTransactionsPage(page);
    };

    const onAccountSelected = (account: Account) => {
        if (account.id && account.id !== accountId) navigate(`/accounts/${account.id}`);
    };

    useEffect(() => {
        if (selectedAccountId.current === accountId) return;
        selectedAccountId.current = undefined;
        transactionRequestVersion.current++;
        setSelectedAccount(undefined);
        setTransactions({ count: 0, items: [] });
        if (!accountId || !accountsLoaded) return;

        let cancelled = false;
        const select = (account: Account) => {
            selectedAccountId.current = accountId;
            setSelectedAccount(account);
            loadTransactions(accountId).catch(() => toast('Failed', 'Could not load transactions.'));
        };
        const account = accounts.items.find(item => item.id === accountId);
        if (account) {
            select(account);
            return;
        }

        // The linked account may be inactive or beyond the loaded pages.
        api.account.get({ PageAll: true }).then(response => {
            if (cancelled) return;
            const match = response.items?.find(item => item.id === accountId);
            if (match) select(match);
            else toast('Failed', 'Account not found.');
        }).catch(() => {
            if (!cancelled) toast('Failed', 'Could not load account.');
        });
        return () => { cancelled = true; };
    }, [accountId, accountsLoaded, accounts.items]);

    const refreshTransactions = () => {
        const id = selectedAccountId.current;
        if (!id) return;
        setTransactions({ count: 0, items: [] });
        loadTransactions(id).catch(() => toast('Failed', 'Could not load transactions.'));
    };

    const onTransactionFilterChange = <K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) => {
        const next = { ...appliedFilters.current };
        if (value === undefined) delete next[key];
        else next[key] = value;
        appliedFilters.current = next;
        setTransactionFilters(next);
        refreshTransactions();
    };

    useEffect(() => {
        const timeout = setTimeout(() => {
            const term = transactionSearch.trim();
            if (term === appliedTransactionSearch.current) return;
            appliedTransactionSearch.current = term;
            refreshTransactions();
        }, 300);
        return () => clearTimeout(timeout);
    }, [transactionSearch]);

    const onRelinkTransactions = async (account: Account) => {
        const { id, name } = account;
        if (!id || relinkingAccountIds.has(id)) return;

        setRelinkingAccountIds(current => new Set(current).add(id));
        try {
            const { linkedCount, unlinkedCount, totalTransactionCount } = await api.account.postLinkTransactions(id);
            const counts = [
                linkedCount == null ? '' : `${formatNumber(linkedCount)} linked`,
                unlinkedCount == null ? '' : `${formatNumber(unlinkedCount)} unlinked`,
                totalTransactionCount == null ? '' : `${formatNumber(totalTransactionCount)} total`,
            ].filter(Boolean).join(', ');
            toast('Success', `Transactions re-linked for ${name}.${counts ? ` ${counts}.` : ''}`);
            await loadTransactions(id).catch(() => toast('Failed', 'Could not refresh transactions.'));
        } catch {
            toast('Failed', `Failed to re-link transactions for ${name}.`);
        } finally {
            setRelinkingAccountIds(current => {
                const next = new Set(current);
                next.delete(id);
                return next;
            });
        }
    };

    const { getRootProps, getInputProps, open } = useDropzone({
        getFilesFromEvent,
        accept: { 'text/csv': ['.csv'] },
        multiple: false,
        noClick: true,
        noKeyboard: true,
        disabled: isImporting || !selectedAccount?.id || selectedAccount.transactionSource == null,
        onDrop: async (files, rejections) => {
            if (rejections.length > 0) {
                toast('Failed', 'Please select a single CSV file.');
                return;
            }
            if (!files.length || !selectedAccount?.id || selectedAccount.transactionSource == null) return;

            const accountId = selectedAccount.id;
            setIsImporting(true);
            try {
                await api.account.postImportTransactions(accountId, files[0], {
                    transactionSource: selectedAccount.transactionSource
                });
                toast('Success', 'Transactions imported successfully.');
            } catch {
                toast('Failed', 'Failed to import transactions.');
                setIsImporting(false);
                return;
            }

            try {
                await loadTransactions(accountId);
            } catch {
                toast('Failed', 'Transactions imported, but the transaction list could not be refreshed.');
            } finally {
                setIsImporting(false);
            }
        },
        onError: () => toast('Failed', 'Failed to read the CSV file.')
    });

    const getNextPage = () => {
        if (selectedAccount?.id) return loadTransactions(selectedAccount.id, transactionsPage + 1);
    };

    const getNextAccountsPage = async () => {
        const version = accountRequestVersion.current;
        const nextPage = accountsPage + 1;
        const response = await api.account.get({ ...accountParams, Page: nextPage });
        if (version !== accountRequestVersion.current) return;
        setAccountsPage(nextPage);
        setAccounts({
            count: response.count ?? 0,
            items: [...accounts.items, ...(response.items ?? [])]
        });
    };

    const onFilterChange = async (filter: AccountFilter) => {
        setAccountFilter(filter);
    };

    const onAccountChange = (changed: Partial<AccountBinding>) => {
        setNewAccount({ ...newAccount, ...changed });
    };

    const onModalClose = () => {
        setIsModalOpen(false);
        setNewAccount({ name: '', active: true });
        setEditingAccountId(undefined);
    };

    const onAccountSave = async () => {
        try {
            if (editingAccountId) {
                await api.account.put(editingAccountId, newAccount);
            } else {
                await api.account.post(newAccount);
            }

            await loadAccounts();
            setIsModalOpen(false);
            setNewAccount({ name: '', active: true });
            setEditingAccountId(undefined);
        } catch (error) {
            console.error('Failed to save account:', error);
        }
    };

    const onTransactionChange = (changed: Partial<TransactionForm>) => {
        setNewTransaction({ ...newTransaction, ...changed });
    };

    const onTransactionModalClose = () => {
        setIsTransactionModalOpen(false);
        setNewTransaction(emptyTransaction());
    };

    const onTransactionSave = async () => {
        try {
            if (!selectedAccount?.id) return;

            await api.account.postTransaction(selectedAccount.id, {
                amount: parseFloat(newTransaction.amount),
                created: newTransaction.date,
                description: newTransaction.description.trim() || undefined,
            });

            await loadTransactions(selectedAccount.id);
            onTransactionModalClose();
        } catch (error) {
            console.error('Failed to create transaction:', error);
        }
    };

    const visibleAccounts = selectedAccount && !accounts.items.some(item => item.id === selectedAccount.id)
        ? [selectedAccount, ...accounts.items]
        : accounts.items;
    const accountsByBank = _.groupBy(visibleAccounts, a => a.bank?.id);
    const bankIds = Object.keys(accountsByBank);

    return (
        <Container>
            <Row>
                <Col lg={3}>
                    <Card>
                        <Card.Body>
                            <div className="form-grid">
                                <Button
                                    variant="primary"
                                    onClick={() => setIsModalOpen(true)}
                                >
                                    <RiPlayListAddLine /> Add Account
                                </Button>
                                <ButtonGroup className="d-flex">
                                    <Button
                                        size="sm"
                                        active={accountFilter === AccountFilter.Active}
                                        onClick={() => onFilterChange(AccountFilter.Active)}
                                    >
                                        Active
                                    </Button>
                                    <Button
                                        size="sm"
                                        active={accountFilter === AccountFilter.Inactive}
                                        onClick={() => onFilterChange(AccountFilter.Inactive)}
                                    >
                                        Inactive
                                    </Button>
                                    <Button
                                        size="sm"
                                        active={accountFilter === AccountFilter.All}
                                        onClick={() => onFilterChange(AccountFilter.All)}
                                    >
                                        All
                                    </Button>
                                </ButtonGroup>
                                <FormGroup>
                                    <FormLabel htmlFor="account-bank-filter">Banks</FormLabel>
                                    <AsyncSelect
                                        inputId="account-bank-filter"
                                        defaultOptions
                                        isMulti
                                        isClearable
                                        loadOptions={bankLoader}
                                        value={selectedBanks}
                                        onChange={banks => setSelectedBanks([...banks])}
                                        styles={reactSelectStyles}
                                    />
                                </FormGroup>
                                <FormGroup controlId="account-search-filter">
                                    <FormLabel>Search</FormLabel>
                                    <FormControl
                                        type="search"
                                        placeholder="Search accounts"
                                        value={search}
                                        onChange={event => setSearch(event.target.value)}
                                    />
                                </FormGroup>
                            </div>

                        </Card.Body>
                    </Card>
                    {selectedAccount && (
                        <Card>
                            <Card.Body className="form-grid">
                                <Button variant="primary" onClick={() => setIsTransactionModalOpen(true)}>
                                    New Transaction
                                </Button>
                                {selectedAccount.transactionSource != null && (
                                    <div {...getRootProps()}>
                                        <input {...getInputProps()} />
                                        <Button className="w-100" variant="primary" onClick={open} disabled={isImporting}>
                                            {isImporting ? 'Importing...' : 'Import Transactions'}
                                        </Button>
                                    </div>
                                )}
                                <FormControl
                                    type="search"
                                    aria-label="Search transactions"
                                    placeholder="Search transactions"
                                    value={transactionSearch}
                                    onChange={event => setTransactionSearch(event.target.value)}
                                />
                                {(['From', 'To'] as const).map(key => (
                                    <FormGroup key={key}>
                                        <FormLabel htmlFor={`transaction-${key}`}>{key}</FormLabel>
                                        <DatetimeInput
                                            inputProps={{ id: `transaction-${key}`, placeholder: 'YYYY-MM-DD' }}
                                            value={transactionFilters[key]}
                                            onChange={date => onTransactionFilterChange(key, date || undefined)}
                                        />
                                    </FormGroup>
                                ))}
                                <FormGroup>
                                    <FormLabel as="div" id="transaction-direction">Direction</FormLabel>
                                    <ToggleButtonGroup
                                        type="radio"
                                        name="transaction-direction"
                                        aria-labelledby="transaction-direction"
                                        size="sm"
                                        value={transactionFilters.direction ?? ''}
                                        onChange={value => onTransactionFilterChange('direction', value || undefined)}
                                    >
                                        <ToggleButton id="direction-any" value="">Any</ToggleButton>
                                        <ToggleButton id="direction-ingress" value="ingress">Ingress</ToggleButton>
                                        <ToggleButton id="direction-egress" value="egress">Egress</ToggleButton>
                                    </ToggleButtonGroup>
                                </FormGroup>
                                {linkFilters.map(({ key, label }) => (
                                    <FormGroup key={key}>
                                        <FormLabel as="div" id={key}>{label}</FormLabel>
                                        <ToggleButtonGroup
                                            type="radio"
                                            name={key}
                                            aria-labelledby={key}
                                            size="sm"
                                            value={transactionFilters[key]?.toString() ?? ''}
                                            onChange={value => onTransactionFilterChange(key, value === '' ? undefined : value === 'true')}
                                        >
                                            <ToggleButton id={`${key}-any`} value="">Any</ToggleButton>
                                            <ToggleButton id={`${key}-yes`} value="true">Yes</ToggleButton>
                                            <ToggleButton id={`${key}-no`} value="false">No</ToggleButton>
                                        </ToggleButtonGroup>
                                    </FormGroup>
                                ))}
                            </Card.Body>
                        </Card>
                    )}
                </Col>
                <Col lg={4}>
                    <SmartScroll
                        dataLength={accounts.items.length}
                        hasMore={accounts.items.length < accounts.count}
                        onLoadMore={getNextAccountsPage}
                        allowOverflow
                    >
                        {bankIds.map(bankId =>
                            <BankAccounts
                                key={bankId}
                                accounts={accountsByBank[bankId]}
                                selectedAccountId={selectedAccount?.id}
                                onAccountSelected={onAccountSelected}
                                relinkingAccountIds={relinkingAccountIds}
                                onRelinkTransactions={onRelinkTransactions}
                            />
                        )}
                    </SmartScroll>
                </Col>
                <Col lg={5}>
                    <SmartScroll
                        dataLength={transactions.items.length}
                        hasMore={transactions.items.length < transactions.count}
                        onLoadMore={getNextPage}
                        allowOverflow
                    >
                        {transactions.items.map((transaction, index) =>
                            <Card key={transaction.id ?? index}>
                                <Card.Body className="d-flex align-items-center gap-2">
                                    <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                        <div className="mb-1">
                                            <DatetimeLocationBadge dateTime={transaction.created} />
                                        </div>
                                        <div className="fw-medium text-break">
                                            {transaction.description || 'Transaction'}
                                            {transaction.linkedTransactionId && (
                                                <FaLink className="ms-2 text-body-secondary" title="Linked" aria-label="Linked" role="img" />
                                            )}
                                        </div>
                                    </div>
                                    <div
                                        className={`fs-5 fw-semibold text-end ms-auto ${transaction.amount > 0 ? 'text-success-emphasis' : transaction.amount < 0 ? 'text-danger-emphasis' : 'text-body-secondary'}`}
                                        style={{ fontVariantNumeric: 'tabular-nums' }}
                                    >
                                        {transaction.amount > 0 && '+'}{transaction.amount == null ? undefined : formatAmount(transaction.amount)}
                                        {selectedAccount?.currency?.symbol && (
                                            <span className="small fw-normal ms-1">{selectedAccount.currency.symbol}</span>
                                        )}
                                    </div>
                                    <Dropdown align="end">
                                        <Dropdown.Toggle
                                            id={`transaction-actions-${transaction.id}`}
                                            size="sm"
                                            variant="outline-secondary"
                                            aria-label={`Actions for ${transaction.description || 'transaction'}`}
                                            disabled={!transaction.id || !transaction.created || !moment(transaction.created).isValid()}
                                        />
                                        <Dropdown.Menu>
                                            {!transaction.linkedExpenseId && !(transaction.amount > 0) && (
                                                <Dropdown.Item
                                                    as="button"
                                                    disabled={!selectedAccount?.currency?.id || !Number.isFinite(transaction.amount)}
                                                    onClick={() => setExpenseTransaction({ ...transaction, account: selectedAccount })}
                                                >
                                                    <FaPlus aria-hidden="true" className="me-2" />Create expense
                                                </Dropdown.Item>
                                            )}
                                            <Dropdown.Item as="button" disabled={!transaction.amount} onClick={() => setTransactionToLink(transaction)}>
                                                <FaLink aria-hidden="true" className="me-2" />Link
                                            </Dropdown.Item>
                                        </Dropdown.Menu>
                                    </Dropdown>
                                </Card.Body>
                            </Card>
                        )}
                    </SmartScroll>
                </Col>
            </Row>
            <AccountModal
                account={newAccount}
                currencies={currencies}
                isOpen={isModalOpen}
                onChange={onAccountChange}
                onClose={onModalClose}
                onSave={onAccountSave}
                isEditing={!!editingAccountId}
            />
            {expenseTransaction && (
                <CreateExpenseModal
                    transaction={expenseTransaction}
                    onClose={() => setExpenseTransaction(undefined)}
                    onCreated={linkedExpenseId => {
                        setTransactions(current => ({
                            ...current,
                            items: current.items.map(item => item.id === expenseTransaction.id ? { ...item, linkedExpenseId } : item),
                        }));
                        setExpenseTransaction(undefined);
                        toast('Success', 'Expense created and linked to the transaction.');
                    }}
                />
            )}
            {transactionToLink && (
                <LinkTransactionModal
                    transaction={{ ...transactionToLink, account: selectedAccount }}
                    onClose={() => setTransactionToLink(undefined)}
                    onLinked={linkedTransactionId => {
                        const sourceId = transactionToLink.id;
                        setTransactions(current => ({
                            ...current,
                            items: current.items.map(item => {
                                if (item.id === sourceId) return { ...item, linkedTransactionId };
                                if (item.id === linkedTransactionId) return { ...item, linkedTransactionId: sourceId };
                                return item;
                            }),
                        }));
                        setTransactionToLink(undefined);
                        toast('Success', 'Transactions linked.');
                    }}
                />
            )}
            <TransactionModal
                transaction={newTransaction}
                isOpen={isTransactionModalOpen}
                onChange={onTransactionChange}
                onClose={onTransactionModalClose}
                onSave={onTransactionSave}
            />
        </Container>
    );
};

export default AccountsPage;
