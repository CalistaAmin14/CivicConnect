import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { LocateFixed } from 'lucide-react';
import { StatusBadge } from '../components/IssueBits.jsx';
import { DEFAULT_CENTER, DEFAULT_ZOOM, PIN_COLORS, TILE_ATTRIBUTION, TILE_URL, pinIcon } from '../components/map/mapConfig.js';
import { useMapIssues } from '../hooks/useIssues.js';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { CATEGORIES, categoryOf, isOpen } from '../lib/issues.js';
import { timeAgo } from '../lib/format.js';

const SHOW = [
  { value: 'open', label: 'Open', noun: 'open report' },
  { value: 'resolved', label: 'Fixed', noun: 'fixed report' },
  { value: 'all', label: 'All', noun: 'report' },
];

// The visible area as "minLng,minLat,maxLng,maxLat", rounded so tiny moves reuse the cache.
const toBbox = (bounds) =>
  [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
    .map((n) => n.toFixed(4))
    .join(',');

export default function MapPage() {
  const [map, setMap] = useState(null);
  const [bbox, setBbox] = useState(null);
  const [status, setStatus] = useState('open');
  const [category, setCategory] = useState('');
  const geo = useGeolocation();
  const { data, isError, isFetching } = useMapIssues({ bbox, status, category });

  // Ask for the reports in view whenever the map stops moving.
  useEffect(() => {
    if (!map) return;
    const update = () => setBbox(toBbox(map.getBounds()));
    update();
    map.on('moveend', update);
    return () => map.off('moveend', update);
  }, [map]);

  async function goToMyLocation() {
    const position = await geo.locate();
    if (position) map?.flyTo([position.lat, position.lng], 16);
  }

  const issues = data?.issues ?? [];
  const noun = SHOW.find((s) => s.value === status).noun;

  let summary = 'Loading reports…';
  if (isError) summary = "Couldn't load reports. Move the map to try again.";
  else if (data && issues.length === 0) summary = `No ${noun}s in this area`;
  else if (data) summary = `${issues.length} ${noun}${issues.length === 1 ? '' : 's'} in this area`;

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[28rem] flex-col">
      <div className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
          <h1 className="mr-auto text-xl font-extrabold tracking-tight">Reports on the map</h1>

          <fieldset className="flex overflow-hidden rounded-md ring-1 ring-ink/20">
            <legend className="sr-only">Show</legend>
            {SHOW.map((s) => (
              <label
                key={s.value}
                className="cursor-pointer px-3.5 py-1.5 text-sm font-semibold hover:bg-concrete has-checked:bg-asphalt has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-sign"
              >
                <input
                  type="radio"
                  name="show"
                  value={s.value}
                  checked={status === s.value}
                  onChange={() => setStatus(s.value)}
                  className="sr-only"
                />
                {s.label}
              </label>
            ))}
          </fieldset>

          <label className="flex items-center gap-2 text-sm font-semibold">
            Type
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-md border border-ink/25 bg-white px-2 font-normal"
            >
              <option value="">All types</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.short}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="relative flex-1">
        <MapContainer
          ref={setMap}
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          className="cc-map absolute inset-0"
        >
          <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
          {issues.map((issue) => (
            <Marker
              key={issue.id}
              position={[issue.location.lat, issue.location.lng]}
              icon={pinIcon(isOpen(issue.status) ? PIN_COLORS.open : PIN_COLORS.resolved)}
              title={issue.title}
              alt={issue.title}
            >
              <Popup>
                <IssuePopup issue={issue} />
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        <button
          type="button"
          onClick={goToMyLocation}
          disabled={geo.status === 'locating'}
          className="absolute right-3 top-3 z-[1000] inline-flex h-10 items-center gap-2 rounded-md bg-white px-3 text-sm font-bold shadow-md ring-1 ring-ink/15 hover:bg-concrete disabled:opacity-60"
        >
          <LocateFixed className="size-4" aria-hidden="true" />
          {geo.status === 'locating' ? 'Finding you…' : 'Near me'}
        </button>

        <div className="pointer-events-none absolute bottom-6 left-3 z-[1000] max-w-[calc(100%-1.5rem)] space-y-1">
          <p
            role="status"
            className="w-fit rounded-md bg-asphalt px-3 py-1.5 text-sm font-semibold text-white shadow-md"
          >
            {summary}
            {isFetching && data && <span className="sr-only"> (updating)</span>}
          </p>
          {data?.hasMore && (
            <p className="w-fit rounded-md bg-white px-3 py-1.5 text-sm shadow-md">
              Showing the newest 300. Zoom in to see the rest.
            </p>
          )}
          {geo.error && (
            <p className="w-fit rounded-md bg-white px-3 py-1.5 text-sm font-medium text-alert shadow-md">
              {geo.error.replace('Tap the map to place the pin.', '').trim()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function IssuePopup({ issue }) {
  return (
    <Link to={`/issues/${issue.id}`} className="cc-popup-link block">
      {issue.thumbUrl && (
        <img src={issue.thumbUrl} alt="" className="h-32 w-full rounded-t-xl object-cover" />
      )}
      <span className="block space-y-1.5 p-3">
        <span className="block font-bold leading-snug">{issue.title}</span>
        <span className="block text-ink-muted">
          {categoryOf(issue.category).short}, reported {timeAgo(issue.createdAt)}
        </span>
        <StatusBadge status={issue.status} />
      </span>
    </Link>
  );
}
