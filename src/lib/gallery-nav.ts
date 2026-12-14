/** Index one step forward (dir 1) or back (dir -1), wrapping past either end. Kept free of DB imports so client code can use it. */
export function wrapIndex(i: number, dir: 1 | -1, count: number): number {
  return (((i + dir) % count) + count) % count;
}
