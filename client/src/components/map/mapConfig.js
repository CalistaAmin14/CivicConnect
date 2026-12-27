import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Map tiles from OpenStreetMap: free, no API key, attribution required. Their tile servers
// are run by volunteers and meant for light use, which a student project is. A busy public
// site should move to a tile provider (MapTiler, Stadia Maps...) and set its URL here.
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Where maps open before we know a location. Set VITE_DEFAULT_MAP_CENTER="lat,lng" in
// client/.env for your own city. Defaults to central Bengaluru.
const [centerLat, centerLng] = (import.meta.env.VITE_DEFAULT_MAP_CENTER ?? '12.9716,77.5946')
  .split(',')
  .map(Number);
export const DEFAULT_CENTER = [centerLat, centerLng];
export const DEFAULT_ZOOM = 13;

export const PIN_COLORS = {
  open: '#b93a22', // still needs fixing
  resolved: '#2e7d4f', // fixed
};

// The same map pin as the landing page, as a Leaflet icon. Built once per colour.
const icons = new Map();
export function pinIcon(color) {
  if (!icons.has(color)) {
    icons.set(
      color,
      L.divIcon({
        className: 'cc-pin',
        html:
          `<svg viewBox="-2 -2 32 44" width="32" height="44" aria-hidden="true">` +
          `<path d="M14 0C6.3 0 0 6.1 0 13.7 0 24 14 40 14 40s14-16 14-26.3C28 6.1 21.7 0 14 0Z" ` +
          `fill="${color}" stroke="#fff" stroke-width="2"/>` +
          `<circle cx="14" cy="13.5" r="5" fill="#fff"/></svg>`,
        iconSize: [32, 44],
        iconAnchor: [16, 42],
        popupAnchor: [0, -38],
      }),
    );
  }
  return icons.get(color);
}
