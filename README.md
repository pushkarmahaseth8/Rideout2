# RIDEOUT — DSCE Student Carpooling (HTML/CSS/JS demo)

RIDEOUT pairs students from Dayananda Sagar College of Engineering (DSCE), Bengaluru, who are heading the same way. It is a frontend-only demonstration: no login, no backend, no database, no payments, no AI, and no real GPS. All ten students are simulated.

## Running it

**Windows:** double-click `start.bat`. It opens `index.html` in your browser.

**Any OS:** double-click `index.html`, or open it in a browser.

No install step is needed. The page loads Leaflet from a CDN, so an internet connection is required for the map tiles, Leaflet and OSRM routing.

To stop, close the browser tab.

## Troubleshooting

- **Map is blank grey:** OpenStreetMap tiles did not load. Check the internet connection or a firewall that blocks `tile.openstreetmap.org`. Markers and matching still work.
- **Routes say "fallback":** the public OSRM server could not be reached or timed out. The routes are estimates (straight segment × 1.35), not road geometry. Results are labelled as estimates.
- **Nothing happens on Run Matching:** routing requests are queued one at a time with short gaps. The first run can take several seconds.

## Files

```
index.html        page layout and markup
styles.css        design tokens and styles
js/data.js        students, locations, thresholds, score weights
js/geo.js         haversine, bearings, point-to-segment, overlap
js/scoring.js     weighted compatibility score
js/routing.js     OSRM requests with cache, queue, timeout and fallback
js/matching.js    pair evaluation and greedy seat allocation
js/app.js         page state, map, lists, results, Find a Ride, Offer a Seat
start.bat         Windows launcher (opens index.html)
```

## Matching algorithm

Implemented in `evaluatePair` and `runMatching` (`js/matching.js`).

1. Candidate generation: every driver is paired with every passenger.
2. Cheap rejection: destinations more than 4 km apart (straight line), or departures more than 30 minutes apart.
3. Road routes: original = pickup → destination; modified = driver pickup → rider pickup → rider drop-off → driver destination; rider route = rider pickup → drop-off.
4. Detour = modified − original. Reject if above 4 km.
5. Route overlap: share of the driver's route vertices within 300 m of the rider's route.
6. Direction similarity = max(0, cos(bearing difference)).
7. Score = 100 × (0.30·overlap + 0.25·detour + 0.20·destination + 0.15·direction + 0.10·time), with each component clamped to 0..1. Reject below 40.
8. Rank by score, ties broken by ids.
9. Greedy seat allocation: accept a candidate only if the passenger is still free and the driver has a seat.

Group detours for drivers with two riders are summed pairwise. That is an approximation; the driver is not re-routed jointly.

## Data sources

- **OpenStreetMap tiles:** `https://{s}.tile.openstreetmap.org/`, with attribution.
- **OSRM:** `https://router.project-osrm.org`, the public demo server. It has no SLA, and requests are cached and queued.
- **Fallback:** straight-line distance × 1.35, labelled as an estimate wherever it appears.
- **Coordinates:** DSCE's centre is from a public listing. Destinations and campus pickups are approximate and hand-placed.

## Testing status

- The matching logic was run under Node with OSRM unreachable from the build sandbox. Every route used the fallback model. Results: six compatible pairs, 18 rejected, three groups.
- Not yet tested in a browser on this version. Please open `index.html` once and check that the map, Run Matching Demo, and the two side panels work.
