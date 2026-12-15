import React, { useEffect, useState } from 'react';
import { Alert, Container, Form, Spinner, Table } from 'react-bootstrap';
import { useParams } from 'react-router-dom';
import { FaCheckCircle } from 'react-icons/fa';

import api from 'api/main';
import { Map } from 'components';
import { components } from 'types/ivy-types';

type Country = components['schemas']['Country'];
type City = components['schemas']['City'];

const mapId = import.meta.env.VITE_GOOGLE_MAPS_COUNTRY_MAP_ID || undefined;

const borderStyle = { strokeColor: '#0759bc', strokeWeight: 2.5, strokeOpacity: 1, fillOpacity: 0 };

const CountryMap = ({ name, code }: { name: string; code: string }) => {
    const [unavailable, setUnavailable] = useState(false);

    const showCountry = async (map: google.maps.Map) => {
        try {
            const { results } = await new google.maps.Geocoder().geocode({
                address: name,
                componentRestrictions: { country: code },
            });
            const country = results.find(result => result.types.includes('country'));
            if (!country) {
                setUnavailable(true);
                return;
            }
            map.fitBounds(country.geometry.viewport);
            if (mapId && map.getMapCapabilities().isDataDrivenStylingAvailable) {
                const layer = map.getFeatureLayer(google.maps.FeatureType.COUNTRY);
                if (layer.isAvailable) {
                    layer.style = ({ feature }) => (feature as google.maps.PlaceFeature).placeId === country.place_id
                        ? borderStyle : null;
                }
            }
        } catch {
            setUnavailable(true);
        }
    };

    return unavailable ? <p className="text-muted">Map unavailable for {name}.</p> : (
        <div className="panel-medium mb-3">
            <Map mapId={mapId} onLoad={showCountry} />
        </div>
    );
};

const CountryPage = () => {
    const { id } = useParams<{ id: string }>();
    const [country, setCountry] = useState<Country>();
    const [cities, setCities] = useState<City[]>([]);
    const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
    const [onlyVisited, setOnlyVisited] = useState(false);
    const [citySearch, setCitySearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!id) return;
        let active = true;
        setLoading(true);
        setError(false);
        setCountry(undefined);
        setCities([]);
        setVisitedIds(new Set());
        setOnlyVisited(false);
        setCitySearch('');

        Promise.all([api.country.getById(id), api.country.getCities(id, { PageAll: true }), api.city.getVisited()])
            .then(([countryResponse, citiesResponse, visitedCities]) => {
                if (!active) return;
                setCountry(countryResponse);
                setCities([...(citiesResponse.items ?? [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')));
                setVisitedIds(new Set(visitedCities.flatMap(city => city.id ? [city.id] : [])));
            })
            .catch(() => {
                if (active) setError(true);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => { active = false; };
    }, [id]);

    const isVisited = (city: City) => !!city.id && visitedIds.has(city.id);
    const query = citySearch.trim().toLowerCase();
    const visibleCities = cities.filter(city =>
        (!onlyVisited || isVisited(city)) && (!query || city.name?.toLowerCase().includes(query))
    );

    return (
        <Container>
            <h1>{country?.name ?? id}</h1>
            {country?.name && id && <CountryMap key={id} name={country.name} code={id} />}
            {cities.length > 0 &&
                <div className="d-flex align-items-center gap-3 mb-2">
                    <Form.Control
                        type="search"
                        aria-label="Search by city name"
                        placeholder="Search cities"
                        style={{ maxWidth: '20rem', minWidth: 0 }}
                        value={citySearch}
                        onChange={event => setCitySearch(event.target.value)}
                    />
                    <Form.Check
                        className="text-nowrap"
                        id="only-visited"
                        label="Only visited"
                        checked={onlyVisited}
                        onChange={event => setOnlyVisited(event.target.checked)}
                    />
                </div>
            }
            {loading ? <div role="status"><Spinner size="sm" aria-hidden="true" /> Loading cities…</div>
                : error ? <Alert variant="danger">Unable to load country cities. Please try again later.</Alert>
                    : visibleCities.length === 0 ? <p>{onlyVisited ? 'No visited cities found.' : 'No cities found.'}</p>
                        : <Table striped hover responsive aria-label="Cities">
                            <thead>
                                <tr>
                                    <th scope="col">City</th>
                                    <th scope="col">Time zone</th>
                                    <th scope="col" className="text-center">Visited</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleCities.map(city => (
                                    <tr key={city.id}>
                                        <td>{city.name}</td>
                                        <td>{city.timeZone ?? '—'}</td>
                                        <td className="text-center">
                                            {isVisited(city) &&
                                                <span role="img" aria-label="Visited" className="text-success">
                                                    <FaCheckCircle aria-hidden="true" />
                                                </span>
                                            }
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
            }
        </Container>
    );
};

export default CountryPage;
