/**
 * Compute bus occupancy rate and crowd density tier (FR-08, TSK-502).
 * - SEATS_AVAILABLE: <= 75% of seatingCapacity
 * - STANDING_ONLY: > 75% of seatingCapacity and <= 100% of maxTotalCapacity
 * - OVERCROWDED: > 100% of maxTotalCapacity
 */
function computeOccupancyStatus(currentOccupancy, seatingCapacity, maxTotalCapacity) {
  const safeCount = Math.max(0, Number(currentOccupancy) || 0);
  const safeSeating = Math.max(1, Number(seatingCapacity) || 40);
  const safeTotal = Math.max(safeSeating, Number(maxTotalCapacity) || 60);

  const occupancyRate = Number(((safeCount / safeTotal) * 100).toFixed(1));
  const seatThreshold = safeSeating * 0.75;

  let crowdTier = 'SEATS_AVAILABLE';
  let crowdBadge = 'Green: Low';

  if (safeCount > safeTotal) {
    crowdTier = 'OVERCROWDED';
    crowdBadge = 'Red: Crowded';
  } else if (safeCount > seatThreshold) {
    crowdTier = 'STANDING_ONLY';
    crowdBadge = 'Yellow: Medium';
  }

  return {
    currentOccupancy: safeCount,
    occupancyRate,
    crowdTier,
    crowdBadge,
  };
}

module.exports = { computeOccupancyStatus };
