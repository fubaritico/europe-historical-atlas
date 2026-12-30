/**
 * The point of a shape farthest from its edges — where a label sits best (ATLAS-611: the territory's banner « at the
 * centre of the surface a territory covers, or at the centre of its largest part », the dev, 2026-12-01). Unlike a
 * centroid it is always inside, even in a crescent or a ring, and in a territory of many parts it lands in the widest one.
 *
 * The method is Mapbox's *polylabel* (2016, ISC; written from its description, no code copied): cover the shape's
 * box with square cells, and keep splitting the cell that could still hold a better point — a cell's best possible
 * distance is its centre's plus half its diagonal — until none can beat the best found by more than the precision.
 * The shape is asked for through its signed distance alone, so a territory made of neighbours whose shared borders are
 * not edges of the whole can be asked the same way as one ring.
 */

/** The shape, as the search asks for it. */
export interface PoleQuery {
  /** The box it lies in: `[minX, minY, maxX, maxY]`. */
  readonly bounds: readonly [number, number, number, number]
  /**
   * How far a point is from the shape's edges: positive inside, negative outside.
   * @param x - the point's first coordinate
   * @param y - its second
   * @returns the signed distance, in the coordinates' own units
   */
  readonly signedDistance: (x: number, y: number) => number
}

/** One square of the search: its centre, its half side, its centre's distance and the best it could hold. */
interface Cell {
  /** Its centre's first coordinate. */
  readonly x: number
  /** Its centre's second coordinate. */
  readonly y: number
  /** Half its side. */
  readonly half: number
  /** Its centre's signed distance. */
  readonly distance: number
  /** The greatest distance a point of it could have: its centre's, plus half its diagonal. */
  readonly potential: number
}

/**
 * A cell at a centre.
 * @param x - its centre's first coordinate
 * @param y - its centre's second
 * @param half - half its side
 * @param query - the shape
 * @returns the cell, its distance measured
 */
function cellAt(x: number, y: number, half: number, query: PoleQuery): Cell {
  const distance = query.signedDistance(x, y)
  return { x, y, half, distance, potential: distance + half * Math.SQRT2 }
}

/** A queue of cells, the one of greatest potential first — a binary heap. */
class CellQueue {
  /** The cells, heap-ordered. */
  private readonly cells: Cell[] = []

  /**
   * How many cells wait.
   * @returns the count
   */
  get size(): number {
    return this.cells.length
  }

  /**
   * Add a cell.
   * @param cell - the cell
   */
  push(cell: Cell): void {
    const { cells } = this
    cells.push(cell)
    let at = cells.length - 1
    while (at > 0) {
      const parent = (at - 1) >> 1
      const above = cells[parent]
      if (above === undefined || above.potential >= cell.potential) break
      cells[at] = above
      at = parent
    }
    cells[at] = cell
  }

  /**
   * Take the cell of greatest potential.
   * @returns it, or `undefined` when none waits
   */
  pop(): Cell | undefined {
    const { cells } = this
    const top = cells[0]
    const last = cells.pop()
    if (top === undefined || last === undefined || cells.length === 0) return top
    let at = 0
    for (;;) {
      const left = 2 * at + 1
      const right = left + 1
      let larger = left
      const leftCell = cells[left]
      if (leftCell === undefined) break
      const rightCell = cells[right]
      if (rightCell !== undefined && rightCell.potential > leftCell.potential) larger = right
      const child = cells[larger]
      if (child === undefined || child.potential <= last.potential) break
      cells[at] = child
      at = larger
    }
    cells[at] = last
    return top
  }
}

/**
 * The point of a shape farthest from its edges.
 * @param query - the shape: its box and its signed distance
 * @param precision - how close to the true answer is enough, in the coordinates' units
 * @returns the point; the box's centre when the box has no extent
 */
export function poleOfInaccessibility(query: PoleQuery, precision: number): [number, number] {
  const [minX, minY, maxX, maxY] = query.bounds
  const width = maxX - minX
  const height = maxY - minY
  const side = Math.min(width, height)
  const centre = cellAt(minX + width / 2, minY + height / 2, 0, query)
  if (!(side > 0)) return [centre.x, centre.y]

  // 1. The box covered with square cells of the shorter side.
  const queue = new CellQueue()
  const half = side / 2
  for (let x = minX; x < maxX; x += side) {
    for (let y = minY; y < maxY; y += side) queue.push(cellAt(x + half, y + half, half, query))
  }

  // 2. The cell that could beat the best found split in four, until none can by more than the precision.
  let best = centre
  for (let cell = queue.pop(); cell !== undefined; cell = queue.pop()) {
    if (cell.distance > best.distance) best = cell
    if (cell.potential - best.distance <= precision) continue
    const quarter = cell.half / 2
    queue.push(cellAt(cell.x - quarter, cell.y - quarter, quarter, query))
    queue.push(cellAt(cell.x + quarter, cell.y - quarter, quarter, query))
    queue.push(cellAt(cell.x - quarter, cell.y + quarter, quarter, query))
    queue.push(cellAt(cell.x + quarter, cell.y + quarter, quarter, query))
  }
  return [best.x, best.y]
}
