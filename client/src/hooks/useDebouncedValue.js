import { useEffect, useState } from 'react';

// The value, but only once it has stopped changing for `delay` ms.
// Used so dragging the map pin doesn't fire an address lookup on every small move.
export function useDebouncedValue(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
