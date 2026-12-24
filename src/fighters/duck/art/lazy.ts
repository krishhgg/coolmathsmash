/**
 * Puts `make`'s value in `table` under `name`, worked out the first time something reads it. A match shows a few of the
 * Duck's drawings and clips at a time, so none of them are made while the game loads.
 */
export function lazy<T>(table: Record<string, T>, name: string, make: () => T): void {
  let made: T | undefined;
  Object.defineProperty(table, name, {
    enumerable: true,
    configurable: true,
    get: () => (made ??= make()),
  });
}

/** A table of `lazy` entries. */
export function lazily<T>(makers: Record<string, () => T>): Record<string, T> {
  const table: Record<string, T> = {};
  for (const [name, make] of Object.entries(makers)) lazy(table, name, make);
  return table;
}
