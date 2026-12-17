// frontend/src/utils/rewards.js
//
// Rewards points and ShareRide Coins are *derived* from the rider's
// real completed-ride count (fetched from GET /api/rides/my) rather
// than stored anywhere - there's no rewards/wallet table in the
// schema, so this keeps the numbers honest and always in sync with
// what's actually in the database: 20 points + 5 coins per completed
// ride, tiers unlocked by total points.

export const TIERS = [
  { name: 'Bronze', min: 0, color: '#B08D57' },
  { name: 'Silver', min: 200, color: '#9AA5B1' },
  { name: 'Gold', min: 500, color: '#FFC93C' },
  { name: 'Platinum', min: 1000, color: '#2DD9B5' },
];

const POINTS_PER_RIDE = 20;
const COINS_PER_RIDE = 5;

export function computeRewards(completedRidesCount) {
  const count = Number(completedRidesCount) || 0;
  const points = count * POINTS_PER_RIDE;
  const coins = count * COINS_PER_RIDE;

  let tierIndex = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (points >= TIERS[i].min) tierIndex = i;
  }
  const tier = TIERS[tierIndex];
  const next = TIERS[tierIndex + 1] || null;

  return {
    points,
    coins,
    tier: tier.name,
    tierColor: tier.color,
    nextTier: next ? next.name : null,
    pointsToNext: next ? Math.max(0, next.min - points) : 0,
    progressPct: next ? Math.min(100, Math.round(((points - tier.min) / (next.min - tier.min)) * 100)) : 100,
  };
}
