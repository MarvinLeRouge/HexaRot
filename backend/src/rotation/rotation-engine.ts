import { Injectable } from '@nestjs/common';
import { ColorGrid } from '../shared/types';
import { ReadingOrder, RotationSequence } from '../key/key-codec';
import { ReadingOrderRegistry } from '../reading-order/reading-order.registry';
import { rotateBlock, RotationAngle, RotationDirection } from './rotate-block';

const ROTATION_ANGLES: RotationAngle[] = [0, 90, 180, 270];

/** One pivot block rotation: block coordinates (in blocks), angle and direction. */
export interface BlockStep {
  x: number;
  y: number;
  angle: RotationAngle;
  direction: RotationDirection;
}

/**
 * Applies (and inverts) the block-rotation step of the HexaRot cipher: the
 * grid is divided into pivotBlockSize x pivotBlockSize pivot blocks,
 * traversed in the order given by a ReadingOrderStrategy, each rotated
 * according to the rotation sequence (cycling if there are more blocks
 * than sequence entries).
 */
@Injectable()
export class RotationEngine {
  constructor(private readonly readingOrderRegistry: ReadingOrderRegistry) {}

  /** Applies the rotation sequence to every pivot block, in traversal order. */
  encode(
    grid: ColorGrid,
    pivotBlockSize: number,
    rotationSequence: RotationSequence,
    direction: RotationDirection,
    readingOrder: ReadingOrder,
  ): ColorGrid {
    return this.applyToBlocks(
      grid,
      pivotBlockSize,
      rotationSequence,
      direction,
      readingOrder,
      false,
    );
  }

  /**
   * Applies the inverse rotation sequence to every pivot block, in reverse
   * traversal order.
   */
  decode(
    grid: ColorGrid,
    pivotBlockSize: number,
    rotationSequence: RotationSequence,
    direction: RotationDirection,
    readingOrder: ReadingOrder,
  ): ColorGrid {
    return this.applyToBlocks(
      grid,
      pivotBlockSize,
      rotationSequence,
      direction,
      readingOrder,
      true,
    );
  }

  /**
   * Lists the block rotations decode applies, in the order it applies them
   * (reverse traversal order). Each step's x and y are in blocks, not cases,
   * and each block is read from the untouched input grid, so replaying the
   * steps one by one over the scrambled grid ends on the decoded grid.
   */
  planDecode(
    grid: ColorGrid,
    pivotBlockSize: number,
    rotationSequence: RotationSequence,
    direction: RotationDirection,
    readingOrder: ReadingOrder,
  ): BlockStep[] {
    return this.planBlocks(
      grid,
      pivotBlockSize,
      rotationSequence,
      direction,
      readingOrder,
      true,
    );
  }

  private planBlocks(
    grid: ColorGrid,
    pivotBlockSize: number,
    rotationSequence: RotationSequence,
    direction: RotationDirection,
    readingOrder: ReadingOrder,
    inverse: boolean,
  ): BlockStep[] {
    if (!Number.isInteger(pivotBlockSize) || pivotBlockSize < 1) {
      throw new Error(
        `pivotBlockSize must be a positive integer, got ${pivotBlockSize}`,
      );
    }

    for (const entry of rotationSequence) {
      if (!Number.isInteger(entry) || entry < 0 || entry > 3) {
        throw new Error(
          `rotationSequence entries must be integers 0-3 (angle indices), got ${entry}`,
        );
      }
    }

    const widthInBlocks = grid[0].length / pivotBlockSize;
    const heightInBlocks = grid.length / pivotBlockSize;
    const strategy = this.readingOrderRegistry.getStrategy(readingOrder);
    const blockOrder = strategy.getBlockOrder(widthInBlocks, heightInBlocks);

    const effectiveDirection: RotationDirection = inverse
      ? direction === 'cw'
        ? 'ccw'
        : 'cw'
      : direction;

    // Iterating in reverse for decode matches docs/tests/rotation.md's literal
    // wording ("applies the inverse rotation sequence in reverse block order").
    // It does not change the result: each block's angle is derived from its
    // index i in blockOrder (not from iteration position), blocks are
    // pairwise-disjoint regions, and every block is read from the untouched
    // input grid and written into a separate result grid. Iteration order is
    // therefore inert; this follows the spec's stated order anyway rather
    // than relying on that invariant silently.
    const indices = [...blockOrder.keys()];
    const orderedIndices = inverse ? indices.toReversed() : indices;

    return orderedIndices.map((i) => ({
      x: blockOrder[i].x,
      y: blockOrder[i].y,
      angle: ROTATION_ANGLES[rotationSequence[i % rotationSequence.length]],
      direction: effectiveDirection,
    }));
  }

  private applyToBlocks(
    grid: ColorGrid,
    pivotBlockSize: number,
    rotationSequence: RotationSequence,
    direction: RotationDirection,
    readingOrder: ReadingOrder,
    inverse: boolean,
  ): ColorGrid {
    const steps = this.planBlocks(
      grid,
      pivotBlockSize,
      rotationSequence,
      direction,
      readingOrder,
      inverse,
    );
    const result: ColorGrid = grid.map((row) => [...row]);

    for (const { x, y, angle, direction: stepDirection } of steps) {
      const caseX = x * pivotBlockSize;
      const caseY = y * pivotBlockSize;
      const block = extractBlock(grid, caseX, caseY, pivotBlockSize);
      const rotated = rotateBlock(block, angle, stepDirection);
      writeBlock(result, caseX, caseY, pivotBlockSize, rotated);
    }

    return result;
  }
}

function extractBlock(
  grid: ColorGrid,
  x: number,
  y: number,
  size: number,
): ColorGrid {
  const block: ColorGrid = [];
  for (let dy = 0; dy < size; dy++) {
    const row: string[] = [];
    for (let dx = 0; dx < size; dx++) {
      row.push(grid[y + dy][x + dx]);
    }
    block.push(row);
  }
  return block;
}

function writeBlock(
  grid: ColorGrid,
  x: number,
  y: number,
  size: number,
  block: ColorGrid,
): void {
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      grid[y + dy][x + dx] = block[dy][dx];
    }
  }
}
