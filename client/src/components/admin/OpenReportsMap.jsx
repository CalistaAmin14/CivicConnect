import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import Supercluster from 'supercluster';
import { StatusBadge } from '../IssueBits.jsx';
import { DEFAULT_CENTER, DEFAULT_ZOOM, TILE_ATTRIBUTION, TILE_URL, pinIcon } from '../map/mapConfig.js';
import { categoryOf } from '../../lib/issues.js';
import { daysSince } from '../../lib/format.js';

const PIN = { overdue: '#b93a22', open: '#1d5ba6' };

// Every open report, grouped into numbered circles where they're close together.
// Supercluster does the grouping in the browser: it indexes the points once, then answers
// "what's in view at this zoom?" quickly every time the map moves.
export default function OpenReportsMap({ issues, overdueDays }) {
  const index = useMemo(() => {
    const cluster = new Supercluster({
      radius: 60, // pixels: points closer than this on screen join a group
      maxZoom: 17, // from zoom 18, every report shows on its own
      // Each group also counts its overdue reports, for the red badge
      map: (props) => ({ overdue: props.overdue ? 1 : 0 }),
      reduce: (total, props) => {
        total.overdue += props.overdue;
      },
    });
    cluster.load(
      issues.map((issue) => ({
        type: 'Feature',
        properties: issue,
        geometry: { type: 'Point', coordinates: [issue.location.lng, issue.location.lat] },
      })),
    );
    return cluster;
  }, [issues]);

  return (
    <div className="relative h-[26rem] overflow-hidden rounded-xl ring-1 ring-ink/10">
      {/* The wheel scrolls the page, not the map (it sits in the middle of a long page).
          Zoom with the buttons, a double-click or a pinch. */}
      <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM} scrollWheelZoom={false} className="cc-map absolute inset-0">
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <FitToReports issues={issues} />
        <ClusteredMarkers index={index} overdueDays={overdueDays} />
      </MapContainer>

      {issues.length === 0 && (
        <p className="absolute inset-x-0 top-4 z-[1000] mx-auto w-fit rounded-md bg-asphalt px-3 py-1.5 text-sm font-semibold text-white shadow-md">
          No open reports right now
        </p>
      )}
      <MapKey overdueDays={overdueDays} />
    </div>
  );
}

// Zooms the map to fit every report, once, when they first load.
function FitToReports({ issues }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || issues.length === 0) return;
    done.current = true;
    const bounds = L.latLngBounds(issues.map((i) => [i.location.lat, i.location.lng]));
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
  }, [issues, map]);
  return null;
}

const viewOf = (map) => {
  const b = map.getBounds();
  return { bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: Math.round(map.getZoom()) };
};

function ClusteredMarkers({ index, overdueDays }) {
  const map = useMap();
  const [view, setView] = useState(() => viewOf(map));
  useMapEvents({ moveend: () => setView(viewOf(map)) });

  const features = useMemo(() => index.getClusters(view.bbox, view.zoom), [index, view]);

  return features.map((feature) => {
    const [lng, lat] = feature.geometry.coordinates;
    const p = feature.properties;

    if (p.cluster) {
      const label = `${p.point_count} reports${p.overdue ? `, ${p.overdue} overdue` : ''}. Zoom in`;
      return (
        <Marker
          key={`group-${feature.id}`}
          position={[lat, lng]}
          icon={clusterIcon(p.point_count, p.overdue)}
          title={label}
          eventHandlers={{
            click: () => map.flyTo([lat, lng], Math.min(index.getClusterExpansionZoom(feature.id), 18)),
          }}
        />
      );
    }

    return (
      <Marker
        key={p.id}
        position={[lat, lng]}
        icon={pinIcon(p.overdue ? PIN.overdue : PIN.open)}
        title={p.title}
        alt={p.title}
      >
        <Popup>
          <Link to={`/issues/${p.id}`} className="block">
            {p.thumbUrl && <img src={p.thumbUrl} alt="" className="h-32 w-full rounded-t-xl object-cover" />}
            <span className="block space-y-1.5 p-3">
              <span className="block font-bold leading-snug">{p.title}</span>
              <span className="block text-ink-muted">
                {categoryOf(p.category).short}, open for {openFor(p.createdAt)}
                {p.overdue ? ` (more than ${overdueDays} days)` : ''}
              </span>
              <StatusBadge status={p.status} />
            </span>
          </Link>
        </Popup>
      </Marker>
    );
  });
}

function openFor(date) {
  const days = daysSince(date);
  if (days < 1) return 'less than a day';
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

// A round marker with the number of reports, and a red badge with how many are overdue.
// Kept once per number, so markers aren't rebuilt every time the map moves.
const clusterIcons = new Map();
function clusterIcon(count, overdue) {
  const key = `${count}-${overdue}`;
  if (!clusterIcons.has(key)) clusterIcons.set(key, buildClusterIcon(count, overdue));
  return clusterIcons.get(key);
}

function buildClusterIcon(count, overdue) {
  const size = count < 10 ? 36 : count < 100 ? 44 : 52;
  const badge = overdue ? `<span class="cc-cluster-badge">${overdue}</span>` : '';
  return L.divIcon({
    className: 'cc-cluster-icon',
    html: `<span class="cc-cluster" style="width:${size}px;height:${size}px">${count}${badge}</span>`,
    iconSize: [size, size],
  });
}

function MapKey({ overdueDays }) {
  const pin = (color) => (
    <svg viewBox="-2 -2 32 44" className="h-5 w-4 shrink-0" aria-hidden="true">
      <path d="M14 0C6.3 0 0 6.1 0 13.7 0 24 14 40 14 40s14-16 14-26.3C28 6.1 21.7 0 14 0Z" fill={color} stroke="#fff" strokeWidth="2" />
      <circle cx="14" cy="13.5" r="5" fill="#fff" />
    </svg>
  );
  return (
    <ul className="absolute bottom-6 left-3 z-[1000] space-y-1 rounded-lg bg-white/95 px-3 py-2 text-sm shadow-md ring-1 ring-ink/10">
      <li className="flex items-center gap-2">{pin(PIN.open)} Open</li>
      <li className="flex items-center gap-2">{pin(PIN.overdue)} Open for more than {overdueDays} days</li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-asphalt text-[0.65rem] font-bold text-white">
          3
        </span>
        A group: click to zoom in
      </li>
    </ul>
  );
}
