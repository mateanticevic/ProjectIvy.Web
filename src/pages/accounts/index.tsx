import React, { useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { useDropzone } from 'react-dropzone';
import { getFilesFromEvent } from 'utils/dropzone-helper';
import { Button, ButtonGroup, Card, Col, Container, FormControl, FormGroup, FormLabel, Row } from 'react-bootstrap';
import { RiPlayListAddLine } from 'react-icons/ri';
import AsyncSelect from 'react-select/async';

import api from 'api/main';
import { SmartScroll } from 'components';
import BankAccounts from './bank-accounts';
import AccountModal from './account-modal';
import TransactionModal from './transaction-modal';
import { components } from 'types/ivy-types';
import moment from 'moment';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';
import { formatAmount } from 'utils/format-helper';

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

type AccountBinding = components['schemas']['AccountBinding'];

type TransactionBinding = {
    amount: string;
    date: string;
};

const AccountsPage: React.FC<{ toast: (title: string, message: string) => void }> = ({ toast }) => {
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
    const [transactionsPage, setTransactionsPage] = useState(1);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
    const [newAccount, setNewAccount] = useState<AccountBinding>({
        name: '',
        active: true,
    });
    const [newTransaction, setNewTransaction] = useState<TransactionBinding>({
        amount: '',
        date: moment().format('YYYY-MM-DD'),
    });
    const [currencies, setCurrencies] = useState<Currency[]>([]);
    const [isSavingAccount, setIsSavingAccount] = useState(false);
    const [accountSaveFailed, setAccountSaveFailed] = useState(false);
    const [accountsRevision, setAccountsRevision] = useState(0);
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
    }, [accountFilter, selectedBanks, debouncedSearch, accountsRevision]);

    const onAccountSelected = async (account: Account) => {
        selectedAccountId.current = account.id;
        const response = await api.account.getTransactions(account.id!);
        setSelectedAccount(account);
        setTransactions({
            count: response.count ?? 0,
            items: response.items ?? []
        });
        setTransactionsPage(1);
    };

    const onRelinkTransactions = async (account: Account) => {
        const { id, name } = account;
        if (!id || relinkingAccountIds.has(id)) return;

        setRelinkingAccountIds(current => new Set(current).add(id));
        try {
            const { linkedCount, unlinkedCount, totalTransactionCount } = await api.account.postLinkTransactions(id);
            const counts = [
                linkedCount == null ? '' : `${linkedCount} linked`,
                unlinkedCount == null ? '' : `${unlinkedCount} unlinked`,
                totalTransactionCount == null ? '' : `${totalTransactionCount} total`,
            ].filter(Boolean).join(', ');
            toast('Success', `Transactions re-linked for ${name}.${counts ? ` ${counts}.` : ''}`);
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
                const response = await api.account.getTransactions(accountId);
                if (selectedAccountId.current === accountId) {
                    setTransactions({ count: response.count ?? 0, items: response.items ?? [] });
                    setTransactionsPage(1);
                }
            } catch {
                toast('Failed', 'Transactions imported, but the transaction list could not be refreshed.');
            } finally {
                setIsImporting(false);
            }
        },
        onError: () => toast('Failed', 'Failed to read the CSV file.')
    });

    const getNextPage = async () => {
        if (!selectedAccount?.id) return;

        const nextPage = transactionsPage + 1;
        const response = await api.account.getTransactions(selectedAccount.id!, { Page: nextPage });
        setTransactionsPage(nextPage);
        setTransactions({
            count: response.count ?? 0,
            items: [...transactions.items, ...(response.items ?? [])]
        });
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
        setNewAccount(account => ({ ...account, ...changed }));
    };

    const onModalClose = () => {
        setIsModalOpen(false);
        setAccountSaveFailed(false);
        setNewAccount({ name: '', active: true });
    };

    const onAccountSave = async () => {
        const name = newAccount.name?.trim();
        if (isSavingAccount || !name || !newAccount.currencyId) return;

        setIsSavingAccount(true);
        setAccountSaveFailed(false);
        try {
            await api.account.post({
                ...newAccount,
                name,
                iban: newAccount.iban?.trim() || undefined,
            });
            onModalClose();
            setAccountsRevision(revision => revision + 1);
            toast('Success', 'Account created successfully.');
        } catch {
            setAccountSaveFailed(true);
        } finally {
            setIsSavingAccount(false);
        }
    };

    const onTransactionChange = (changed: Partial<TransactionBinding>) => {
        setNewTransaction({ ...newTransaction, ...changed });
    };

    const onTransactionModalClose = () => {
        setIsTransactionModalOpen(false);
        setNewTransaction({
            amount: '',
            date: moment().format('YYYY-MM-DD')
        });
    };

    const onTransactionSave = async () => {
        try {
            if (!selectedAccount?.id) return;

            await api.account.postTransaction(selectedAccount.id, {
                amount: parseFloat(newTransaction.amount),
                created: newTransaction.date
            } as Transaction);

            // Refresh transactions after saving
            const response = await api.account.getTransactions(selectedAccount.id);
            setTransactions({
                count: response.count ?? 0,
                items: response.items ?? []
            });
            setTransactionsPage(1);
            setIsTransactionModalOpen(false);
            setNewTransaction({
                amount: '',
                date: moment().format('YYYY-MM-DD')
            });
        } catch (error) {
            console.error('Failed to create transaction:', error);
        }
    };

    const accountsByBank = _.groupBy(accounts.items, a => a.bank?.id);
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
                    {selectedAccount && (
                        <div className="d-flex gap-2 mb-3">
                            <Button
                                variant="primary"
                                className="flex-grow-1"
                                onClick={() => setIsTransactionModalOpen(true)}
                            >
                                New Transaction
                            </Button>
                            {selectedAccount.transactionSource != null && (
                                <div {...getRootProps()}>
                                    <input {...getInputProps()} />
                                    <Button variant="primary" onClick={open} disabled={isImporting}>
                                        {isImporting ? 'Importing...' : 'Import Transactions'}
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                    <SmartScroll
                        dataLength={transactions.items.length}
                        hasMore={transactions.items.length < transactions.count}
                        onLoadMore={getNextPage}
                    >
                        {transactions.items.map((transaction, index) =>
                            <Card key={index}>
                                <Card.Body className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                                    <div className="flex-grow-1" style={{ minWidth: 0, flexBasis: '50%' }}>
                                        <time dateTime={moment(transaction.created).format('YYYY-MM-DD')} className="d-block small text-body-secondary mb-1">
                                            {moment(transaction.created).format('D MMM YYYY')}
                                        </time>
                                        <div className="fw-medium text-break">
                                            {transaction.description || 'Transaction'}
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
                isSaving={isSavingAccount}
                saveFailed={accountSaveFailed}
            />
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
