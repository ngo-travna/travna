import type { Map as MaplibreMap } from 'maplibre-gl';

export interface TopoLabels {
  group: string;
  map: string;
  topo: string;
  credit: string;
}

const TOPO_ID = 'bgm-topo';
const TOPO_TILES = 'https://bgmtile.kade.si/{z}/{x}/{y}.png';

// Track layers on both maps use ids starting with "trail" ("trail-line",
// "trail-0-line", ...). Everything else belongs to the base (OpenFreeMap) style.
const isTrackLayer = (id: string) => id.startsWith('trail');

/**
 * Adds a "Map / Topo" switch. The BGMountains topographic tiles are only
 * requested after the visitor picks "Topo", so the default map stays as fast
 * as before. Usage terms of BGMountains (CC BY-NC-SA 2.5 BG) require a visible
 * credit with a link to BGMountains.org, shown while the topo map is on.
 */
export function addTopoSwitch(map: MaplibreMap, container: HTMLElement, labels: TopoLabels) {
  const baseVisibility = new Map<string, 'visible' | 'none'>();

  const ensureTopoLayer = () => {
    if (map.getLayer(TOPO_ID)) return;
    map.addSource(TOPO_ID, {
      type: 'raster',
      tiles: [TOPO_TILES],
      tileSize: 256,
      maxzoom: 18,
    });
    const firstTrack = map.getStyle().layers.find((layer) => isTrackLayer(layer.id));
    map.addLayer(
      { id: TOPO_ID, type: 'raster', source: TOPO_ID, layout: { visibility: 'none' } },
      firstTrack?.id,
    );
  };

  const credit = document.createElement('div');
  credit.className = 'map-topo-credit';
  credit.hidden = true;
  credit.innerHTML =
    `${labels.credit}: © <a href="https://bgmountains.org" target="_blank" rel="noopener noreferrer">BGMountains.org</a>` +
    ` · <a href="https://creativecommons.org/licenses/by-nc-sa/2.5/bg/" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 2.5</a>`;
  container.appendChild(credit);

  const group = document.createElement('div');
  group.className = 'maplibregl-ctrl map-switch';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', labels.group);

  const makeButton = (text: string, pressed: boolean) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-pressed', String(pressed));
    group.appendChild(button);
    return button;
  };
  const mapButton = makeButton(labels.map, true);
  const topoButton = makeButton(labels.topo, false);

  const setTopo = (on: boolean) => {
    if (!map.isStyleLoaded()) {
      map.once('idle', () => setTopo(on));
      return;
    }
    ensureTopoLayer();
    for (const layer of map.getStyle().layers) {
      if (layer.id === TOPO_ID || isTrackLayer(layer.id)) continue;
      if (!baseVisibility.has(layer.id)) {
        baseVisibility.set(layer.id, map.getLayoutProperty(layer.id, 'visibility') === 'none' ? 'none' : 'visible');
      }
      // Hidden base layers also stop their vector tiles from downloading.
      map.setLayoutProperty(layer.id, 'visibility', on ? 'none' : baseVisibility.get(layer.id)!);
    }
    map.setLayoutProperty(TOPO_ID, 'visibility', on ? 'visible' : 'none');
    mapButton.setAttribute('aria-pressed', String(!on));
    topoButton.setAttribute('aria-pressed', String(on));
    credit.hidden = !on;
  };

  mapButton.addEventListener('click', () => setTopo(false));
  topoButton.addEventListener('click', () => setTopo(true));

  map.addControl({ onAdd: () => group, onRemove: () => group.remove() }, 'top-left');
}
