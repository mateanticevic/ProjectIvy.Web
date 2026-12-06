import React, { useEffect, useState } from 'react';
import { Alert, Container, Spinner, Table } from 'react-bootstrap';
import { useParams } from 'react-router-dom';
import { FaCheckCircle } from 'react-icons/fa';

import api from 'api/main';
import { components } from 'types/ivy-types';

type Country = components['schemas']['Country'];
type City = components['schemas']['City'];

const CountryPage = () => {
    const { id } = useParams<{ id: string }>();
    const [country, setCountry] = useState<Country>();
    const [cities, setCities] = useState<City[]>([]);
    const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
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

    return (
        <Container>
            <h1>{country?.name ?? id}</h1>
            {loading ? <div role="status"><Spinner size="sm" aria-hidden="true" /> Loading cities…</div>
                : error ? <Alert variant="danger">Unable to load country cities. Please try again later.</Alert>
                    : cities.length === 0 ? <p>No cities found.</p>
                        : <Table striped hover responsive aria-label="Cities">
                            <thead>
                                <tr>
                                    <th scope="col">City</th>
                                    <th scope="col">Time zone</th>
                                    <th scope="col" className="text-center">Visited</th>
                                </tr>
                            </thead>
                            <tbody>
                                {cities.map(city => (
                                    <tr key={city.id}>
                                        <td>{city.name}</td>
                                        <td>{city.timeZone ?? '—'}</td>
                                        <td className="text-center">
                                            {city.id && visitedIds.has(city.id) &&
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
