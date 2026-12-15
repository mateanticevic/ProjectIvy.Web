import React from 'react';
import { GoogleMap, useJsApiLoader } from '@react-google-maps/api';

interface Props {
    mapId?: string;
    children?: React.ReactNode;
    defaultCenter?: google.maps.LatLng | { lat?: number; lng?: number };
    defaultZoom?: number;
    refSet?: (map: google.maps.Map) => void;
    onClick?(event: google.maps.MapMouseEvent | google.maps.IconMouseEvent): void;
    onDragEnd?: () => void;
    onIdle?(): void;
    onBoundsChanged?(): void;
    onLoad?: (map: google.maps.Map) => void;
    onZoomChanged?(): void;
}

const isDarkTheme = (): boolean => {
    return document.documentElement.getAttribute('data-bs-theme') === 'dark';
};

const Map = ({ mapId, onBoundsChanged, onIdle, onDragEnd, onClick, onZoomChanged, defaultZoom, defaultCenter, children, onLoad: childrenOnload }: Props) => {
    const { isLoaded } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: 'AIzaSyC2Xp07hffemgAHYenBMKxeAeJ017nIbbk'
    });

    const containerStyle = {
        width: '100%',
        height: '100%'
    };

    const [, setMap] = React.useState<google.maps.Map | null>(null);
    const [, setIsDark] = React.useState(isDarkTheme());

    React.useEffect(() => {
        const observer = new MutationObserver(() => {
            setIsDark(isDarkTheme());
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-bs-theme'],
        });

        return () => observer.disconnect();
    }, []);

    const onLoad = React.useCallback((map: google.maps.Map) => {
        childrenOnload?.(map);
        map.setCenter((defaultCenter as google.maps.LatLng | google.maps.LatLngLiteral | undefined) ?? new google.maps.LatLng(0, 0));
        setMap(map);
    }, []);

    const onUnmount = React.useCallback(function callback() {
        setMap(null);
    }, []);

    const options: google.maps.MapOptions = {
        mapId,
        mapTypeControl: false,
        streetViewControl: false,
        zoomControl: false,
        colorScheme: 'LIGHT'
    };

    return isLoaded ?
        <GoogleMap
            zoom={defaultZoom ?? 15}
            mapContainerStyle={containerStyle}
            options={options}
            onClick={onClick}
            onDragEnd={onDragEnd}
            onIdle={onIdle}
            onBoundsChanged={onBoundsChanged}
            onLoad={onLoad}
            onUnmount={onUnmount}
            onZoomChanged={onZoomChanged}
        >
            {children}
        </GoogleMap>
        : <></>;
};

export default Map;
