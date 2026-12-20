import { formatNumber } from 'utils/format-helper';
import React from 'react';
import { Container, Card, Table, ToggleButtonGroup, ToggleButton, InputGroup, FormControl } from 'react-bootstrap';

import { Page } from 'pages/page';
import api from 'api/main';
import { BeerDraft, BrandFilters } from 'types/beer';
import { Country, PagedList } from 'types/common';
import { Select, Pagination } from 'components';
import { components } from 'types/ivy-types';

type Beer = components['schemas']['Beer'];
type BeerBrand = components['schemas']['BeerBrand'];
type BeerStyle = components['schemas']['BeerStyle'];

interface BeerFilters {
    page: number;
    pages?: number;
    pageSize: number;
}

interface State {
    beerFilters: BeerFilters;
    beers: PagedList<Beer>;
    brands: BeerBrand[];
    brandFilters: BrandFilters;
    countries: Country[];
    styles: BeerStyle[];
}

class BeerAdminPage extends Page<unknown, State> {
    state: State = {
        beerFilters: {
            page: 1,
            pageSize: 10,
        },
        beers: {
            count: 0,
            items: [],
        },
        brands: [],
        brandFilters: {},
        countries: [],
        styles: [],
    };

    componentDidMount() {
        this.onBrandFiltersChange();
        this.onBeerFiltersChange();

        api.country
            .getAll()
            .then(paged => this.setState({ countries: paged.items }));

        api.common
            .getBeerStyles()
            .then(styles => this.setState({ styles }));
    }

    onBeerChange(beer: Beer, update: BeerDraft) {
        const updated = {
            ...beer,
            ...update,
        };
        api.beer
            .putBeer(beer.id!, updated)
            .then();
    }

    onBeerFiltersChange(filter?: Partial<BeerFilters>) {
        const beerFilters = {
            ...this.state.beerFilters,
            ...filter,
        };
        this.setState({ beerFilters });

        api.beer
            .get(beerFilters)
            .then(beers => this.setState({ beers }));
    }

    onBrandChange(brand: BeerBrand, update: components['schemas']['BrandBinding']) {
        const updated = {
            ...brand,
            ...update,
        };
        api.beer
            .putBrand(brand.id!, updated)
            .then();
    }

    onBrandFiltersChange(update?: Partial<BrandFilters>) {
        const brandFilters = {
            ...this.state.brandFilters,
            ...update,
        };
        this.setState({ brandFilters });

        api.beer
            .getBrands(brandFilters)
            .then(brands => this.setState({ brands: brands.slice(0, 10) }));
    }

    render() {
        const { beerFilters, beers, brands, brandFilters, countries, styles } = this.state;
        return (
            <Container>
                <Card>
                    <Card.Header>Brands ({formatNumber(brands.length)})</Card.Header>
                    <Card.Body>
                        <Table>
                            {brands.map(brand =>
                                <tr key={brand.id}>
                                    <td>
                                        <FormControl
                                            type="text"
                                            defaultValue={brand.name ?? undefined}
                                            onChange={x => this.onBrandChange(brand, { name: x.target.value })}
                                        />
                                    </td>
                                    <td>
                                        <Select
                                            onChange={countryId => this.onBrandChange(brand, { countryId })}
                                            options={countries}
                                            selected={brand.country?.id}
                                        />
                                    </td>
                                </tr>
                            )}
                        </Table>
                    </Card.Body>
                    <Card.Footer>
                        Has country&nbsp;
                        <ToggleButtonGroup
                            type="radio"
                            name="options"
                            defaultValue={brandFilters.hasCountry}
                            size="sm"
                            onChange={hasCountry => this.onBrandFiltersChange({ hasCountry })}
                        >
                            <ToggleButton id="has-country-null" value="">Show all</ToggleButton>
                            <ToggleButton id="has-country-yes" value="true">Yes</ToggleButton>
                            <ToggleButton id="has-country-no" value="false">No</ToggleButton>
                        </ToggleButtonGroup>
                    </Card.Footer>
                </Card>
                <Card>
                    <Card.Header>Beers ({formatNumber(beers.count)})</Card.Header>
                    <Card.Body>
                        <Table>
                            {beers.items.map(beer =>
                                <tr key={beer.id}>
                                    <td>
                                        <FormControl
                                            type="text"
                                            defaultValue={beer.name ?? undefined}
                                            onChange={x => this.onBeerChange(beer, { name: x.target.value })}
                                        />
                                    </td>
                                    <td>
                                        <InputGroup>
                                            <FormControl
                                                type="number"
                                                value={beer.abv}
                                                onChange={x => this.onBeerChange(beer, { abv: x.target.value })}
                                            />
                                            <InputGroup.Text>‰</InputGroup.Text>
                                        </InputGroup>
                                    </td>
                                    <td>
                                        <Select
                                            onChange={styleId => this.onBeerChange(beer, { styleId })}
                                            options={styles}
                                            selected={beer.style?.id}
                                        />
                                    </td>
                                </tr>
                            )}
                        </Table>
                        <Pagination
                            page={beerFilters.page}
                            pages={beerFilters.pages ?? 0}
                            onPageChange={page => this.onBeerFiltersChange({ page })}
                        />
                    </Card.Body>
                </Card>
            </Container>
        );
    }
}

export default BeerAdminPage;