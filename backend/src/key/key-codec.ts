import type { ReadingOrder } from '../reading-order/reading-order-strategy.interface';
import type { CaseSize } from '../shared/types/case-size.type';

export type { ReadingOrder };

/**
 * Rotation angle indices, where 0-3 map to [0°, 90°, 180°, 270°].
 * The rotation engine cycles through this sequence when processing blocks.
 * V1 keys hold one of the 24 permutations of [0, 1, 2, 3]; V2 and V3 keys hold
 * MIN_ROTATION_SEQUENCE_LENGTH to MAX_ROTATION_SEQUENCE_LENGTH free angles,
 * repetitions allowed, never all 0.
 */
export type RotationSequence = number[];

/** Shortest rotation sequence a V2 or V3 key can hold. */
export const MIN_ROTATION_SEQUENCE_LENGTH = 4;
/** Longest rotation sequence a V2 or V3 key can hold. */
export const MAX_ROTATION_SEQUENCE_LENGTH = 32;

/**
 * Longest key string the API accepts before decoding (a V2 key is at most
 * 20 characters): keeps a junk key from being echoed back at full size in
 * the 400 error message.
 */
export const MAX_KEY_INPUT_LENGTH = 32;

/** Parameters encoded in a HexaRot key. */
export interface KeyParams {
  /**
   * Key format version: 1 for keys handed out before FEAT-032 and 2 for keys
   * handed out before FEAT-019 (both decode only), 3 for every key produced
   * by `KeyCodec.encode`.
   */
  version: 1 | 2 | 3;
  /** Size of each pivot block in cases (T×T). */
  pivotBlockSize: number;
  /** Rotation angle indices, applied cyclically over the blocks. */
  rotationSequence: RotationSequence;
  /**
   * Rotation direction applied to all blocks. A V2 or V3 key always decodes as
   * `cw`: `encode` folds `ccw` into the angles (90° ccw is 270° cw).
   */
  rotationDirection: 'cw' | 'ccw';
  /** Block traversal order. */
  readingOrder: ReadingOrder;
  /** Rendered case size used to produce (and required to decode) the cryptogram. */
  size: CaseSize;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const KEY_PREFIX = 'HR';
const KEY_SEPARATOR = '·';
const VERSION_V1 = '1';
const VERSION_V2 = '2';
const VERSION_V3 = '3';
const V1_PAYLOAD_LENGTH = 4;
const PAYLOAD_RADIX = 36;
const BASE36_PAYLOAD = /^[0-9A-Z]+$/i;

/**
 * All 10 reading orders, by key index. V1 and V2 keys hold a 3-bit index, so
 * they only reach the first 8; the spirals (8-9) need a V3 key. Never reorder.
 */
export const READING_ORDERS: ReadingOrder[] = [
  'LR-TB',
  'RL-TB',
  'TB-LR',
  'BT-LR',
  'LR-TB-ALT',
  'RL-TB-ALT',
  'TB-LR-ALT',
  'BT-LR-ALT',
  'SPIRAL-IN',
  'SPIRAL-OUT',
];

/** All 3 case sizes, indexed 0-2. Index 3 is reserved (unused). */
export const CASE_SIZES: CaseSize[] = ['small', 'medium', 'large'];

/**
 * All 24 permutations of [0, 1, 2, 3] in lexicographic order, the V1
 * rotation sequence table. Index 0 = [0,1,2,3], index 23 = [3,2,1,0].
 */
const V1_ROTATION_SEQUENCES: RotationSequence[] = buildPermutations([
  0, 1, 2, 3,
]);

function buildPermutations(arr: number[]): RotationSequence[] {
  if (arr.length === 0) return [[]];
  const result: RotationSequence[] = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const perm of buildPermutations(rest)) {
      result.push([arr[i], ...perm]);
    }
  }
  return result;
}

// ─── V1 bit layout (decode only) ──────────────────────────────────────────────
//
// A 19-bit integer encoded as a 4-digit base36 string:
//   bits  0–7  → pivotBlockSize  (uint8, 1–255)
//   bits  8–10 → readingOrderIndex (0–7)
//   bit  11    → rotationDirection (0 = cw, 1 = ccw)
//   bits 12–16 → rotationSequenceIndex (0–23)
//   bits 17–18 → sizeIndex (0–2; 3 is reserved)

function unpackV1(payload: number): Omit<KeyParams, 'version'> {
  return {
    pivotBlockSize: payload & 0xff,
    readingOrder: READING_ORDERS[(payload >> 8) & 0x07],
    rotationDirection: ((payload >> 11) & 0x01) === 1 ? 'ccw' : 'cw',
    rotationSequence: V1_ROTATION_SEQUENCES[(payload >> 12) & 0x1f],
    size: CASE_SIZES[(payload >> 17) & 0x03],
  };
}

// ─── V2 and V3 bit layouts ────────────────────────────────────────────────────
//
// An (H + 2L)-bit integer, L being the sequence length and H the header
// size, encoded in base36 and zero-padded to the length of the largest
// (H + 2L)-bit value, so the key length depends on L only:
//   bits  0–7  → pivotBlockSize  (uint8, 1–255)
//   then       → readingOrderIndex (V2: 3 bits, 0–7; V3: 4 bits, 0–9)
//   then 2 bits → sizeIndex (0–2; 3 is reserved)
//   then 5 bits → L - 4 (0–28)
//   bits H+2i  → angle index i (0–3), for i in 0..L-1
// V2 (H = 18) gives 6 to 16 characters, V3 (H = 19) 6 to 17.
// The length sits in the low bits so a decoder can read it before the angles.

interface SequenceLayout {
  orderBits: bigint;
  sizeShift: bigint;
  lengthShift: bigint;
  headerBits: number;
}

function buildLayout(orderBits: number): SequenceLayout {
  const sizeShift = 8 + orderBits;
  return {
    orderBits: BigInt(orderBits),
    sizeShift: BigInt(sizeShift),
    lengthShift: BigInt(sizeShift + 2),
    headerBits: sizeShift + 7,
  };
}

const V2_LAYOUT = buildLayout(3);
const V3_LAYOUT = buildLayout(4);

function payloadLength(layout: SequenceLayout, sequenceLength: number): number {
  const bits = BigInt(layout.headerBits + 2 * sequenceLength);
  return ((1n << bits) - 1n).toString(PAYLOAD_RADIX).length;
}

function payloadLengthRange(layout: SequenceLayout): [number, number] {
  return [
    payloadLength(layout, MIN_ROTATION_SEQUENCE_LENGTH),
    payloadLength(layout, MAX_ROTATION_SEQUENCE_LENGTH),
  ];
}

function packV3(params: KeyParams, sequence: RotationSequence): string {
  const layout = V3_LAYOUT;
  let payload =
    BigInt(params.pivotBlockSize) |
    (BigInt(READING_ORDERS.indexOf(params.readingOrder)) << 8n) |
    (BigInt(CASE_SIZES.indexOf(params.size)) << layout.sizeShift) |
    (BigInt(sequence.length - MIN_ROTATION_SEQUENCE_LENGTH) <<
      layout.lengthShift);
  sequence.forEach((angle, i) => {
    payload |= BigInt(angle) << BigInt(layout.headerBits + 2 * i);
  });
  return payload
    .toString(PAYLOAD_RADIX)
    .toUpperCase()
    .padStart(payloadLength(layout, sequence.length), '0');
}

function parseBase36(payload: string): bigint {
  let value = 0n;
  for (const char of payload.toLowerCase()) {
    value = value * 36n + BigInt(parseInt(char, PAYLOAD_RADIX));
  }
  return value;
}

function unpackSequenceKey(
  layout: SequenceLayout,
  key: string,
  payloadStr: string,
): Omit<KeyParams, 'version'> {
  const payload = parseBase36(payloadStr);
  const sequenceLength =
    Number((payload >> layout.lengthShift) & 0x1fn) +
    MIN_ROTATION_SEQUENCE_LENGTH;
  if (sequenceLength > MAX_ROTATION_SEQUENCE_LENGTH) {
    throw new Error(
      `Invalid key format: "${key}" (unpacks to a sequence length over ${MAX_ROTATION_SEQUENCE_LENGTH})`,
    );
  }
  if (payloadStr.length !== payloadLength(layout, sequenceLength)) {
    throw new Error(
      `Invalid key format: "${key}" (payload length does not match its sequence length of ${sequenceLength})`,
    );
  }
  const bits = BigInt(layout.headerBits + 2 * sequenceLength);
  if (payload >> bits !== 0n) {
    throw new Error(
      `Invalid key format: "${key}" (bits set beyond its rotation sequence)`,
    );
  }
  const orderIndex = Number((payload >> 8n) & ((1n << layout.orderBits) - 1n));
  if (orderIndex >= READING_ORDERS.length) {
    throw new Error(
      `Invalid key format: "${key}" (unpacks to an unknown reading order index ${orderIndex})`,
    );
  }

  const rotationSequence = Array.from({ length: sequenceLength }, (_, i) =>
    Number((payload >> BigInt(layout.headerBits + 2 * i)) & 0x3n),
  );
  return {
    pivotBlockSize: Number(payload & 0xffn),
    readingOrder: READING_ORDERS[orderIndex],
    rotationDirection: 'cw',
    rotationSequence,
    size: CASE_SIZES[Number((payload >> layout.sizeShift) & 0x3n)],
  };
}

/** Each key version, by its version character, and its payload length range. */
const KEY_VERSIONS = new Map<
  string,
  { version: KeyParams['version']; lengths: [number, number] }
>([
  [VERSION_V1, { version: 1, lengths: [V1_PAYLOAD_LENGTH, V1_PAYLOAD_LENGTH] }],
  [VERSION_V2, { version: 2, lengths: payloadLengthRange(V2_LAYOUT) }],
  [VERSION_V3, { version: 3, lengths: payloadLengthRange(V3_LAYOUT) }],
]);

// ─── Validation ───────────────────────────────────────────────────────────────

/**
 * Returns why a rotation sequence cannot go into a key, or null if it can:
 * length out of range, an entry that is not an angle index 0-3, or only 0°
 * rotations (the cryptogram would be the plain message).
 */
export function describeRotationSequenceError(
  sequence: RotationSequence,
): string | null {
  if (
    sequence.length < MIN_ROTATION_SEQUENCE_LENGTH ||
    sequence.length > MAX_ROTATION_SEQUENCE_LENGTH
  ) {
    return `rotation sequence length must be ${MIN_ROTATION_SEQUENCE_LENGTH}-${MAX_ROTATION_SEQUENCE_LENGTH}, got ${sequence.length}`;
  }
  if (
    sequence.some((angle) => !Number.isInteger(angle) || angle < 0 || angle > 3)
  ) {
    return `rotation sequence entries must be angle indices 0-3, got [${sequence.join(',')}]`;
  }
  if (sequence.every((angle) => angle === 0)) {
    return 'rotation sequence must not be only 0° rotations (it would leave the message in clear)';
  }
  return null;
}

/** Rewrites a ccw sequence as the equivalent cw one: A° ccw is (360 - A)° cw. */
function toClockwise(params: KeyParams): RotationSequence {
  return params.rotationDirection === 'ccw'
    ? params.rotationSequence.map((angle) => (4 - angle) % 4)
    : params.rotationSequence;
}

// ─── KeyCodec ─────────────────────────────────────────────────────────────────

/**
 * Encodes and decodes HexaRot key strings.
 *
 * Key format: `HR{V}·{PAYLOAD}`
 * - `HR`: literal prefix
 * - `{V}`: version, `3` for every key `encode` produces, `1` and `2` for
 *   older keys that `decode` still reads
 * - `·`: visual separator (middle dot U+00B7)
 * - `{PAYLOAD}`: base36 characters, 4 for V1, 6 to 16 for V2, 6 to 17 for V3 (depending on
 *   the rotation sequence length)
 *
 * @example
 * const key = KeyCodec.encode({ version: 3, pivotBlockSize: 5, ... });
 * // → 'HR3·1Z670L' (pivot 5, LR-TB, medium, [0, 1, 2, 3])
 * const params = KeyCodec.decode(key);
 */
export class KeyCodec {
  /**
   * Serialises key parameters to a V3 key string, whatever `params.version`
   * says. A `ccw` direction is folded into the angles, so the key decodes
   * as `cw` with an equivalent sequence.
   *
   * @throws {Error} If the rotation sequence has a length outside 4-32, an
   *   entry outside 0-3, or only 0° rotations.
   * @throws {Error} If the reading order is not a known reading order.
   * @throws {Error} If pivotBlockSize is not an integer 1-255 or size is unknown.
   */
  static encode(params: KeyParams): string {
    const sequenceError = describeRotationSequenceError(
      params.rotationSequence,
    );
    if (sequenceError) {
      throw new Error(`Invalid rotation sequence: ${sequenceError}`);
    }
    if (!READING_ORDERS.includes(params.readingOrder)) {
      throw new Error(`Invalid reading order: ${params.readingOrder}`);
    }
    if (
      !Number.isInteger(params.pivotBlockSize) ||
      params.pivotBlockSize < 1 ||
      params.pivotBlockSize > 255
    ) {
      throw new Error(
        `Invalid pivotBlockSize: ${params.pivotBlockSize} (must be an integer 1-255)`,
      );
    }
    if (!CASE_SIZES.includes(params.size)) {
      throw new Error(`Invalid size: ${params.size}`);
    }

    const payload = packV3(params, toClockwise(params));
    return `${KEY_PREFIX}${VERSION_V3}${KEY_SEPARATOR}${payload}`;
  }

  /**
   * Deserialises a V1, V2 or V3 key string to its parameters.
   *
   * @throws {Error} If the key string is malformed or has an unknown version.
   * @throws {Error} If a V2 or V3 payload length does not match its sequence length
   *   (e.g. a truncated key), or has bits set beyond its sequence.
   * @throws {Error} If the key unpacks to a semantically invalid
   *   pivotBlockSize, rotation sequence or size index.
   */
  static decode(key: string): KeyParams {
    if (!KeyCodec.validate(key)) {
      throw new Error(`Invalid key format: "${key}"`);
    }

    const { version } = KEY_VERSIONS.get(key[KEY_PREFIX.length])!;
    const payloadStr = key.slice(
      key.indexOf(KEY_SEPARATOR) + KEY_SEPARATOR.length,
    );
    const unpacked =
      version === 1
        ? unpackV1(parseInt(payloadStr, PAYLOAD_RADIX))
        : unpackSequenceKey(
            version === 2 ? V2_LAYOUT : V3_LAYOUT,
            key,
            payloadStr,
          );

    if (unpacked.pivotBlockSize < 1) {
      throw new Error(
        `Invalid key format: "${key}" (unpacks to pivotBlockSize=${unpacked.pivotBlockSize}, must be positive)`,
      );
    }
    if (!unpacked.rotationSequence) {
      throw new Error(
        `Invalid key format: "${key}" (unpacks to an out-of-range rotation sequence index)`,
      );
    }
    if (!unpacked.size) {
      throw new Error(
        `Invalid key format: "${key}" (unpacks to a reserved size index)`,
      );
    }
    const sequenceError = describeRotationSequenceError(
      unpacked.rotationSequence,
    );
    if (sequenceError) {
      throw new Error(`Invalid key format: "${key}" (${sequenceError})`);
    }

    return { version, ...unpacked };
  }

  /**
   * Returns true if the key string has a valid structure (prefix, known
   * version, separator, base36 payload of a length that version allows),
   * without fully decoding it. Does not verify that parameter values are
   * semantically valid, nor that a V2 or V3 payload length matches its sequence.
   */
  static validate(key: string): boolean {
    if (!key.startsWith(KEY_PREFIX)) return false;

    const afterPrefix = key.slice(KEY_PREFIX.length);
    const versionChar = afterPrefix[0];
    const lengths = KEY_VERSIONS.get(versionChar)?.lengths;
    if (!lengths) return false;
    if (afterPrefix.indexOf(KEY_SEPARATOR) !== 1) return false;

    const payload = afterPrefix.slice(1 + KEY_SEPARATOR.length);
    if (!BASE36_PAYLOAD.test(payload)) return false;

    return payload.length >= lengths[0] && payload.length <= lengths[1];
  }
}
