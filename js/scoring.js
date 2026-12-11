/* Weighted compatibility score (weights from SCORE_WEIGHTS in data.js). Heuristic, not optimal. */
function computeCompatibility(input) {
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const components = {
    overlap: clamp01(input.overlapRatio),
    detour: clamp01(1 - input.detourKm / input.maxDetourKm),
    destination: clamp01(1 - input.destinationKm / input.maxDestinationKm),
    direction: clamp01(input.directionSim),
    time: clamp01(1 - input.timeDiffMin / input.maxTimeDiffMin),
  };
  const weighted =
    SCORE_WEIGHTS.overlap * components.overlap +
    SCORE_WEIGHTS.detour * components.detour +
    SCORE_WEIGHTS.destination * components.destination +
    SCORE_WEIGHTS.direction * components.direction +
    SCORE_WEIGHTS.time * components.time;
  return { total: Math.round(weighted * 1000) / 10, components };
}
