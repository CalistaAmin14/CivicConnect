import { useEffect, useState } from 'react';

// The rendered width of an element, kept up to date as the window resizes. Charts draw
// their SVG at the real pixel size, so text never gets stretched.
// Usage: const [ref, width] = useElementWidth(); <div ref={ref}>
export function useElementWidth() {
  const [element, setElement] = useState(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, width];
}
