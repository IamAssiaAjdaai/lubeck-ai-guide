import { calculateDistanceMeters, estimateWalkingMinutes } from "./distance";
import type { TourBuilderPlace } from "./tourBuilder";

type Point = { lat: number; lng: number };
type Cost = { minutes: number; meters: number };

/** Exact search stays well under a millisecond-scale budget up to this size. */
const EXACT_ORDER_LIMIT = 12;
const MAX_IMPROVEMENT_PASSES = 50;

function leg(from: Point, to: Point): Cost {
  const meters = calculateDistanceMeters(from, to);
  const minutes = meters === undefined ? undefined : estimateWalkingMinutes(meters);
  if (meters === undefined || minutes === undefined) throw new Error("Invalid route coordinates");
  return { minutes, meters };
}

const add = (a: Cost, b: Cost): Cost => ({ minutes: a.minutes + b.minutes, meters: a.meters + b.meters });
const better = (a: Cost, b: Cost) => a.minutes < b.minutes || (a.minutes === b.minutes && a.meters < b.meters - 1e-6);

/**
 * Orders every user-selected place so the walk is as short as possible.
 * Uses the same per-leg minutes as measureWalk, so "fits the budget" agrees with
 * the displayed total. Exact for small selections, 2-opt improved beyond that.
 * Deterministic: ties keep the earlier order of the input places.
 */
export function orderSelectedPlaces<T extends TourBuilderPlace>(
  places: readonly T[],
  start: Point,
  finish?: Point,
): T[] {
  const n = places.length;
  if (n <= 1) return [...places];
  const points = places.map(place => place.coordinates);
  const fromStart = points.map(point => leg(start, point));
  const toFinish = points.map(point => (finish ? leg(point, finish) : { minutes: 0, meters: 0 }));
  const between = points.map(from => points.map(to => leg(from, to)));
  const order = n <= EXACT_ORDER_LIMIT
    ? exactOrder(n, fromStart, toFinish, between)
    : improvedOrder(n, fromStart, toFinish, between);
  return order.map(index => places[index]);
}

function exactOrder(n: number, fromStart: Cost[], toFinish: Cost[], between: Cost[][]): number[] {
  const size = 1 << n;
  const cost: (Cost | undefined)[] = new Array(size * n);
  const previous = new Int8Array(size * n).fill(-1);
  for (let i = 0; i < n; i++) cost[(1 << i) * n + i] = fromStart[i];
  for (let mask = 1; mask < size; mask++) {
    for (let last = 0; last < n; last++) {
      const current = cost[mask * n + last];
      if (!current) continue;
      for (let next = 0; next < n; next++) {
        if (mask & (1 << next)) continue;
        const nextMask = mask | (1 << next);
        const candidate = add(current, between[last][next]);
        const existing = cost[nextMask * n + next];
        if (!existing || better(candidate, existing)) {
          cost[nextMask * n + next] = candidate;
          previous[nextMask * n + next] = last;
        }
      }
    }
  }
  const full = size - 1;
  let bestLast = 0;
  let bestCost: Cost | undefined;
  for (let last = 0; last < n; last++) {
    const total = add(cost[full * n + last]!, toFinish[last]);
    if (!bestCost || better(total, bestCost)) {
      bestCost = total;
      bestLast = last;
    }
  }
  const order: number[] = [];
  for (let mask = full, last = bestLast; last !== -1;) {
    order.push(last);
    const prior = previous[mask * n + last];
    mask &= ~(1 << last);
    last = prior;
  }
  return order.reverse();
}

function improvedOrder(n: number, fromStart: Cost[], toFinish: Cost[], between: Cost[][]): number[] {
  const total = (order: number[]) => order.reduce(
    (sum, index, position) => add(sum, position === 0 ? fromStart[index] : between[order[position - 1]][index]),
    toFinish[order[n - 1]],
  );
  // Nearest-neighbour seed, then 2-opt segment reversals on the open path.
  const order: number[] = [];
  const unused = new Set(Array.from({ length: n }, (_, index) => index));
  while (unused.size) {
    let pick = -1;
    for (const index of unused) {
      const step = order.length ? between[order[order.length - 1]][index] : fromStart[index];
      const best = pick === -1 ? undefined : order.length ? between[order[order.length - 1]][pick] : fromStart[pick];
      if (!best || better(step, best)) pick = index;
    }
    order.push(pick);
    unused.delete(pick);
  }
  let bestCost = total(order);
  for (let pass = 0; pass < MAX_IMPROVEMENT_PASSES; pass++) {
    let improved = false;
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const candidate = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
        const candidateCost = total(candidate);
        if (better(candidateCost, bestCost)) {
          order.splice(0, n, ...candidate);
          bestCost = candidateCost;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return order;
}
