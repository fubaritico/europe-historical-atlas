/**
 * Lay the cursor's line at a point of the ruler — by hand, outside React's render: during a drag it moves with each
 * pointer move, which no component state may follow (`rules/troubleshooting.md`).
 * @param line - the cursor's line; nothing is done before it is mounted
 * @param fraction - the point, from the ruler's start (`0`) to its end (`1`)
 */
export function placeCursor(line: HTMLElement | null, fraction: number): void {
  if (line !== null) line.style.left = `${String(fraction * 100)}%`
}
