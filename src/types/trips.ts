import type { components } from './ivy-types';
import { Country } from './common';

export interface CountryListVisited {
    id: string;
    name: string;
    countriesNotVisited: Country[];
    countriesVisited: Country[];
}

export interface TripFilters {
    orderBy?: components['schemas']['TripSort'];
    search?: string;
    from: string;
    to: string;
    cityId: string[];
    countryId: string[];
    page: number;
    pageSize: number;
}
