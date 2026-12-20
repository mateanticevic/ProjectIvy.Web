import { formatNumber } from 'utils/format-helper';
import React from 'react';
import { Col, FormSelect, FormControl, FormLabel, FormGroup, Container, Modal, Card, Row, ProgressBar, Button, ButtonGroup, Dropdown, Badge } from 'react-bootstrap';
import ReactSelect from 'react-select';
import AsyncSelect from 'react-select/async';
import { Chart } from 'react-google-charts';
import _ from 'lodash';
import moment from 'moment';
import { RiFullscreenLine, RiPlayListAddLine } from 'react-icons/ri';

import TripModal from './trip-modal';
import StayModal from './stay-modal';
import TripItem from './trip-item';
import YearTrips from './year-trips';
import type { DistributionDatum } from 'components/distribution-card';
import Spinner from 'components/spinner';
import api from 'api/main';
import { CountryListVisited, TripFilters } from 'types/trips';
import { DatetimeInput, DistributionCard, FlagIcon, SmartScroll } from 'components';
import { Page } from '../page';
import { PagedList } from 'types/common';
import { cityLoader } from 'utils/select-loaders';
import { components } from 'types/ivy-types';
import { getReactSelectStyles, isDarkTheme } from 'utils/react-select-dark-theme';
import colorTokens from 'styles/color-tokens.module.scss';

type Trip = components['schemas']['Trip'];
type TripBinding = components['schemas']['TripBinding'];
type StayBinding = components['schemas']['StayBinding'];
type Stay = components['schemas']['Stay'];

const GEOHASH_PRECISIONS = [1, 2, 3, 4, 5, 6, 7];

interface GeohashCoverage {
    precision: number;
    visited: number;
}

interface State {
    countries: [];
    countriesVisited: components['schemas']['Country'][];
    daysByYear: DistributionDatum[];
    filters: TripFilters;
    geohashCoverage: GeohashCoverage[] | null;
    isMapOpen: boolean;
    isModalOpen: boolean;
    isStayModalOpen: boolean;
    lists: CountryListVisited[];
    trip: TripBinding;
    stay: Stay;
    trips: PagedList<Trip>;
    tripIsBeingAdded: boolean;
    stayIsBeingAdded: boolean;
    tripsAreLoading: boolean;
}

class TripsPage extends Page<unknown, State> {

    reactSelectStyles = getReactSelectStyles(isDarkTheme());

    state: State = {
        countries: [],
        countriesVisited: [],
        daysByYear: [],
        filters: {
            pageSize: 10,
            page: 1,
            cityId: [],
            countryId: [],
        },
        geohashCoverage: null,
        isMapOpen: false,
        isModalOpen: false,
        isStayModalOpen: false,
        lists: [],
        trip: {
            cityIds: [],
        },
        stay: {
            date: null,
            countryId: null,
            cityId: null,
        },
        trips: { count: 0, items: [] },
        tripIsBeingAdded: false,
        stayIsBeingAdded: false,
        tripsAreLoading: true,
    };

    searchTimeout?: number;

    applySearch = (search: string) => {
        window.clearTimeout(this.searchTimeout);
        if (search !== (this.state.filters.search ?? '')) {
            this.searchTimeout = window.setTimeout(() => this.onFiltersChanged({ search }), 300);
        }
    };

    componentWillUnmount() {
        window.clearTimeout(this.searchTimeout);
    }

    componentDidMount() {
        api.country
            .getAll()
            .then(countries => this.setState({ countries: countries.items }));
        this.onFiltersChanged();

        api.trip.getDaysByYear()
            .then(daysByYear => this.setState({ daysByYear }));

        this.loadVisited();
        this.loadGeohashCoverage();
    }

    render() {
        const { countries, countriesVisited, filters, geohashCoverage, lists, trips, tripIsBeingAdded, stayIsBeingAdded } = this.state;

        const chartData = countriesVisited.map(x => [x.name]);

        const renderMap = () => (
            <Chart
                width="100%"
                height="100%"
                chartType="GeoChart"
                data={chartData}
                options={{ backgroundColor: colorTokens.colorBackground, defaultColor: colorTokens.colorPrimary }}
            />
        );

        const tripsByYear = _.groupBy(trips.items, trip => moment(trip.timestampStart).year());
        const years = Object.keys(tripsByYear).sort().reverse();

        return (
            <Container>
                <Row>
                    <Col lg={3}>
                        <Card>
                            <Card.Body>
                                <div className="form-grid mb-3">
                                    <Dropdown as={ButtonGroup}>
                                        <Button
                                            variant="primary"
                                            onClick={() => this.setState({ isModalOpen: true })}>
                                            <RiPlayListAddLine /> New trip
                                        </Button>
                                        <Dropdown.Toggle split id="trip-actions" aria-label="More trip actions" />
                                        <Dropdown.Menu>
                                            <Dropdown.Item onClick={() => this.setState({ isStayModalOpen: true })}>
                                                Add Stay
                                            </Dropdown.Item>
                                        </Dropdown.Menu>
                                    </Dropdown>
                                </div>
                                <FormControl
                                    type="search"
                                    aria-label="Search trips"
                                    placeholder="Search trips"
                                    defaultValue={new URLSearchParams(window.location.search).get('search') ?? ''}
                                    onChange={event => this.applySearch(event.target.value.trim())}
                                />
                                {(['from', 'to'] as const).map(key => (
                                    <FormGroup key={key}>
                                        <FormLabel htmlFor={`trip-${key}`}>{key === 'from' ? 'From' : 'To'}</FormLabel>
                                        <DatetimeInput
                                            inputProps={{ id: `trip-${key}`, placeholder: 'YYYY-MM-DD' }}
                                            value={filters[key]}
                                            onChange={date => this.onFiltersChanged({ [key]: date })}
                                        />
                                    </FormGroup>
                                ))}
                                <FormGroup>
                                    <FormLabel>Country</FormLabel>
                                    <ReactSelect
                                        isMulti
                                        options={countries.map(x => ({ value: x.id, label: x.name }))}
                                        onChange={countries => this.onFiltersChanged({ countryId: countries ? countries.map(x => x.value) : [] })}
                                        value={countries.filter(c => filters.countryId.includes(c.id)).map(x => ({ value: x.id, label: x.name }))}
                                        styles={this.reactSelectStyles}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel>City</FormLabel>
                                    <AsyncSelect
                                        defaultOptions
                                        isMulti
                                        loadOptions={cityLoader}
                                        onChange={cities => this.onFiltersChanged({ cityId: cities ? cities.map(x => x.value) : [] })}
                                        styles={this.reactSelectStyles}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel htmlFor="trip-sort">Sort by</FormLabel>
                                    <FormSelect
                                        id="trip-sort"
                                        value={filters.orderBy ?? 'date'}
                                        onChange={event => this.onFiltersChanged({ orderBy: event.target.value === 'duration' ? 'duration' : 'date' })}
                                    >
                                        <option value="date">Time (newest first)</option>
                                        <option value="duration">Duration (longest first)</option>
                                    </FormSelect>
                                </FormGroup>
                            </Card.Body>
                        </Card>
                    </Col>
                    <Col lg={6}>
                        <Row>
                            <Col lg={12}>
                                {/*                                 <Card>
                                    <Card.Header>
                                        <Row>
                                            <Col xs={10}>Trips ({formatNumber(trips.count)})</Col>
                                            <Col xs={2}>
                                                <Button
                                                    className="pull-right"
                                                    variant="primary"
                                                    size="sm"
                                                    onClick={() => this.setState({ isModalOpen: true })}
                                                >
                                                    <FaPlus /> New
                                                </Button>
                                            </Col>
                                        </Row>
                                    </Card.Header>
                                    <Card.Body>
                                        <Row>
                                            <Col lg={12}>
                                                <TableWithSpinner isLoading={this.state.tripsAreLoading}>
                                                    {trips.items.map(trip => <TripRow key={trip.id} trip={trip} />)}
                                                </TableWithSpinner>
                                            </Col>
                                        </Row>
                                        <Row>
                                            <Col lg={12}>
                                                <Pagination
                                                    page={filters.page}
                                                    pages={Math.ceil(trips.count / filters.pageSize)}
                                                    onPageChange={page => this.onFiltersChanged({ page })}
                                                />
                                            </Col>
                                        </Row>
                                    </Card.Body>
                                </Card> */}
                                <SmartScroll
                                    dataLength={trips.items.length}
                                    hasMore={filters.page * filters.pageSize < trips.count}
                                    isLoading={this.state.tripsAreLoading}
                                    onLoadMore={this.getNextPage}
                                >
                                    {filters.orderBy === 'duration' ? trips.items.map(trip =>
                                        <TripItem key={trip.id} trip={trip} showYear />
                                    ) : years.map(year =>
                                        <YearTrips
                                            key={year}
                                            year={year}
                                            trips={tripsByYear[year]}
                                        />
                                    )}
                                </SmartScroll>
                            </Col>
                        </Row>
                    </Col>
                    <Col lg={3}>
                        <Card>
                            <Card.Header>Map</Card.Header>
                            <Card.Body className="position-relative">
                                <div className="ratio ratio-16x9">
                                    {renderMap()}
                                </div>
                                <button
                                    type="button"
                                    className="border-0 bg-transparent text-body position-absolute top-0 start-0 w-100 h-100 d-flex justify-content-end p-2"
                                    aria-label="View map fullscreen"
                                    onClick={() => this.setState({ isMapOpen: true })}>
                                    <RiFullscreenLine />
                                </button>
                            </Card.Body>
                        </Card>
                        <Card>
                            <Card.Header>Countries</Card.Header>
                            <Card.Body>
                                <ol reversed className="panel-countries overflow-auto mb-0 list-unstyled">
                                    {countriesVisited.slice().reverse().map((country, index) => (
                                        <li key={country.id} className="d-flex align-items-center gap-2 py-1">
                                            <span className="flex-shrink-0 text-end" style={{ width: '2.5rem' }}>
                                                {countriesVisited.length - index}.
                                            </span>
                                            <FlagIcon
                                                code={country.id ?? ''}
                                                country={country.name ?? ''}
                                                className="flex-shrink-0"
                                            />
                                            {country.name}
                                        </li>
                                    ))}
                                </ol>
                            </Card.Body>
                        </Card>
                        {lists.length > 0 &&
                            <Card>
                                <Card.Header>Groups</Card.Header>
                                <Card.Body>
                                    {lists.map(list =>
                                        <ProgressBar
                                            key={list.id}
                                            className="position-relative bg-secondary"
                                            now={list.countriesVisited.length * 100 / (list.countriesVisited.length + list.countriesNotVisited.length)}
                                            label={
                                                <span className="position-absolute start-0 w-100 text-center text-truncate">
                                                    {list.name} ({list.countriesVisited.length}/{list.countriesVisited.length + list.countriesNotVisited.length})
                                                </span>
                                            }
                                        />
                                    )}
                                </Card.Body>
                            </Card>
                        }
                        <Card>
                            <Card.Header>Geohash</Card.Header>
                            <Card.Body>
                                {geohashCoverage === null &&
                                    <div className="text-center" role="status" aria-label="Loading geohash coverage">
                                        <Spinner size="2x" />
                                    </div>
                                }
                                {geohashCoverage?.length === 0 && 'Could not load geohash coverage.'}
                                {geohashCoverage?.filter(({ precision }) => precision <= 2).map(({ precision, visited }) => {
                                    const percent = Math.round(visited * 100 / 32 ** precision);
                                    return (
                                        <div key={precision}>
                                            <small>P{precision}</small>
                                            <ProgressBar
                                                now={percent}
                                                label={`${percent}%`}
                                            />
                                        </div>
                                    );
                                })}
                                {!!geohashCoverage?.length &&
                                    <div className="d-flex flex-wrap gap-1 mt-2">
                                        {geohashCoverage.filter(({ precision }) => precision >= 3).map(({ precision, visited }) =>
                                            <div key={precision} className="d-inline-flex flex-column align-items-center">
                                                <small>P{precision}</small>
                                                <Badge bg="primary">{formatNumber(visited)}</Badge>
                                            </div>
                                        )}
                                    </div>
                                }
                            </Card.Body>
                        </Card>
                        <DistributionCard
                            data={this.state.daysByYear}
                            name="Days"
                            unit=" days"
                        />
                    </Col>
                </Row>
                <Modal fullscreen show={this.state.isMapOpen} onHide={() => this.setState({ isMapOpen: false })}>
                    <Modal.Header closeButton>
                        <Modal.Title>Map</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>{renderMap()}</Modal.Body>
                </Modal>
                <TripModal
                    buttonIsLoading={tripIsBeingAdded}
                    onClose={() => this.setState({ isModalOpen: false })}
                    onChange={this.onTripChanged}
                    onSave={this.onTripSave}
                    isOpen={this.state.isModalOpen}
                />
                <StayModal
                    buttonIsLoading={stayIsBeingAdded}
                    onClose={() => this.setState({ isStayModalOpen: false })}
                    onChange={this.onStayChanged}
                    onSave={this.onStaySave}
                    isOpen={this.state.isStayModalOpen}
                    countries={countries}
                    stay={this.state.stay}
                />
            </Container>
        );
    }

    getNextPage = () => {
        if (this.state.tripsAreLoading) return;
        this.onFiltersChanged({
            page: this.state.filters.page + 1,
        });
    };

    loadGeohashCoverage = () => {
        Promise.all(GEOHASH_PRECISIONS.map(precision =>
            api.geohash.getUniqueCount({ Precision: precision })
                .then(visited => ({ precision, visited: Number(visited) }))
        )).then(geohashCoverage => this.setState({ geohashCoverage }))
            .catch(() => this.setState({ geohashCoverage: [] }));
    };

    loadVisited = () => {
        api.country
            .getListsVisited()
            .then(lists => this.setState({ lists }));
    };

    onFiltersChanged = (filterValue?: Partial<TripFilters>) => {
        const filters: TripFilters = this.resolveFilters(this.state.filters, filterValue);
        filters.page = filterValue?.page ?? 1;
        if (!filters.from) delete filters.from;
        if (!filters.to) delete filters.to;
        if (!filterValue) {
            const query = new URLSearchParams(window.location.search);
            filters.search = query.get('search') ?? '';
            filters.countryId = query.getAll('countryId');
            filters.cityId = query.getAll('cityId');
        }

        if (filters.orderBy !== 'duration') delete filters.orderBy;
        if (!filters.search) delete filters.search;

        const state = { ...filters };
        delete state.page;
        delete state.pageSize;

        this.setState({
            filters,
            tripsAreLoading: true,
        });
        this.pushHistoryState(state);

        api.trip
            .get(filters)
            .then(trips => this.setState(current => current.filters === filters ? {
                trips: {
                    count: trips.count,
                    items: filters.page === 1 ? trips.items : [...current.trips.items, ...trips.items],
                },
                tripsAreLoading: false,
            } : null));

        const { orderBy, ...countryFilters } = filters;
        api.country
            .getVisited(countryFilters)
            .then(countriesVisited => this.setState(current => current.filters === filters ? { countriesVisited } : null));
    };

    onTripChanged = (changedValue: Partial<TripBinding>) => {
        this.setState({
            trip: {
                ...this.state.trip,
                ...changedValue,
            },
        });
    };

    onTripSave = () => {
        this.setState({ tripIsBeingAdded: true });
        api.trip
            .post(this.state.trip)
            .then(() => {
                this.setState({
                    isModalOpen: false,
                    tripIsBeingAdded: false,
                });
                this.onFiltersChanged();
                this.loadVisited();
            });
    };

    onStayChanged = (changedValue: Partial<StayBinding>) => {
        this.setState({
            stay: {
                ...this.state.stay,
                ...changedValue,
            },
        });
    };

    onStaySave = () => {
        this.setState({ stayIsBeingAdded: true });
        const { stay } = this.state;
        const stayBinding = {
            from: stay.from,
            to: stay.to,
            cityId: stay.city?.id,
            countryId: stay.city?.country?.id,
            isBooked: stay.isBooked ?? false,
        };
        api.stay
            .post(stayBinding)
            .then(() => {
                this.setState({
                    isStayModalOpen: false,
                    stayIsBeingAdded: false,
                    stay: {
                        from: null,
                        to: null,
                        countryId: null,
                        cityId: null,
                    },
                });
                this.onFiltersChanged();
                this.loadVisited();
            });
    };
}

export default TripsPage;
