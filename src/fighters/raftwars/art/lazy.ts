/**
 * A table whose values are worked out the first time something reads them. The kids have dozens of drawings and clips
 * and a match uses few of them at a time, so nothing is made while the game loads.
 */
export function lazily<T>(makers: Record<string, () => T>): Record<string, T> {
  const table: Record<string, T> = {};
  for (const [name, make] of Object.entries(makers)) lazy(table, name, make);
  return table;
}

export function lazy<T>(table: Record<string, T>, name: string, make: () => T): void {
  let made: T | undefined;
  Object.defineProperty(table, name, { enumerable: true, configurable: true, get: () => (made ??= make()) });
}
