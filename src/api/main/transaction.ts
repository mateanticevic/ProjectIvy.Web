import { components, paths } from 'types/ivy-types';
import * as api from '../config';

type GetTransactionQuery = paths['/Transaction']['get']['parameters']['query'];
type TransactionWithAccountPagedView = components['schemas']['TransactionWithAccountPagedView'];

const get = (filters?: GetTransactionQuery): Promise<TransactionWithAccountPagedView> => api.get('transaction', filters);

type LinkParams = paths['/Transaction/{transactionId}/link/{linkedTransactionId}']['put']['parameters']['path'];

const link = ({ transactionId, linkedTransactionId }: LinkParams): Promise<number> =>
    api.put(`transaction/${transactionId}/link/${linkedTransactionId}`);

export default { get, link };
