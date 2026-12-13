import { SpiralStrategy } from './spiral.strategy';
import {
  GRID_3x3,
  GRID_1x5,
  GRID_5x1,
  GRID_1x1,
  expectCoversEveryBlockExactlyOnce,
} from '../__fixtures__/reading-order.fixtures';

const EXPECTED_SPIRAL_IN_3x3 = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 2, y: 0 },
  { x: 2, y: 1 },
  { x: 2, y: 2 },
  { x: 1, y: 2 },
  { x: 0, y: 2 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
];

/** 4 wide, 3 tall: the inner ring is a single row, walked left to right. */
const EXPECTED_SPIRAL_IN_4x3 = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 2, y: 0 },
  { x: 3, y: 0 },
  { x: 3, y: 1 },
  { x: 3, y: 2 },
  { x: 2, y: 2 },
  { x: 1, y: 2 },
  { x: 0, y: 2 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: 2, y: 1 },
];

/** 2 wide, 4 tall: the inner ring is a single column, walked top to bottom. */
const EXPECTED_SPIRAL_IN_2x4 = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 1, y: 2 },
  { x: 1, y: 3 },
  { x: 0, y: 3 },
  { x: 0, y: 2 },
  { x: 0, y: 1 },
];

const GRIDS = [
  GRID_3x3,
  GRID_1x5,
  GRID_5x1,
  GRID_1x1,
  { width: 4, height: 3 },
  { width: 2, height: 4 },
  { width: 6, height: 6 },
  { width: 7, height: 2 },
  { width: 3, height: 8 },
];

describe('SpiralStrategy', () => {
  it('exposes id "SPIRAL-IN" by default and "SPIRAL-OUT" when outward', () => {
    expect(new SpiralStrategy().id).toBe('SPIRAL-IN');
    expect(new SpiralStrategy(true).id).toBe('SPIRAL-OUT');
  });

  it('walks a 3x3 grid clockwise from the top-left corner to the centre', () => {
    expect(new SpiralStrategy().getBlockOrder(3, 3)).toEqual(
      EXPECTED_SPIRAL_IN_3x3,
    );
  });

  it('walks a wide non-square grid, ending on its middle row', () => {
    expect(new SpiralStrategy().getBlockOrder(4, 3)).toEqual(
      EXPECTED_SPIRAL_IN_4x3,
    );
  });

  it('walks a tall non-square grid, ending on its inner column', () => {
    expect(new SpiralStrategy().getBlockOrder(2, 4)).toEqual(
      EXPECTED_SPIRAL_IN_2x4,
    );
  });

  it('walks single-row and single-column grids straight', () => {
    const strategy = new SpiralStrategy();
    expect(strategy.getBlockOrder(5, 1).map(({ x }) => x)).toEqual([
      0, 1, 2, 3, 4,
    ]);
    expect(strategy.getBlockOrder(1, 5).map(({ y }) => y)).toEqual([
      0, 1, 2, 3, 4,
    ]);
    expect(strategy.getBlockOrder(1, 1)).toEqual([{ x: 0, y: 0 }]);
  });

  it('SPIRAL-OUT is the exact reverse of SPIRAL-IN, centre to edge', () => {
    for (const { width, height } of GRIDS) {
      expect(new SpiralStrategy(true).getBlockOrder(width, height)).toEqual(
        new SpiralStrategy().getBlockOrder(width, height).reverse(),
      );
    }
  });

  it.each([false, true])(
    'covers every block exactly once on square and non-square grids (outward=%s)',
    (outward) => {
      const strategy = new SpiralStrategy(outward);
      for (const { width, height } of GRIDS) {
        expectCoversEveryBlockExactlyOnce(
          strategy.getBlockOrder(width, height),
          width,
          height,
        );
      }
    },
  );
});
