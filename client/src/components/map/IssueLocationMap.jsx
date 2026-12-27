import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { PIN_COLORS, TILE_ATTRIBUTION, TILE_URL, pinIcon } from './mapConfig.js';
import { isOpen } from '../../lib/issues.js';

// Small map showing where one report is.
export default function IssueLocationMap({ location, status }) {
  const position = [location.lat, location.lng];
  return (
    <MapContainer
      center={position}
      zoom={16}
      scrollWheelZoom={false}
      className="cc-map h-56 w-full rounded-xl ring-1 ring-ink/10"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <Marker
        position={position}
        icon={pinIcon(isOpen(status) ? PIN_COLORS.open : PIN_COLORS.resolved)}
        interactive={false}
        keyboard={false}
      />
    </MapContainer>
  );
}
