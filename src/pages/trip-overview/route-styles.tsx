import React from 'react';
import colors from 'styles/color-tokens.module.scss';
import type { buildRoute, TravelMode } from './route';

function style(label: string, color: string, pattern: 'solid' | 'dashed' | 'dotted' = 'solid') {
    const dotted = pattern === 'dotted';
    const options: google.maps.PolylineOptions = pattern === 'solid'
        ? { strokeColor: color, strokeWeight: 4 }
        : {
            geodesic: false,
            strokeOpacity: 0,
            zIndex: 2,
            icons: [{
                icon: {
                    path: 'M 0,-1 0,1',
                    scale: dotted ? 0.5 : 4,
                    strokeColor: color,
                    strokeOpacity: 1,
                    strokeWeight: dotted ? 4 : 3,
                },
                offset: '0',
                repeat: dotted ? '9px' : '16px',
            }],
        };
    return { label, color, pattern, options };
}

export const routeStyles = {
    walk: style('On foot', colors.colorHoliday),
    bicycle: style('Bicycle', colors.colorVacation),
    car: style('Car', colors.colorPrimary),
    metro: style('Possible metro', colors.colorConference, 'dotted'),
    train: style('Possible train', colors.colorSickLeave),
    flight: style('Flight', colors.colorBusinessTrip, 'dashed'),
    unknown: style('Unclassified', colors.colorOffice),
} satisfies Record<TravelMode, ReturnType<typeof style>>;

export function RouteLegend({ route }: { route: ReturnType<typeof buildRoute> }) {
    const modes = new Set(route.filter(segment => segment.path.length > 1).map(segment => segment.mode));
    if (!modes.size) return null;
    return (
        <div className="route-legend">
            <small>Travel modes estimated from GPS</small>
            {[...modes].map(mode => {
                const { label, color, pattern } = routeStyles[mode];
                return <span key={mode}><i style={{ borderColor: color, borderTopStyle: pattern }} />{label}</span>;
            })}
        </div>
    );
}
