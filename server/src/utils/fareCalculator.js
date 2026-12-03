/**
 * Compute distance-based fare between two stops using a versioned Fare rule (FR-02).
 * @param {object} params
 * @param {Array} params.stops - Route stops array with stopId and distanceFromStartKm
 * @param {object} params.fareRule - Active Fare document
 * @param {string} params.fromStopId
 * @param {string} params.toStopId
 * @param {'REGULAR'|'STUDENT'|'SENIOR'} [params.passengerCategory='REGULAR']
 * @param {number} [params.passengerCount=1]
 */
function calculateFare({
  stops,
  fareRule,
  fromStopId,
  toStopId,
  passengerCategory = 'REGULAR',
  passengerCount = 1,
}) {
  if (!Array.isArray(stops) || stops.length < 2) {
    const err = new Error('Route must have at least two stops');
    err.statusCode = 400;
    throw err;
  }

  const fromStop = stops.find((s) => s.stopId === fromStopId);
  const toStop = stops.find((s) => s.stopId === toStopId);

  if (!fromStop || !toStop) {
    const err = new Error('Invalid boarding or destination stop');
    err.statusCode = 400;
    throw err;
  }

  if (fromStop.stopId === toStop.stopId) {
    const err = new Error('Boarding and destination stops cannot be the same');
    err.statusCode = 400;
    throw err;
  }

  const distanceKm = Math.abs(toStop.distanceFromStartKm - fromStop.distanceFromStartKm);
  const rawSingleFare = Math.max(
    fareRule.minimumFare,
    fareRule.baseFare + distanceKm * fareRule.perKmRate
  );

  let discountRate = 0;
  if (passengerCategory === 'STUDENT') {
    discountRate = fareRule.studentDiscountRate ?? 0.5;
  } else if (passengerCategory === 'SENIOR') {
    discountRate = fareRule.seniorDiscountRate ?? 0.3;
  }

  const discountedSingleFare = Math.max(
    fareRule.minimumFare,
    Math.round(rawSingleFare * (1 - discountRate))
  );

  const totalFare = discountedSingleFare * passengerCount;

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    unitFare: discountedSingleFare,
    totalFare,
    fareVersionUsed: fareRule.version,
  };
}

module.exports = { calculateFare };
