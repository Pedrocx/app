/**
 * Recursively converts all object keys from snake_case to camelCase.
 * Only keys are transformed — string values (UUIDs, hex colors, dates) are untouched.
 *
 * Used by both the REST interceptor (api.ts) and the WS message handler (useGameStore.ts),
 * since the Go backend serializes everything in snake_case.
 */
export function snakeToCamel(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(snakeToCamel);
  if (val !== null && typeof val === 'object') {
    return Object.fromEntries(
      Object.entries(val as Record<string, unknown>).map(([k, v]) => [
        k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()),
        snakeToCamel(v),
      ])
    );
  }
  return val;
}
