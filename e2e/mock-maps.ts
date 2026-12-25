export function installMockMaps() {
    class LatLng {
        constructor(private latitude: number, private longitude: number) {}
        lat() { return this.latitude; }
        lng() { return this.longitude; }
        equals(other: LatLng) { return this.lat() === other.lat() && this.lng() === other.lng(); }
    }

    class LatLngBounds {
        private points: LatLng[] = [];

        extend(point: LatLng | { lat: number; lng: number }) {
            this.points.push(point instanceof LatLng ? point : new LatLng(point.lat, point.lng));
            return this;
        }

        isEmpty() { return this.points.length === 0; }
        getNorthEast() {
            return new LatLng(Math.max(...this.points.map(point => point.lat())), Math.max(...this.points.map(point => point.lng())));
        }
        getSouthWest() {
            return new LatLng(Math.min(...this.points.map(point => point.lat())), Math.min(...this.points.map(point => point.lng())));
        }
        toJSON() {
            return { south: this.getSouthWest().lat(), west: this.getSouthWest().lng(), north: this.getNorthEast().lat(), east: this.getNorthEast().lng() };
        }
        getCenter() {
            const northEast = this.getNorthEast();
            const southWest = this.getSouthWest();
            return new LatLng((northEast.lat() + southWest.lat()) / 2, (northEast.lng() + southWest.lng()) / 2);
        }
    }

    const listeners = new Map<object, Map<string, Set<(data?: object) => void>>>();
    const emit = (target: object, event: string, data?: object) => listeners.get(target)?.get(event)?.forEach(callback => callback(data));

    class MockMap {
        private center = new LatLng(0, 0);
        private zoom = 0;
        private bounds?: LatLngBounds;
        readonly container: HTMLElement;

        constructor(container: HTMLElement, private options?: { mapId?: string }) {
            this.container = container;
            window.addEventListener('test-map-bounds', event => {
                const bounds = (event as CustomEvent).detail;
                this.bounds = new LatLngBounds().extend({ lat: bounds.south, lng: bounds.west }).extend({ lat: bounds.north, lng: bounds.east });
                emit(this, 'bounds_changed');
                if (bounds.idle !== false) emit(this, 'idle');
            });
            container.setAttribute('role', 'region');
            container.setAttribute('aria-label', 'Map');
        }

        setOptions(options: { cameraControl?: boolean }) {
            if (options.cameraControl !== undefined) this.container.dataset.cameraControl = String(options.cameraControl);
        }
        getMapCapabilities() {
            return { isDataDrivenStylingAvailable: this.options?.mapId === 'test-country-map' && !localStorage.getItem('disableBoundaries') };
        }
        getFeatureLayer(type: string) {
            const { dataset } = this.container;
            return {
                isAvailable: type === 'COUNTRY',
                set style(style: (params: { feature: { placeId: string } }) => object | null) {
                    dataset.selected = JSON.stringify(style({ feature: { placeId: 'croatia' } }));
                    dataset.neighbor = JSON.stringify(style({ feature: { placeId: 'slovenia' } }));
                },
            };
        }
        setCenter(center: LatLng | { lat: number; lng: number }) {
            this.container.dataset.center = JSON.stringify(center);
            this.center = center instanceof LatLng ? center : new LatLng(center.lat, center.lng);
        }
        getBounds() {
            return this.bounds ?? new LatLngBounds()
                .extend({ lat: this.center.lat() - 0.001, lng: this.center.lng() - 0.001 })
                .extend({ lat: this.center.lat() + 0.001, lng: this.center.lng() + 0.001 });
        }
        getCenter() { return this.center; }
        setZoom(zoom: number) { this.zoom = zoom; }
        getZoom() { return this.zoom; }
        fitBounds(bounds: LatLngBounds) {
            this.center = bounds.getCenter();
            this.container.dataset.fittedBounds = JSON.stringify(bounds);
        }
    }

    class Overlay {
        setMap(map?: MockMap) { void map; }
        setOptions(options?: object) { void options; }
        setPosition() {}
        setIcon() {}
        setTitle(title: string) { void title; }
        setAnimation() {}
        setPath() {}
        setBounds(bounds?: object) { void bounds; }
    }

    class Rectangle extends Overlay {
        private element = document.createElement('div');
        constructor(options: { map?: MockMap; bounds?: object }) {
            super();
            this.setBounds(options.bounds);
            this.setMap(options.map);
        }
        setBounds(bounds?: object) { this.element.dataset.rectangle = JSON.stringify(bounds); }
        setOptions(options?: object) { this.element.dataset.options = JSON.stringify(options); }
        setMap(map?: MockMap) {
            this.element.remove();
            map?.container.appendChild(this.element);
        }
    }

    const maps = {
        version: 'mock',
        importLibrary: async () => maps,
        Map: MockMap,
        FeatureType: { COUNTRY: 'COUNTRY' },
        Geocoder: class {
            async geocode({ address, componentRestrictions }: { address: string; componentRestrictions: { country: string } }) {
                if (address !== 'Croatia' || componentRestrictions.country !== 'HR') return { results: [] };
                const viewport = new LatLngBounds().extend({ lat: 42, lng: 13 }).extend({ lat: 47, lng: 19 });
                return { results: [{ types: ['country'], place_id: 'croatia', geometry: { viewport } }] };
            }
        },
        LatLng,
        LatLngBounds,
        Marker: class extends Overlay {
            private map?: MockMap;
            constructor(options: { map?: MockMap }) {
                super();
                this.map = options.map;
            }
            setPosition(position?: object) {
                if (this.map) this.map.container.dataset.marker = JSON.stringify(position);
            }
            setMap(map?: MockMap) { this.map = map; }
            setTitle(title: string) {
                if (this.map) this.map.container.dataset.pin = title;
            }
        },
        Polyline: class extends Overlay {
            private button = document.createElement('button');
            constructor({ map }: { map?: MockMap }) {
                super();
                this.button.textContent = 'Polyline';
                this.setMap(map);
            }
            setMap(map?: MockMap) {
                this.button.remove();
                map?.container.appendChild(this.button);
            }
            setPath(path: LatLng[] = []) {
                this.button.onclick = () => emit(this, 'click', { latLng: path[path.length - 1] });
            }
        },
        InfoWindow: class extends Overlay {
            private position?: LatLng;
            private content!: HTMLElement;
            setPosition(position?: LatLng) { this.position = position; }
            getPosition() { return this.position; }
            setContent(content: HTMLElement) { this.content = content; }
            open(map: MockMap) {
                this.content.setAttribute('role', 'dialog');
                map.container.appendChild(this.content);
            }
            close() { this.content.remove(); }
        },
        Rectangle,
        Polygon: Overlay,
        OverlayView: class {
            draw() {}
            setMap(map: MockMap | null) {
                if (map) this.draw();
            }
            getProjection() {
                return { fromLatLngToContainerPixel: (point: LatLng) => ({ x: point.lng() * 10, y: (90 - point.lat()) * 10 }) };
            }
        },
        event: {
            addListener: (target: object, event: string, callback: () => void) => {
                if (!listeners.has(target)) listeners.set(target, new Map());
                const events = listeners.get(target)!;
                if (!events.has(event)) events.set(event, new Set());
                events.get(event)!.add(callback);
                return { remove: () => events.get(event)?.delete(callback) };
            },
            removeListener(listener: { remove: () => void }) { listener.remove(); },
        },
    };

    Object.assign(window, { google: { maps } });
}
