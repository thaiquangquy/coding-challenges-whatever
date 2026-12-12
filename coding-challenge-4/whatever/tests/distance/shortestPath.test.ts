import { describe, expect, it } from 'vitest';
import { buildRoadGraph, shortestKm } from '../../src/distance/shortestPath.js';
import { exampleData } from '../support/data.js';

const graph = buildRoadGraph(exampleData().roads.roads);

describe('shortestKm on the example roads', () => {
  it('uses a direct road when it is the shortest', () => {
    expect(shortestKm(graph, 'Đồng Nai', 'Hồ Chí Minh')).toBe(35);
  });

  it('finds a route that is not the direct road: Bình Phước to Đồng Nai is 85 + 25, not 120', () => {
    expect(shortestKm(graph, 'Bình Phước', 'Đồng Nai')).toBe(110);
  });

  it('crosses many roads: Hà Nội to Hồ Chí Minh (order-0021)', () => {
    expect(shortestKm(graph, 'Hà Nội', 'Hồ Chí Minh')).toBe(1630);
  });

  it('works both ways', () => {
    expect(shortestKm(graph, 'Đồng Nai', 'Bình Phước')).toBe(110);
    expect(shortestKm(graph, 'Hồ Chí Minh', 'Hà Nội')).toBe(1630);
  });

  it('is 0 km for the same depot, even one that is not in roads.json', () => {
    expect(shortestKm(graph, 'Đà Nẵng', 'Đà Nẵng')).toBe(0);
    expect(shortestKm(graph, 'Kiên Giang', 'Kiên Giang')).toBe(0);
  });

  it('is Infinity when a depot is not in roads.json (order-0022)', () => {
    expect(shortestKm(graph, 'Kiên Giang', 'Hồ Chí Minh')).toBe(Infinity);
  });

  it('matches names through normalise()', () => {
    expect(shortestKm(graph, 'Tỉnh Đồng Nai', 'TP Hồ Chí Minh')).toBe(35);
  });
});

describe('shortestKm on a small graph', () => {
  const small = buildRoadGraph([
    { from: 'A', to: 'B', km: 10 },
    { from: 'B', to: 'C', km: 10 },
    { from: 'C', to: 'D', km: 10 },
    { from: 'A', to: 'D', km: 40 },
    { from: 'E', to: 'F', km: 5 },
  ]);

  it('prefers three short roads over one long one', () => {
    expect(shortestKm(small, 'A', 'D')).toBe(30);
  });

  it('is Infinity between two parts that no road joins', () => {
    expect(shortestKm(small, 'A', 'F')).toBe(Infinity);
  });
});
