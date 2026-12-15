import { Injectable, BadRequestException } from '@nestjs/common';
import { KeyCodec, KeyParams } from '../key/key-codec';
import { HexahueAlphabet } from '../alphabet/hexahue-alphabet.service';
import { RotationEngine } from '../rotation/rotation-engine';
import type { RotationDirection } from '../rotation/rotate-block';
import { getCasePixels, HEXAHUE_COLOR_HEX } from '../renderer/palette';
import { parsePng } from '../renderer/png-parser';
import { parseSvg } from '../renderer/svg-parser';
import { decodeGrid } from '../cipher/decode-grid';
import { ColorGrid } from '../shared/types';
import { DecodeRequestDto } from './dto/decode-request.dto';

/** Response shape for POST /decode. Fields other than `message` only come with `steps: true`. */
export interface DecodeResult {
  message: string;
  /** Hex colours, indexed by the digits of `scrambled` and `unrotated`. */
  palette?: string[];
  /** Parsed cryptogram grid, one string per row, one palette index digit per case. */
  scrambled?: string[];
  /** Grid once every step is applied, same encoding as `scrambled`. */
  unrotated?: string[];
  pivotBlockSize?: number;
  /** Rotation direction shared by every step (the inverse of the key's). */
  direction?: RotationDirection;
  /**
   * Block rotations in the order decode applies them, as `[x, y, angleIndex]`:
   * x and y in blocks, angle = angleIndex * 90 degrees. Tuples keep the
   * largest plans (174,306 steps at pivot 1) a few MB smaller than objects.
   */
  steps?: [number, number, number][];
}

const PALETTE_NAMES = Object.keys(HEXAHUE_COLOR_HEX);
const PALETTE = Object.values(HEXAHUE_COLOR_HEX);

// Palette index digits (the palette must stay within 10 colours, checked in
// decode.service.spec.ts) instead of colour names keep the largest grid
// (510 x 510 cases) at about 1 byte per case instead of about 9.
function toIndexRows(grid: ColorGrid): string[] {
  return grid.map((row) =>
    row.map((name) => PALETTE_NAMES.indexOf(name)).join(''),
  );
}

@Injectable()
export class DecodeService {
  constructor(
    private readonly alphabet: HexahueAlphabet,
    private readonly rotationEngine: RotationEngine,
  ) {}

  async decode(dto: DecodeRequestDto): Promise<DecodeResult> {
    let keyParams: KeyParams;
    try {
      keyParams = KeyCodec.decode(dto.key);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    const casePixels = getCasePixels(keyParams.size);

    let grid: ColorGrid;
    try {
      grid =
        dto.format === 'png'
          ? await parsePng(Buffer.from(dto.cryptogram, 'base64'), casePixels)
          : parseSvg(dto.cryptogram, casePixels);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    const gridHeightInCases = grid.length;
    const gridWidthInCases = gridHeightInCases > 0 ? grid[0].length : 0;
    if (
      gridWidthInCases % keyParams.pivotBlockSize !== 0 ||
      gridHeightInCases % keyParams.pivotBlockSize !== 0
    ) {
      throw new BadRequestException(
        `Grid dimensions ${gridWidthInCases}x${gridHeightInCases} are not consistent with pivotBlockSize=${keyParams.pivotBlockSize} from the given key`,
      );
    }

    const unrotated = this.rotationEngine.decode(
      grid,
      keyParams.pivotBlockSize,
      keyParams.rotationSequence,
      keyParams.rotationDirection,
      keyParams.readingOrder,
    );

    const message = decodeGrid(unrotated, this.alphabet);
    if (!dto.steps) return { message };

    const plan = this.rotationEngine.planDecode(
      grid,
      keyParams.pivotBlockSize,
      keyParams.rotationSequence,
      keyParams.rotationDirection,
      keyParams.readingOrder,
    );
    return {
      message,
      palette: PALETTE,
      scrambled: toIndexRows(grid),
      unrotated: toIndexRows(unrotated),
      pivotBlockSize: keyParams.pivotBlockSize,
      direction: plan[0]?.direction,
      steps: plan.map(({ x, y, angle }) => [x, y, angle / 90]),
    };
  }
}
