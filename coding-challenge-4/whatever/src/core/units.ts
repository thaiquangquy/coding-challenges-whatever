const GRAMS_PER_KILOGRAM = 1000;

export function kilogramsToGrams(kilograms: number): number {
  return kilograms * GRAMS_PER_KILOGRAM;
}

export function gramsToKilograms(grams: number): number {
  return grams / GRAMS_PER_KILOGRAM;
}
