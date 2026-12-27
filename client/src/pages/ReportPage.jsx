import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Camera, Crosshair, ImagePlus, LoaderCircle, LocateFixed, MapPin, ScanSearch } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { FormAlert, TextAreaField, TextField } from '../components/ui/TextField.jsx';
import LocationPicker from '../components/map/LocationPicker.jsx';
import UpvoteButton from '../components/UpvoteButton.jsx';
import { CATEGORIES, SEVERITIES, categoryOf } from '../lib/issues.js';
import { ACCEPTED_PHOTO_TYPES, MAX_PHOTO_MB, analysisCopy, readPhotoGps, shrinkPhoto } from '../lib/photo.js';
import { getFieldErrors } from '../lib/api.js';
import { timeAgo } from '../lib/format.js';
import {
  useAddress,
  useAiAvailable,
  useAnalyzePhoto,
  useCreateIssue,
  useNearbyIssues,
} from '../hooks/useIssues.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useGeolocation } from '../hooks/useGeolocation.js';

const STEP_ORDER = ['photo', 'location', 'category', 'title', 'description', 'severity'];
const STEP_OF_FIELD = { title: 'details', description: 'details', severity: 'details' };
// Below this, the AI's guess at the type is too unsure to pre-select.
const PREFILL_CONFIDENCE = 0.5;

export default function ReportPage() {
  const navigate = useNavigate();
  const createIssue = useCreateIssue();
  const geo = useGeolocation();
  const aiAvailable = useAiAvailable();
  const analyze = useAnalyzePhoto();

  const [photo, setPhoto] = useState(null); // { file, previewUrl, name }
  const [photoBusy, setPhotoBusy] = useState(false);
  const [location, setLocation] = useState(null); // { lat, lng, source, accuracy? }
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  // The AI's suggestion for the current photo: { status: 'working' | 'done' | 'failed', ... }
  const [ai, setAi] = useState(null);

  const pickToken = useRef(0); // ignore a slow photo if the person already picked another one
  const touched = useRef(new Set()); // fields the person set themselves: the AI never changes these
  const debouncedLocation = useDebouncedValue(location, 600);
  const address = useAddress(debouncedLocation);

  // Free the preview image's memory when it's replaced or the page closes.
  useEffect(() => () => photo && URL.revokeObjectURL(photo.previewUrl), [photo]);

  const clearError = (key) => setErrors((e) => ({ ...e, [key]: undefined }));
  const touch = (field) => touched.current.add(field);

  // Fills in the fields the person hasn't touched with what the AI saw in the photo.
  // Untouched fields always match the latest photo: with no suggestion they go back to empty.
  function applySuggestion(suggestion) {
    const use = suggestion?.isCivicIssue ? suggestion : null;
    const free = (field) => !touched.current.has(field);
    if (free('category')) setCategory(use && use.confidence >= PREFILL_CONFIDENCE ? use.category : '');
    if (free('title')) setTitle(use?.title ?? '');
    if (free('description')) setDescription(use?.description ?? '');
    if (free('severity')) setSeverity(use?.severity ?? 'medium');
    if (use) {
      clearError('title');
      if (free('category') && use.confidence >= PREFILL_CONFIDENCE) clearError('category');
    }
  }

  async function suggestDetails(upload, token) {
    setAi({ status: 'working' });
    try {
      const form = new FormData();
      form.append('photo', await analysisCopy(upload));
      const { analysisId, suggestion } = await analyze.mutateAsync(form);
      if (token !== pickToken.current) return;
      setAi({ status: 'done', analysisId, suggestion });
      applySuggestion(suggestion);
    } catch (err) {
      if (token !== pickToken.current) return;
      setAi({ status: 'failed', message: err.message });
      applySuggestion(null);
    }
  }

  async function locateDevice() {
    const position = await geo.locate();
    if (position) {
      setLocation({ ...position, source: 'device' });
      clearError('location');
    }
  }

  async function handlePhoto(file) {
    if (!file) return;
    if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
      setErrors((e) => ({ ...e, photo: 'Use a JPG, PNG or WebP photo.' }));
      return;
    }
    const token = ++pickToken.current;
    setPhotoBusy(true);
    clearError('photo');

    const [gps, upload] = await Promise.all([readPhotoGps(file), shrinkPhoto(file)]);
    if (token !== pickToken.current) return;
    setPhotoBusy(false);

    if (upload.size > MAX_PHOTO_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, photo: `The photo must be ${MAX_PHOTO_MB} MB or smaller.` }));
      return;
    }
    setPhoto({ file: upload, previewUrl: URL.createObjectURL(upload), name: file.name });
    if (aiAvailable) suggestDetails(upload, token);

    // Location, automatically: from the photo if the camera saved it, otherwise from the device.
    if (gps) {
      setLocation({ ...gps, source: 'photo' });
      clearError('location');
    } else if (!location) {
      locateDevice();
    }
  }

  function validate() {
    const found = {};
    if (!photo) found.photo = 'Add a photo of the problem.';
    if (!location) found.location = 'Place the pin where the problem is.';
    if (!category) found.category = 'Choose what kind of problem this is.';
    if (title.trim().length < 5) found.title = 'Give it a short title, at least 5 characters.';
    return found;
  }

  function showErrors(found) {
    setErrors(found);
    const first = STEP_ORDER.find((key) => found[key]);
    if (!first) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(`step-${STEP_OF_FIELD[first] ?? first}`)
      ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const found = validate();
    if (Object.keys(found).length > 0) return showErrors(found);

    const form = new FormData();
    form.append('photo', photo.file);
    form.append('title', title);
    form.append('description', description);
    form.append('category', category);
    form.append('severity', severity);
    form.append('lat', location.lat);
    form.append('lng', location.lng);
    // Only send the address if it belongs to where the pin is now.
    if (debouncedLocation === location && address.data) form.append('address', address.data);
    if (ai?.analysisId) form.append('analysisId', ai.analysisId);

    try {
      const { issue } = await createIssue.mutateAsync(form);
      navigate(`/issues/${issue.id}`, { state: { justReported: true } });
    } catch (err) {
      const fields = getFieldErrors(err);
      if (fields.lat || fields.lng) fields.location = fields.lat ?? fields.lng;
      if (Object.keys(fields).length > 0) showErrors(fields);
      setFormError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 md:py-16">
      <h1 className="text-4xl font-extrabold tracking-tight">Report a problem</h1>
      <p className="mt-2 text-lg text-ink-muted">Four quick steps. It takes about a minute.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-10">
        <FormStep number={1} id="photo" title="Photo of the problem" error={errors.photo}>
          <PhotoInput photo={photo} busy={photoBusy} onPick={handlePhoto} hasError={Boolean(errors.photo)} />
        </FormStep>

        <FormStep number={2} id="location" title="Where is it?" error={errors.location}>
          <div className="overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
            <LocationPicker
              value={location}
              onPick={(point) => {
                setLocation({ ...point, source: 'map' });
                clearError('location');
              }}
            />
            <div className="space-y-3 px-4 py-4">
              <LocationSummary location={location} address={address} settled={debouncedLocation === location} />
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={locateDevice}
                  disabled={geo.status === 'locating'}
                >
                  <Crosshair className="size-4" aria-hidden="true" />
                  {geo.status === 'locating' ? 'Finding your location…' : 'Use my current location'}
                </Button>
              </div>
              {geo.error && <p className="text-sm font-medium text-alert">{geo.error}</p>}
            </div>
          </div>
        </FormStep>

        <FormStep number={3} id="category" title="What kind of problem is it?" error={errors.category}>
          <SuggestionNote ai={ai} />
          <div className="grid gap-3 sm:grid-cols-2">
            {CATEGORIES.map(({ value, label, icon: Icon }) => (
              <label key={value} className={choiceClasses}>
                <input
                  type="radio"
                  name="category"
                  value={value}
                  checked={category === value}
                  onChange={() => {
                    touch('category');
                    setCategory(value);
                    clearError('category');
                  }}
                  className="sr-only"
                />
                <Icon className="size-6 shrink-0 text-sign" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-semibold leading-tight">{label}</span>
              </label>
            ))}
          </div>
          <SameProblemCheck point={debouncedLocation === location ? location : null} category={category} />
        </FormStep>

        <FormStep number={4} id="details" title="Describe it" last>
          <div className="space-y-6">
            <TextField
              label="Title"
              hint="For example: Deep pothole outside the bus stand"
              value={title}
              maxLength={120}
              onChange={(e) => {
                touch('title');
                setTitle(e.target.value);
                clearError('title');
              }}
              error={errors.title}
            />
            <TextAreaField
              label="More details (optional)"
              hint="Anything that helps the crew find or fix it"
              value={description}
              maxLength={2000}
              onChange={(e) => {
                touch('description');
                setDescription(e.target.value);
              }}
              error={errors.description}
            />
            <fieldset>
              <legend className="font-semibold">How serious is it?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {SEVERITIES.map((s) => (
                  <label key={s.value} className={`${choiceClasses} flex-col items-start gap-0.5`}>
                    <input
                      type="radio"
                      name="severity"
                      value={s.value}
                      checked={severity === s.value}
                      onChange={() => {
                        touch('severity');
                        setSeverity(s.value);
                      }}
                      className="sr-only"
                    />
                    <span className="font-bold">{s.label}</span>
                    <span className="text-sm text-ink-muted">{s.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </FormStep>

        <div className="mt-10 space-y-4 sm:pl-16">
          <FormAlert>{formError}</FormAlert>
          <Button type="submit" disabled={createIssue.isPending || photoBusy}>
            {createIssue.isPending ? 'Sending report…' : 'Send report'}
          </Button>
        </div>
      </form>
    </div>
  );
}

const choiceClasses =
  'flex cursor-pointer items-center gap-3 rounded-lg border-2 border-ink/15 bg-white px-4 py-3 ' +
  'hover:border-ink/30 has-checked:border-sign has-checked:bg-sign/5 ' +
  'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sign';

// One numbered step of the form. Numbered because it really is a sequence.
function FormStep({ number, id, title, error, last, children }) {
  return (
    <fieldset id={`step-${id}`} className={`relative scroll-mt-6 sm:pl-16 ${last ? '' : 'pb-12'}`}>
      {/* The thin line down to the next step's number */}
      {!last && (
        <span aria-hidden="true" className="absolute bottom-0 left-[21px] top-11 hidden w-0.5 bg-ink/10 sm:block" />
      )}
      <legend className="w-full">
        <span className="flex items-center gap-3 sm:block">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-marking text-lg font-extrabold text-asphalt sm:absolute sm:left-0 sm:top-0">
            {number}
          </span>
          <span className="text-xl font-bold sm:block sm:pt-2">{title}</span>
        </span>
      </legend>
      <div className="mt-4">{children}</div>
      {error && (
        <p className="mt-2 text-sm font-medium text-alert" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function PhotoInput({ photo, busy, onPick, hasError }) {
  const [dragging, setDragging] = useState(false);
  const input = (
    <input
      type="file"
      accept={ACCEPTED_PHOTO_TYPES.join(',')}
      className="sr-only"
      onChange={(e) => {
        onPick(e.target.files?.[0]);
        e.target.value = ''; // so picking the same file again still counts as a change
      }}
    />
  );

  if (photo) {
    return (
      <div className="overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
        <img src={photo.previewUrl} alt="The photo you chose" className="max-h-96 w-full bg-concrete-deep object-contain" />
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <span className="min-w-0 truncate text-sm text-ink-muted">{busy ? 'Checking the photo…' : photo.name}</span>
          <label className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-md bg-white px-3.5 text-sm font-bold ring-1 ring-ink/20 hover:bg-concrete-deep has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sign">
            Change photo
            {input}
          </label>
        </div>
      </div>
    );
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onPick(e.dataTransfer.files?.[0]);
      }}
      className={[
        'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-12 text-center',
        'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sign',
        dragging ? 'border-sign bg-sign/5' : hasError ? 'border-alert bg-white' : 'border-ink/25 bg-white hover:border-sign',
      ].join(' ')}
    >
      <ImagePlus className="size-10 text-sign" strokeWidth={1.5} aria-hidden="true" />
      <span className="text-lg font-bold">{busy ? 'Checking the photo…' : 'Take or choose a photo'}</span>
      <span className="max-w-sm text-sm text-ink-muted">
        JPG, PNG or WebP, up to {MAX_PHOTO_MB} MB. If your camera saved the location, we&apos;ll use it.
      </span>
      {input}
    </label>
  );
}

const SOURCES = {
  photo: { icon: Camera, text: "Location from your photo. Drag the pin if it's not quite right." },
  device: { icon: LocateFixed, text: 'Your current location. Drag the pin to exactly where the problem is.' },
  map: { icon: MapPin, text: 'Pin placed. Drag it or tap the map to move it.' },
};

function LocationSummary({ location, address, settled }) {
  if (!location) {
    return (
      <p className="text-ink-muted">
        Tap the map to drop a pin where the problem is, or use your current location.
      </p>
    );
  }

  const { icon: Icon, text } = SOURCES[location.source];
  const rough = location.source === 'device' && location.accuracy > 200;

  let addressText = 'Looking up the address…';
  if (settled && address.isError) addressText = "Couldn't look up the address. The pin is enough.";
  else if (settled && address.isSuccess) addressText = address.data || 'No street address here. The pin is enough.';

  return (
    <div className="space-y-1">
      <p className="text-lg font-bold" aria-live="polite">{addressText}</p>
      <p className="flex items-start gap-2 text-sm text-ink-muted">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          {text}
          {rough && ` Your browser only knows roughly where you are (within ${Math.round(location.accuracy / 100) / 10} km).`}
        </span>
      </p>
    </div>
  );
}

// What the AI made of the photo, shown above the type choices. Read out when it changes.
function SuggestionNote({ ai }) {
  let icon = ScanSearch;
  let text = null;
  let quiet = false;

  if (ai?.status === 'working') {
    icon = LoaderCircle;
    text = 'Looking at your photo to fill in the details…';
  } else if (ai?.status === 'failed') {
    text = ai.message;
    quiet = true;
  } else if (ai?.status === 'done') {
    const { isCivicIssue, category, confidence } = ai.suggestion;
    if (!isCivicIssue) {
      text = "This photo doesn't look like a problem in a public place. If it is one, fill in the details yourself.";
    } else if (confidence >= PREFILL_CONFIDENCE) {
      text = `Filled in from your photo: ${categoryOf(category).label}, and the details in step 4. Check them and change anything that's wrong.`;
    } else {
      text = "The details in step 4 are filled in from your photo. Choose the type yourself: it wasn't clear from the photo.";
    }
  }

  const Icon = icon;
  return (
    <div aria-live="polite">
      {text && (
        <p
          className={
            quiet
              ? 'mb-4 text-sm text-ink-muted'
              : 'mb-4 flex items-start gap-3 rounded-lg bg-sign/8 px-4 py-3 text-ink'
          }
        >
          {!quiet && (
            <Icon
              className={`mt-0.5 size-5 shrink-0 text-sign ${ai.status === 'working' ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
          )}
          <span>{text}</span>
        </p>
      )}
    </div>
  );
}

// "Is this the same problem?" Open reports of the chosen type within 50 m of the pin.
function SameProblemCheck({ point, category }) {
  const { data: issues } = useNearbyIssues(point, category);
  if (!issues?.length) return null;

  const counted = issues.some((issue) => issue.hasUpvoted || issue.isMine);
  return (
    <section aria-labelledby="same-problem" className="mt-6 rounded-xl bg-white p-4 ring-2 ring-marking sm:p-5">
      <h3 id="same-problem" className="text-lg font-bold">
        Is this the same problem?
      </h3>
      <p className="mt-1 text-ink-muted">
        {issues.length === 1
          ? 'Someone has already reported this type of problem within 50 m of your pin.'
          : `There are ${issues.length} open reports of this type within 50 m of your pin.`}{' '}
        If it&apos;s the same one, add your +1 instead of a new report. It shows the crew how many people
        it affects.
      </p>
      <ul className="mt-3 divide-y divide-ink/10">
        {issues.map((issue) => (
          <NearbyReport key={issue.id} issue={issue} />
        ))}
      </ul>
      {counted && (
        <p className="mt-3 font-semibold text-fixed" role="status">
          You&apos;re counted on that report, so there&apos;s no need to send this one, unless it&apos;s a
          different problem.
        </p>
      )}
    </section>
  );
}

function NearbyReport({ issue }) {
  const where = issue.distance < 5 ? 'At your pin' : `${issue.distance} m away`;
  const n = issue.upvoteCount;
  const others = n > 0 && `, ${n} more ${n === 1 ? 'person' : 'people'} affected`;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      {issue.thumbUrl && (
        <img src={issue.thumbUrl} alt="" className="h-12 w-16 shrink-0 rounded-md bg-concrete-deep object-cover" />
      )}
      <div className="min-w-0 flex-1 basis-48">
        <Link to={`/issues/${issue.id}`} target="_blank" className="font-semibold text-sign hover:underline">
          {issue.title}
          <span className="sr-only"> (opens in a new tab)</span>
        </Link>
        <p className="text-sm text-ink-muted">
          {where}, reported {timeAgo(issue.createdAt)}
          {others}
        </p>
      </div>
      {issue.isMine ? (
        <span className="text-sm font-semibold text-ink-muted">You reported this</span>
      ) : (
        <UpvoteButton issue={issue} size="sm" />
      )}
    </li>
  );
}
