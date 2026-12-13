import {
  BlockCoordinate,
  ReadingOrder,
  ReadingOrderStrategy,
} from '../reading-order-strategy.interface';

/**
 * Clockwise spiral block traversal, ring by ring.
 * SPIRAL-IN starts at the top-left corner and walks inward to the centre;
 * with `outward`, SPIRAL-OUT walks the exact same path in reverse, from the
 * centre out to the top-left corner.
 */
export class SpiralStrategy implements ReadingOrderStrategy {
  readonly id: ReadingOrder;

  constructor(private readonly outward: boolean = false) {
    this.id = outward ? 'SPIRAL-OUT' : 'SPIRAL-IN';
  }

  getBlockOrder(
    widthInBlocks: number,
    heightInBlocks: number,
  ): BlockCoordinate[] {
    const inward = walkInward(widthInBlocks, heightInBlocks);
    return this.outward ? inward.reverse() : inward;
  }
}

function walkInward(width: number, height: number): BlockCoordinate[] {
  const coords: BlockCoordinate[] = [];
  let top = 0;
  let bottom = height - 1;
  let left = 0;
  let right = width - 1;
  while (top <= bottom && left <= right) {
    for (let x = left; x <= right; x++) coords.push({ x, y: top });
    for (let y = top + 1; y <= bottom; y++) coords.push({ x: right, y });
    // A single remaining row or column has no bottom or left side to walk back.
    if (top < bottom && left < right) {
      for (let x = right - 1; x >= left; x--) coords.push({ x, y: bottom });
      for (let y = bottom - 1; y > top; y--) coords.push({ x: left, y });
    }
    top++;
    bottom--;
    left++;
    right--;
  }
  return coords;
}
