import { useEffect, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { DEFAULT_CENTER, DEFAULT_ZOOM, PIN_COLORS, TILE_ATTRIBUTION, TILE_URL, pinIcon } from './mapConfig.js';

function PlaceOnClick({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

// Map with one draggable pin. value: { lat, lng, source } or null.
// Tapping the map or dragging the pin calls onPick({ lat, lng }).
export default function LocationPicker({ value, onPick }) {
  const [map, setMap] = useState(null);

  // A location from the photo or the device may be anywhere: bring it into view.
  // One the person placed on the map themselves is already in view, so leave the map alone.
  useEffect(() => {
    if (map && value && value.source !== 'map') {
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 17));
    }
  }, [map, value]);

  return (
    <MapContainer
      ref={setMap}
      center={value ? [value.lat, value.lng] : DEFAULT_CENTER}
      zoom={value ? 17 : DEFAULT_ZOOM}
      scrollWheelZoom={false} // so scrolling the form doesn't zoom the map instead
      className="cc-map h-72 w-full sm:h-80"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <PlaceOnClick onPick={onPick} />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pinIcon(PIN_COLORS.open)}
          draggable
          autoPan
          title="Problem location. Drag to move it."
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = e.target.getLatLng();
              onPick({ lat, lng });
            },
          }}
        />
      )}
    </MapContainer>
  );
}
