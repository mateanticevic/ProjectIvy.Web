import type { ExpenseSavePayload } from 'types/expenses';
import * as api from '../config';
import { components, paths } from 'types/ivy-types';

type ExpenseSplitBinding = components['schemas']['ExpenseSplitBinding'];
type ExpensePagedView = components['schemas']['ExpensePagedView'];
type GetExpenseQuery = paths['/Expense']['get']['parameters']['query'];
type PostExpenseSplitPath = paths['/Expense/{valueId}/Split']['post']['parameters']['path'];

function get(filters?: GetExpenseQuery): Promise<ExpensePagedView> {
    return api.get('expense', filters);
}

function getCountByDay(filters) {
    return api.get('expense/count/byday', filters);
}

function getCountByDayOfWeek(filters) {
    return api.get('expense/count/bydayofweek', filters);
}

function getCountByMonth(filters) {
    return api.get('expense/count/bymonth', filters);
}

function getCountByMonthOfYear(filters) {
    return api.get('expense/count/bymonthofyear', filters);
}

function getCountByType(filters) {
    return api.get('expense/count/bytype', filters);
}

function getCountByYear(filters) {
    return api.get('expense/count/byyear', filters);
}

function getCountByVendor(filters) {
    return api.get('expense/count/byvendor', filters);
}

function getFiles(expenseId: string): Promise<components['schemas']['ExpenseFile'][]> {
    return api.get(`expense/${expenseId}/file`);
}

function getSum(filters) {
    return api.get('expense/sum', filters);
}

const getTopDescriptions = (filters) => api.get('expense/top/description', filters);

function getTypeCount(filters) {
    return api.get('expense/type/count', filters);
}

function getVendorCount(filters) {
    return api.get('expense/vendor/count', filters);
}

const getSumByCurrency = (filters) => api.get('expense/sum/byCurrency', filters);

const getSumByDay = (filters) => api.get('expense/sum/byDay', filters);

const getSumByDayOfWeek = (filters) => api.get('expense/sum/byDayOfWeek', filters);

const getSumByMonth = (filters) => api.get('expense/sum/byMonth', filters);

const getSumByMonthOfYear = (filters) => api.get('expense/sum/byMonthOfYear', filters);

const getSumByMonthOfYearByType = (filters) => api.get('expense/sum/byMonthOfYear/byType', filters);

const getSumByYear = (filters) => api.get('expense/sum/byYear', filters);

const getSumByYearByType = (filters) => api.get('expense/sum/byYear/byType', filters);

const post = (expense: ExpenseSavePayload): Promise<string> => api.post('expense', expense);

const postSplit = (expenseId: PostExpenseSplitPath['valueId'], payload: ExpenseSplitBinding): Promise<number> => api.post(`expense/${expenseId}/split`, payload);

const postExpenseFromFile = (file: File): Promise<string> => api.postFile('expense/fromFile', file);

const postFile = (expenseId: string, fileId: string, payload: components['schemas']['ExpenseFileBinding']): Promise<number> => api.post(`expense/${expenseId}/file/${fileId}`, payload);

const put = (expense: ExpenseSavePayload): Promise<boolean> => api.put(`expense/${expense.id}`, expense);

const expense = {
    get,
    getCountByDay,
    getCountByDayOfWeek,
    getCountByMonth,
    getCountByMonthOfYear,
    getCountByType,
    getCountByVendor,
    getCountByYear,
    getFiles,
    getTopDescriptions,
    getTypeCount,
    getVendorCount,
    getSum,
    getSumByCurrency,
    getSumByDay,
    getSumByDayOfWeek,
    getSumByMonth,
    getSumByMonthOfYear,
    getSumByMonthOfYearByType,
    getSumByYear,
    getSumByYearByType,
    post,
    postSplit,
    put,
    postExpenseFromFile,
    postFile,
};

export default expense;
