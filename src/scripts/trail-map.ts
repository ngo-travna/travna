import type { FeatureCollection } from 'geojson';
import { addTopoSwitch } from './map-topo';

// maplibre-gl (~1.4MB uncompressed with its worker) is dynamically imported
// so it's only downloaded once initTrailMap() actually runs, not bundled
// eagerly into every trail detail page load. See TrailMapClient.astro,
// which only calls this once the map section scrolls near the viewport.
export async function initTrailMap() {
  const container = document.getElementById('trail-map');

  if (!container) return;

  // A small, simplified GeoJSON track generated at build time
  // (src/pages/trail-tracks/[slug].json.ts), served from this site.
  const trackUrl = container.dataset.track;

  if (!trackUrl) {
    console.error('No track file specified.');
    return;
  }

  const [maplibregl] = await Promise.all([
    import('maplibre-gl'),
    import('maplibre-gl/dist/maplibre-gl.css'),
  ]);

  const { default: maplibreWorkerUrl } = await import(
    'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
  );

  maplibregl.setWorkerUrl(maplibreWorkerUrl);

  const map = new maplibregl.Map({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    center: [25.5, 42.8667],
    zoom: 11,
  });
  map.addControl(new maplibregl.NavigationControl(), 'top-right');
  if (container.dataset.topoLabels) {
    addTopoSwitch(map, container, JSON.parse(container.dataset.topoLabels));
  }
  fetch(trackUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Unable to load track: ${trackUrl}`);
      return response.json() as Promise<FeatureCollection>;
    })
    .then((geojson) => {
      // The map's own 'load' event may already have fired by the time the
      // track file has finished fetching (it can arrive after the map
      // style/tiles). If we
      // only ever registered a 'load' listener here, it would silently never
      // fire in that case and the track line would never be drawn - while
      // the markers below (added unconditionally) would still show up. So
      // we add the source/layers immediately when the map is already loaded,
      // and only fall back to waiting for 'load' when it isn't yet.
      const addTrailLayers = () => {
        map.addSource('trail', {
          type: 'geojson',
          data: geojson,
        });

        map.addLayer({
          id: 'trail-outline',
          type: 'line',
          source: 'trail',
          paint: {
            'line-color': '#ffffff',
            'line-width': 8,
            'line-opacity': 0.9,
          },
        });

        map.addLayer({
          id: 'trail-line',
          type: 'line',
          source: 'trail',
          paint: {
            'line-color': '#d62828',
            'line-width': 4,
            'line-opacity': 1,
          },
        });
      };

      if (map.loaded()) {
        addTrailLayers();
      } else {
        map.on('load', addTrailLayers);
      }
      const bounds = new maplibregl.LngLatBounds();

      for (const feature of geojson.features) {
        if (feature.geometry.type === 'LineString') {
          for (const coord of feature.geometry.coordinates) {
            bounds.extend(coord as [number, number]);
          }
        }

        if (feature.geometry.type === 'MultiLineString') {
          for (const line of feature.geometry.coordinates) {
            for (const coord of line) {
              bounds.extend(coord as [number, number]);
            }
          }
        }
      }

      map.fitBounds(bounds, {
        padding: 40,
        maxZoom: 14,
      });

      const firstFeature = geojson.features[0];

      if (firstFeature.geometry.type === 'LineString') {
        const coordinates = firstFeature.geometry.coordinates;

        const start = coordinates[0];
        const finish = coordinates[coordinates.length - 1];

        new maplibregl.Marker({
          color: '#22c55e',
        })
          .setLngLat(start as [number, number])
          .addTo(map);

        new maplibregl.Marker({
          color: '#ef4444',
        })
          .setLngLat(finish as [number, number])
          .addTo(map);
      }
    })
    .catch(console.error);
}
