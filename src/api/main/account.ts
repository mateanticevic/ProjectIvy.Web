import { components, paths } from 'types/ivy-types';

import * as api from '../config';

type AccountPagedView = components['schemas']['AccountPagedView'];
type AccountBinding = components['schemas']['AccountBinding'];
type GetAccountQuery = paths['/Account']['get']['parameters']['query'];
type TransactionBinding = components['schemas']['TransactionBinding'];
type TransactionLinkResult = components['schemas']['TransactionLinkResult'];
type TransactionPagedView = components['schemas']['TransactionPagedView'];
type GetTransactionsQuery = paths['/Account/{accountId}/transaction']['get']['parameters']['query'];
type ImportTransactionsQuery = paths['/Account/{accountId}/transaction/import']['post']['parameters']['query'];

const get = (filters: GetAccountQuery): Promise<AccountPagedView> => api.get('account', filters);

const getTransactions = (
    accountId: string,
    filters?: GetTransactionsQuery
): Promise<TransactionPagedView> => api.get(`account/${accountId}/transaction`, filters);

const postTransaction = (accountId: string, data: TransactionBinding): Promise<number> => api.post(`account/${accountId}/transaction`, data);

const postImportTransactions = (accountId: string, file: File, parameters?: ImportTransactionsQuery): Promise<number> =>
    api.postFile(`account/${accountId}/transaction/import`, file, parameters);

const postLinkTransactions = (accountId: string): Promise<TransactionLinkResult> =>
    api.post(`account/${accountId}/transaction/link`);

const post = (account: AccountBinding): Promise<number> => api.post('account', account);

const put = (accountId: string, account: AccountBinding): Promise<number> => api.put(`account/${accountId}`, account);

const account = {
    get,
    getTransactions,
    postTransaction,
    postImportTransactions,
    postLinkTransactions,
    post,
    put,
};

export default account;
