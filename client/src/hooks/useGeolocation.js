import { useCallback, useState } from 'react';

const MESSAGES = {
  unsupported: "This browser can't share your location. Tap the map to place the pin.",
  denied:
    'Location is blocked for this site. Allow it in your browser settings, or tap the map to place the pin.',
  failed: "Couldn't find your location. Tap the map to place the pin.",
};

// The device's position from the browser. locate() resolves to { lat, lng, accuracy } or null.
// Browsers only allow this on https:// pages and on localhost.
export function useGeolocation() {
  const [state, setState] = useState({ status: 'idle', error: null });

  const locate = useCallback(
    () =>
      new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
          setState({ status: 'error', error: MESSAGES.unsupported });
          resolve(null);
          return;
        }
        setState({ status: 'locating', error: null });
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            setState({ status: 'idle', error: null });
            resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });
          },
          (err) => {
            setState({ status: 'error', error: err.code === 1 ? MESSAGES.denied : MESSAGES.failed });
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
        );
      }),
    [],
  );

  return { ...state, locate };
}
