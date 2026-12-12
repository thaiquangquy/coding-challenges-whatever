// Owner: B (Merger and Distance). AC-10: the shortest road route between two depots.
import { notImplemented } from '../core/notImplemented.js';
import type { Road } from '../types.js';

/** Roads as an undirected graph, keyed by normalise(depot name). */
export interface RoadGraph {
  readonly neighbours: ReadonlyMap<string, ReadonlyArray<readonly [string, number]>>;
}

export function buildRoadGraph(_roads: readonly Road[]): RoadGraph {
  return notImplemented('distance/shortestPath.buildRoadGraph');
}

/** Length of the shortest route in km: 0 for the same depot, Infinity when no route joins them. */
export function shortestKm(_graph: RoadGraph, _from: string, _to: string): number {
  return notImplemented('distance/shortestPath.shortestKm');
}
