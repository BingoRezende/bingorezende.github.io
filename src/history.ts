/** Pure history mutations, shared by the master UI and tests. */

export function appendNumber(prev: number[], n: number): number[] {
  if (!Number.isInteger(n) || n < 1 || n > 75) return prev;
  if (prev.includes(n)) return prev;
  return [...prev, n];
}

export function removeNumber(prev: number[], n: number): number[] {
  return prev.filter((x) => x !== n);
}