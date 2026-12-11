/* Geographic helpers. Coordinates are [lat, lng]. Distances are in kilometres. */

const EARTH_RADIUS_KM = 6371;
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

function haversineKm(a, b) {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function polylineLengthKm(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += haversineKm(points[i - 1], points[i]);
  return total;
}

function bearingDeg(a, b) {
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const dLng = toRad(b[1] - a[1]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// 1 = same direction, 0 = opposite or perpendicular or worse (negative cosine clamped).
function directionSimilarity(driverFrom, driverTo, riderFrom, riderTo) {
  const diff = toRad(bearingDeg(driverFrom, driverTo) - bearingDeg(riderFrom, riderTo));
  return Math.max(0, Math.cos(diff));
}

// Point-to-segment distance using a local equirectangular projection (fine for a few km).
function pointToSegmentKm(p, a, b) {
  const cosLat = Math.cos(toRad(p[0]));
  const xy = (q) => [toRad(q[1]) * cosLat * EARTH_RADIUS_KM, toRad(q[0]) * EARTH_RADIUS_KM];
  const [px, py] = xy(p);
  const [ax, ay] = xy(a);
  const [bx, by] = xy(b);
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function pointToPolylineKm(p, line) {
  if (line.length === 0) return Infinity;
  if (line.length === 1) return haversineKm(p, line[0]);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, pointToSegmentKm(p, line[i - 1], line[i]));
  return best;
}

// Share of the driver's route vertices lying within radiusKm of the rider's route.
function routeOverlapRatio(driverLine, riderLine, radiusKm) {
  if (!driverLine.length || !riderLine.length) return 0;
  let near = 0;
  for (const p of driverLine) if (pointToPolylineKm(p, riderLine) <= radiusKm) near++;
  return near / driverLine.length;
}

function minutesBetween(a, b) {
  const toMin = (s) => {
    const [h, m] = s.split(':').map(Number);
    return h * 60 + m;
  };
  return Math.abs(toMin(a) - toMin(b));
}
