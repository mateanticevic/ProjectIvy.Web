import * as urlHelper from 'utils/url-helper';
import { redirectToLogin } from 'utils/auth-helper';
import { httpContentType } from './http-content-type';
import { httpHeader } from './http-header';
import { httpMethod } from './http-method';
import { httpStatus } from './http-status';

function handleResponse(response) {
    const contentType = response.headers.get(httpHeader.CONTENT_TYPE);

    if (response.ok) {
        if (contentType && contentType.indexOf(httpContentType.JSON) !== -1) {
            return response.json();
        } else if (contentType && contentType.indexOf(httpContentType.TEXT) !== -1) {
            return response.text();
        } else {
            return response.status;
        }
    } else if (response.status == httpStatus.UNAUTHORIZED) {
        document.cookie=`AccessToken=;path=/;expires=Thu, 01 Jan 1970 00:00:00 UTC;domain=${import.meta.env.VITE_ACCESS_TOKEN_COOKIE_DOMAIN}`;
        redirectToLogin();
        return new Promise<never>(() => {});
    } else {
        throw new Error(response.status);
    }
}

type FetchOptions = NonNullable<Parameters<typeof fetch>[1]>;
type QueryParameters = object | string | null;

function apiPath(resource: string, parameters?: QueryParameters) {
    let url = getBaseApiPath() + resource;
    if (parameters) {
        // url = url + urlHelper.jsonToQueryString(parameters);
        url = url + '?' + urlHelper.jsonToQueryString(parameters);
    }

    return url;
}

function fetchWithTimeout(url, options, timeout: number) {
    return Promise.race([
        fetch(url, options),
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), timeout)
        )
    ]);
}

const getBaseApiPath = () => `${import.meta.env.VITE_API_URL}/`;

export function get(resource: string, parameters?: QueryParameters, timeout?: number) {

    const headers = new Headers();

    const init: FetchOptions = {
        cache: 'default',
        credentials: 'include',
        headers,
        method: httpMethod.GET,
        mode: 'cors',
    };

    return fetchWithTimeout(apiPath(resource, parameters), init, timeout ?? 60000).then(handleResponse);
}

export function del(resource: string, parameters?: QueryParameters, json?: object) {

    const headers = new Headers();
    if (json !== undefined) {
        headers.append(httpHeader.CONTENT_TYPE, httpContentType.JSON);
    }

    const init: FetchOptions = {
        credentials: 'include',
        headers,
        method: httpMethod.DELETE,
        body: JSON.stringify(json),
        mode: 'cors',
    };

    return fetch(apiPath(resource, parameters), init).then(handleResponse);
}

export function patch(resource: string, json?: object, parameters?: string) {

    const headers = new Headers();
    headers.append(httpHeader.CONTENT_TYPE, httpContentType.JSON);

    const init: FetchOptions = {
        body: JSON.stringify(json),
        cache: 'default',
        credentials: 'include',
        headers,
        method: httpMethod.PATCH,
        mode: 'cors',
    };

    return fetch(apiPath(resource, parameters), init).then(handleResponse);
}

export function post(resource: string, json?: object, parameters?: string | object) {

    const headers = new Headers();
    headers.append(httpHeader.CONTENT_TYPE, httpContentType.JSON);

    const init: FetchOptions = {
        body: JSON.stringify(json),
        cache: 'default',
        credentials: 'include',
        headers,
        method: httpMethod.POST,
        mode: 'cors',
    };

    return fetch(apiPath(resource, parameters), init).then(handleResponse);
}

export function postFile(resource: string, file: File | FormData, parameters?: object) {

    const headers = new Headers();
    if (file instanceof File) headers.append(httpHeader.CONTENT_TYPE, file.type);

    const init: FetchOptions = {
        body: file,
        cache: 'default',
        credentials: 'include',
        headers,
        method: httpMethod.POST,
        mode: 'cors',
    };

    return fetch(apiPath(resource, parameters), init).then(handleResponse);
}

export function put(resource: string, json?: object) {

    const headers = new Headers();
    headers.append(httpHeader.CONTENT_TYPE, httpContentType.JSON);

    const init: FetchOptions = {
        body: JSON.stringify(json),
        cache: 'default',
        credentials: 'include',
        headers,
        method: httpMethod.PUT,
        mode: 'cors',
    };

    return fetch(apiPath(resource), init).then(handleResponse);
}
