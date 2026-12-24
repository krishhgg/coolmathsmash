/**
 * Puts `make`'s value in `table` under `name`, worked out the first time something reads it. Wheely has a drawing for
 * every way he turns and a key for every frame, and a match uses few of them.
 */
export function lazy<T>(table: Record<string, T>, name: string, make: () => T): void {
  let made: T | undefined;
  Object.defineProperty(table, name, { enumerable: true, get: () => (made ??= make()) });
}
