/*
 * OSRM road routing with: an in-memory cache, in-flight de-duplication,
 * a sequential queue with a short gap, an 8 s timeout, and a labelled fallback.
 * getRoute() always resolves; it never rejects.
 */
const routingService = (function () {
  const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';
  const TIMEOUT_MS = 8000;
  const GAP_MS = 250;
  const cache = new Map();
  let queue = Promise.resolve();

  const keyOf = (points) => points.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(';');

  function enqueue(task) {
    const run = queue.then(async () => {
      await new Promise((r) => setTimeout(r, GAP_MS));
      return task();
    });
    queue = run.catch(() => undefined);
    return run;
  }

  async function fetchOsrm(points) {
    const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const url = `${OSRM_BASE}/${coords}?overview=full&geometries=geojson&steps=false`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      const body = await res.json();
      const route = body.code === 'Ok' && body.routes ? body.routes[0] : null;
      if (!route) return null;
      return {
        distanceKm: route.distance / 1000,
        geometry: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        source: 'osrm',
      };
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function fallback(points) {
    return { distanceKm: polylineLengthKm(points) * FALLBACK_CIRCUITY_FACTOR, geometry: points, source: 'fallback' };
  }

  function getRoute(points) {
    const key = keyOf(points);
    if (cache.has(key)) return cache.get(key);
    const promise = enqueue(() => fetchOsrm(points)).then((live) => live || fallback(points));
    cache.set(key, promise);
    return promise;
  }

  return { getRoute };
})();
