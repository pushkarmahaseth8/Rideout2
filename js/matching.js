/*
 * Road-based matching.
 * evaluatePair: scores one driver-rider combination with real (or fallback) road routes.
 * runMatching:  evaluates every driver x passenger pair, ranks them, and assigns seats greedily.
 */

async function evaluatePair(driver, rider, driverId) {
  const dPickup = driver.pickup.coords;
  const dDest = driver.destination.coords;
  const rPickup = rider.pickup.coords;
  const rDest = rider.destination.coords;

  const destinationKm = haversineKm(dDest, rDest);
  if (destinationKm > MATCH_CONFIG.maxDestinationKm) {
    return { reason: `Destinations ${destinationKm.toFixed(1)} km apart (limit ${MATCH_CONFIG.maxDestinationKm} km)` };
  }
  const timeDiffMin = minutesBetween(driver.departure, rider.departure);
  if (timeDiffMin > MATCH_CONFIG.maxTimeDiffMin) {
    return { reason: `Departure ${timeDiffMin} min apart (limit ${MATCH_CONFIG.maxTimeDiffMin} min)` };
  }

  const [original, modified, riderRoute] = await Promise.all([
    routingService.getRoute([dPickup, dDest]),
    routingService.getRoute([dPickup, rPickup, rDest, dDest]),
    routingService.getRoute([rPickup, rDest]),
  ]);

  const originalKm = original.distanceKm;
  const modifiedKm = modified.distanceKm;
  const detourKm = Math.max(0, modifiedKm - originalKm);
  if (detourKm > MATCH_CONFIG.maxDetourKm) {
    return { reason: `Detour +${detourKm.toFixed(1)} km exceeds ${MATCH_CONFIG.maxDetourKm} km` };
  }

  const overlapRatio = routeOverlapRatio(original.geometry, riderRoute.geometry, MATCH_CONFIG.overlapRadiusKm);
  const directionSim = directionSimilarity(dPickup, dDest, rPickup, rDest);
  const breakdown = computeCompatibility({
    overlapRatio,
    detourKm,
    maxDetourKm: MATCH_CONFIG.maxDetourKm,
    destinationKm,
    maxDestinationKm: MATCH_CONFIG.maxDestinationKm,
    directionSim,
    timeDiffMin,
    maxTimeDiffMin: MATCH_CONFIG.maxTimeDiffMin,
  });
  if (breakdown.total < MATCH_CONFIG.minScore) {
    return { reason: `Compatibility ${breakdown.total} below ${MATCH_CONFIG.minScore}` };
  }

  return {
    candidate: {
      driverId,
      passengerId: rider.id,
      originalKm,
      modifiedKm,
      detourKm,
      overlapRatio,
      directionSim,
      destinationKm,
      timeDiffMin,
      score: breakdown.total,
      geometryOriginal: original.geometry,
      geometryModified: modified.geometry,
      usingFallback: [original, modified, riderRoute].some((r) => r.source === 'fallback'),
    },
  };
}

async function runMatching(students, runId) {
  const drivers = students.filter((s) => s.role === 'driver');
  const passengers = students.filter((s) => s.role === 'passenger');
  const candidates = [];
  const rejected = [];

  for (const driver of drivers) {
    for (const passenger of passengers) {
      const r = await evaluatePair(driver, passenger, driver.id);
      if (r.candidate) candidates.push(r.candidate);
      else rejected.push({ driverId: driver.id, passengerId: passenger.id, reason: r.reason || 'Rejected' });
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.driverId.localeCompare(b.driverId) || a.passengerId.localeCompare(b.passengerId));

  const seatsLeft = new Map(drivers.map((d) => [d.id, d.seats]));
  const assigned = new Set();
  const groups = new Map();

  for (const c of candidates) {
    if (assigned.has(c.passengerId)) continue;
    const left = seatsLeft.get(c.driverId) || 0;
    if (left <= 0) continue;
    assigned.add(c.passengerId);
    seatsLeft.set(c.driverId, left - 1);
    const g = groups.get(c.driverId) || { driverId: c.driverId, passengerIds: [], pairs: [], totalDetourKm: 0 };
    g.passengerIds.push(c.passengerId);
    g.pairs.push(c);
    g.totalDetourKm += c.detourKm;
    groups.set(c.driverId, g);
  }

  return {
    runId,
    groups: [...groups.values()],
    candidates,
    rejected,
    usedFallback: candidates.some((c) => c.usingFallback),
    finishedAt: Date.now(),
  };
}
