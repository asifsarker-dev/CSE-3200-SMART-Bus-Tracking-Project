// FR-02, FR-05, NFR-01: Local fare calculation for <200ms offline ticket issuance

export function calculateLocalFare({
  stops = [],
  fareRule,
  fromStopId,
  toStopId,
  passengerCategory = 'REGULAR',
  passengerCount = 1,
}) {
  if (!fareRule) return null;
  const fromStop = stops.find((s) => s.stopId === fromStopId);
  const toStop = stops.find((s) => s.stopId === toStopId);
  if (!fromStop || !toStop || fromStopId === toStopId) return null;

  const distanceKm = Math.abs(toStop.distanceFromStartKm - fromStop.distanceFromStartKm);
  const rawFare = fareRule.baseFare + distanceKm * fareRule.perKmRate;

  let discountRate = 0;
  if (passengerCategory === 'STUDENT') discountRate = fareRule.studentDiscountRate ?? 0.5;
  else if (passengerCategory === 'SENIOR') discountRate = fareRule.seniorDiscountRate ?? 0.3;

  const discounted = rawFare * (1 - discountRate);
  const unitFare = Math.max(fareRule.minimumFare ?? 10, Math.round(discounted));

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    unitFare,
    totalFare: unitFare * passengerCount,
    fareVersionUsed: fareRule.version ?? 1,
  };
}
