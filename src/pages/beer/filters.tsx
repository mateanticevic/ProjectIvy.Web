import React from 'react';
import { FormLabel, FormGroup } from 'react-bootstrap';
import AsyncSelect from 'react-select/async';

import { DateFormElement } from 'components';
import Select from 'components/select';
import { beerLoader } from 'utils/select-loaders';
import { ConsumationFilters } from 'types/beer';
import { Country } from 'types/common';
import { components } from 'types/ivy-types';
import YearNavigator from 'components/year-navigator';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';

type BeerBrand = components['schemas']['BeerBrand'];
type BeerServing = components['schemas']['BeerServing'];
type BeerStyle = components['schemas']['BeerStyle'];

interface Props {
    brands: BeerBrand[];
    countries: Country[];
    filters: ConsumationFilters;
    servings: BeerServing[];
    styles: BeerStyle[];
    onChange: (changed: Partial<ConsumationFilters>) => void;
}

export const Filters = ({ brands, countries, filters, onChange, servings, styles }: Props) => {
    const reactSelectStyles = useReactSelectStyles();
    return <React.Fragment>
        <DateFormElement
            label="From"
            onChange={date => onChange({ from: date ?? undefined })}
            value={filters.from}
        />
        <DateFormElement
            label="To"
            onChange={date => onChange({ to: date ?? undefined })}
            value={filters.to}
        />
        <YearNavigator
            year={filters?.from ? new Date(filters.from).getFullYear() : undefined}
            onChange={year => onChange({ from: `${year}-01-01`, to: `${year}-12-31` })}
        />
        <FormGroup>
            <FormLabel>Brand</FormLabel>
            <Select
                onChange={brandId => onChange({ brandId })}
                options={brands}
                selected={filters.brandId}
            />
        </FormGroup>
        <FormGroup>
            <FormLabel>Beer</FormLabel>
            <AsyncSelect
                defaultOptions
                loadOptions={beerLoader}
                onChange={x => onChange({ beerId: x.value })}
                styles={reactSelectStyles}
            />
        </FormGroup>
        <FormGroup>
            <FormLabel>Country</FormLabel>
            <Select
                onChange={countryId => onChange({ countryId })}
                options={countries}
                selected={filters.countryId}
            />
        </FormGroup>
        <FormGroup>
            <FormLabel>Serving</FormLabel>
            <Select
                onChange={x => onChange({ serving: x })}
                options={servings}
                selected={filters.serving}
            />
        </FormGroup>
        <FormGroup>
            <FormLabel>Style</FormLabel>
            <Select
                onChange={x => onChange({ styleId: x })}
                options={styles}
                selected={filters.styleId}
            />
        </FormGroup>
    </React.Fragment>;
};
