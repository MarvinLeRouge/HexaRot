// Prevent Jest from parsing PrismaService's generated ESM Prisma client.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class MockPrismaService {},
}));

import { BadRequestException } from '@nestjs/common';
import { DecodeService } from './decode.service';
import { EncodeService } from './encode.service';
import { EncodeRequestDto } from './dto/encode-request.dto';
import { DecodeRequestDto } from './dto/decode-request.dto';
import { RotationEngine } from '../rotation/rotation-engine';
import { ReadingOrderRegistry } from '../reading-order/reading-order.registry';
import { PngRenderer } from '../renderer/png-renderer';
import { SvgRenderer } from '../renderer/svg-renderer';
import { HexahueAlphabet } from '../alphabet/hexahue-alphabet.service';
import { MockAlphabet } from '../../test/utils/mock-alphabet';
import { KeyCodec } from '../key/key-codec';
import { HEXAHUE_COLOR_HEX } from '../renderer/palette';

function makeServices() {
  const alphabet = new MockAlphabet();
  const rotationEngine = new RotationEngine(new ReadingOrderRegistry());
  const encodeService = new EncodeService(
    alphabet as unknown as HexahueAlphabet,
    rotationEngine,
    new PngRenderer(),
    new SvgRenderer(),
  );
  const decodeService = new DecodeService(
    alphabet as unknown as HexahueAlphabet,
    rotationEngine,
  );
  return { encodeService, decodeService };
}

const BASE_ENCODE_DTO: EncodeRequestDto = {
  message: 'ABC',
  pivotBlockSize: 5,
  rotationSequence: [0, 1, 2, 3],
  rotationDirection: 'cw',
  readingOrder: 'LR-TB',
  size: 'medium',
};

describe('DecodeService', () => {
  describe('round-trip', () => {
    it('decodes a PNG cryptogram produced by encoding and recovers the original message as a prefix', async () => {
      const { encodeService, decodeService } = makeServices();
      const encoded = await encodeService.encode(BASE_ENCODE_DTO);

      const decodeDto: DecodeRequestDto = {
        cryptogram: encoded.png,
        format: 'png',
        key: encoded.key,
      };

      const result = await decodeService.decode(decodeDto);
      expect(result.message.startsWith('ABC')).toBe(true);
    });

    it('decodes an SVG cryptogram produced by encoding and recovers the original message as a prefix', async () => {
      const { encodeService, decodeService } = makeServices();
      const encoded = await encodeService.encode(BASE_ENCODE_DTO);

      const decodeDto: DecodeRequestDto = {
        cryptogram: encoded.svg,
        format: 'svg',
        key: encoded.key,
      };

      const result = await decodeService.decode(decodeDto);
      expect(result.message.startsWith('ABC')).toBe(true);
    });

    it.each(['LR-TB', 'RL-TB', 'TB-LR', 'BT-LR'] as const)(
      'recovers the message for reading order %s',
      async (readingOrder) => {
        const { encodeService, decodeService } = makeServices();
        const encoded = await encodeService.encode({
          ...BASE_ENCODE_DTO,
          readingOrder,
        });
        const result = await decodeService.decode({
          cryptogram: encoded.png,
          format: 'png',
          key: encoded.key,
        });
        expect(result.message.startsWith('ABC')).toBe(true);
      },
    );

    it.each(['cw', 'ccw'] as const)(
      'recovers the message for rotation direction %s',
      async (rotationDirection) => {
        const { encodeService, decodeService } = makeServices();
        const encoded = await encodeService.encode({
          ...BASE_ENCODE_DTO,
          rotationDirection,
        });
        const result = await decodeService.decode({
          cryptogram: encoded.png,
          format: 'png',
          key: encoded.key,
        });
        expect(result.message.startsWith('ABC')).toBe(true);
      },
    );

    it("parses the image at the key's own size, ignoring a differing request size", async () => {
      const { encodeService, decodeService } = makeServices();
      const encoded = await encodeService.encode({
        ...BASE_ENCODE_DTO,
        size: 'small',
      });

      const result = await decodeService.decode({
        cryptogram: encoded.png,
        format: 'png',
        key: encoded.key,
        size: 'medium',
      });
      expect(result.message.startsWith('ABC')).toBe(true);
    });
  });

  describe('animation steps (FEAT-017)', () => {
    it('returns only the message when steps is not requested', async () => {
      const { encodeService, decodeService } = makeServices();
      const encoded = await encodeService.encode(BASE_ENCODE_DTO);

      const result = await decodeService.decode({
        cryptogram: encoded.png,
        format: 'png',
        key: encoded.key,
      });

      expect(result).toEqual({ message: result.message });
    });

    it('returns both grids as palette index rows and one step per block', async () => {
      const { encodeService, decodeService } = makeServices();
      const encoded = await encodeService.encode(BASE_ENCODE_DTO);

      const result = await decodeService.decode({
        cryptogram: encoded.svg,
        format: 'svg',
        key: encoded.key,
        steps: true,
      });

      expect(result.palette).toContain('#ff00ff');
      expect(result.pivotBlockSize).toBe(BASE_ENCODE_DTO.pivotBlockSize);
      const rows = result.scrambled ?? [];
      const size = result.pivotBlockSize ?? 0;
      expect(result.steps).toHaveLength(
        (rows.length / size) * (rows[0].length / size),
      );
      expect(result.unrotated).toHaveLength(rows.length);
      expect(result.unrotated).not.toEqual(rows);
      expect(result.direction).toBe('ccw');
      expect(result.steps?.[0]).toEqual([
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
      ]);
    });

    it('keeps the palette within 10 colours, since each case is one digit', () => {
      expect(Object.keys(HEXAHUE_COLOR_HEX).length).toBeLessThanOrEqual(10);
    });
  });

  describe('errors', () => {
    it('throws BadRequestException when key is malformed', async () => {
      const { decodeService } = makeServices();
      const dto = {
        cryptogram: 'irrelevant',
        format: 'png',
        key: 'not-a-key',
      } as DecodeRequestDto;
      await expect(decodeService.decode(dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws BadRequestException when the PNG cryptogram is not a valid image', async () => {
      const { decodeService } = makeServices();
      const key = KeyCodec.encode({
        version: 1,
        pivotBlockSize: 5,
        rotationSequence: [0, 1, 2, 3],
        rotationDirection: 'cw',
        readingOrder: 'LR-TB',
        size: 'medium',
      });
      const dto = {
        cryptogram: Buffer.from('not a png', 'utf-8').toString('base64'),
        format: 'png',
        key,
      } as DecodeRequestDto;
      await expect(decodeService.decode(dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws BadRequestException when the SVG cryptogram is not valid SVG', async () => {
      const { decodeService } = makeServices();
      const key = KeyCodec.encode({
        version: 1,
        pivotBlockSize: 5,
        rotationSequence: [0, 1, 2, 3],
        rotationDirection: 'cw',
        readingOrder: 'LR-TB',
        size: 'medium',
      });
      const dto = {
        cryptogram: 'not svg at all',
        format: 'svg',
        key,
      } as DecodeRequestDto;
      await expect(decodeService.decode(dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws BadRequestException when grid dimensions are inconsistent with the key pivotBlockSize', async () => {
      const { encodeService, decodeService } = makeServices();
      const encoded = await encodeService.encode(BASE_ENCODE_DTO);
      const mismatchedKey = KeyCodec.encode({
        version: 1,
        pivotBlockSize: 7,
        rotationSequence: [0, 1, 2, 3],
        rotationDirection: 'cw',
        readingOrder: 'LR-TB',
        size: 'medium',
      });
      const dto = {
        cryptogram: encoded.png,
        format: 'png',
        key: mismatchedKey,
      } as DecodeRequestDto;
      await expect(decodeService.decode(dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
