import { describe, expect, it } from 'vitest';
import { gramsToKilograms, kilogramsToGrams } from '../../src/core/units.js';

describe('mass units', () => {
  it('converts kilograms to grams', () => {
    expect(kilogramsToGrams(0)).toBe(0);
    expect(kilogramsToGrams(60)).toBe(60000);
    expect(kilogramsToGrams(0.5)).toBe(500);
  });

  it('rounds fractional kilograms to whole grams', () => {
    expect(kilogramsToGrams(2.01)).toBe(2010);
    expect(kilogramsToGrams(1.005)).toBe(1005);
  });

  it('converts grams to kilograms', () => {
    expect(gramsToKilograms(0)).toBe(0);
    expect(gramsToKilograms(60000)).toBe(60);
    expect(gramsToKilograms(500)).toBe(0.5);
  });

  it('round-trips whole kilograms', () => {
    for (const kilograms of [0, 1, 20, 60, 100, 1500]) {
      expect(gramsToKilograms(kilogramsToGrams(kilograms))).toBe(kilograms);
    }
  });
});
