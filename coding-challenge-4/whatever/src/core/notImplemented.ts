/** Placeholder for a slice that has not landed yet. Each owner deletes its uses. */
export function notImplemented(what: string): never {
  throw new Error(`not implemented: ${what}`);
}
