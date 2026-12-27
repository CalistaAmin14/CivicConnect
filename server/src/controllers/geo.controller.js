import { reverseGeocode } from '../services/geocode.js';
import { reverseGeocodeQuery } from '../validators/issue.schemas.js';

// GET /api/geo/reverse?lat=..&lng=..  ->  { address: "MG Road, Shivajinagar, Bengaluru" }
// The browser asks our server, not OpenStreetMap directly, so we can cache answers and
// keep to OpenStreetMap's limit of 1 request per second for the whole app.
export async function reverse(req, res) {
  const { lat, lng } = reverseGeocodeQuery.parse(req.query);
  res.json({ address: await reverseGeocode(lat, lng) });
}
