import { components, paths } from 'types/ivy-types';

import * as api from '../config';

type DeleteGeohashQuery = paths['/Country/{countryId}/Geohash']['delete']['parameters']['query'];
type GetCityGeohashVisitedQuery = paths['/City/{cityId}/Geohash/Visited']['get']['parameters']['query'];
type GetCityQuery = paths['/City']['get']['parameters']['query'];
type GetCityDaysQuery = paths['/City/{cityId}/Days']['get']['parameters']['query'];
type GetFromToRouteQuery = paths['/City/{fromCityId}/To/{toCityId}/Route']['get']['parameters']['query'];

const deleteGeohashes = (cityId: string, query: DeleteGeohashQuery): Promise<number> => api.del(`city/${cityId}/geohash`, query);

const get = (filter?: GetCityQuery) => api.get('city', filter);

const getDays = (cityId: string, filter?: GetCityDaysQuery): Promise<string[]> => api.get(`city/${cityId}/days`, filter) as Promise<string[]>;

const getFromToRoute = (from: string, to: string, query?: GetFromToRouteQuery) => api.get(`city/${from}/to/${to}/route`, query, 120000);

const getGeohashes = (cityId: string) => api.get(`city/${cityId}/geohash`);

const getGeohashesVisited = (cityId: string, query: GetCityGeohashVisitedQuery) => api.get(`city/${cityId}/geohash/visited`, query);

const getVisited = (): Promise<components['schemas']['City'][]> => api.get('city/visited');

const postGeohashes = (cityId: string, geohashes: string[]): Promise<number> => api.post(`city/${cityId}/geohash`, geohashes);

const postVisited = (cityId: string): Promise<number> => api.post(`city/visited/${cityId}`);

const city = {
    deleteGeohashes,
    get,
    getDays,
    getFromToRoute,
    getGeohashes,
    getGeohashesVisited,
    getVisited,
    postGeohashes,
    postVisited,
};

export default city;
