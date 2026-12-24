/**
 * Puts `make`'s value in `table` under `name`, worked out the first time something reads it. The block has a drawing
 * for every few degrees of turn and a key for every frame, and a match uses few of them, so nothing is made up front.
 */
export function lazy<T>(table: Record<string, T>, name: string, make: () => T): void {
  let made: T | undefined;
  Object.defineProperty(table, name, { enumerable: true, get: () => (made ??= make()) });
}
