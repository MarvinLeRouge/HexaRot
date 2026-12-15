# HexaRot Test Spec: API Domain

Covers: FEAT-011 (POST /encode), FEAT-012 (POST /decode), FEAT-013 (POST /key/generate,
POST /key/parse) and FEAT-017 (decode animation steps).

All tests in this document are **integration tests**. They use the NestJS testing module
and supertest. They run against a real, seeded PostgreSQL test database (full Hexahue
alphabet) - `backend/test/{app,encode,decode,key}.e2e-spec.ts`, run via `npm run test:e2e`.

No per-test isolation logic (transactions, truncation) is needed: the schema
(`Alphabet`, `Symbol`, `ColorCase`) is entirely seed data, never written to by any
encode/decode/key endpoint at runtime, so there is no mutable state for tests to leak
into each other. Locally, point `DATABASE_URL` at the `docker-compose.yml` postgres
service (already migrated and seeded for normal development). In CI, the backend job's
`postgres:16` service (provisioned by CI-003) is migrated and seeded before the E2E
test step runs.

---

## 1. POST /encode (FEAT-011)

```
describe('POST /encode')
```

**Happy path**
- it returns 200 with a valid base64 PNG string in `png`
- it returns 200 with a valid SVG string in `svg` (starts with '\<svg')
- it returns 200 with a valid HR key string in `key`
- it returns 200 with an empty `warnings` array when params are strong
- it returns 200 with an empty `unknownChars` array for a clean ASCII message
- it generates a key from individual params when no `key` field is provided
- it uses the provided `key` and ignores individual params when `key` is present
- it returns the size it rendered at in `size`: the key's own size in key mode,
  even when the request sends a different `size`
- it encodes the same message with all three size options without error

**Weakness warning**
- it returns 200 with a non-empty `warnings` array when pivotBlockSize=2
- it returns 200 and does not block encoding when a weakness warning is present
- it returns 200 with an empty `warnings` array when `overrideWeaknessWarning=true`
  and pivotBlockSize=2 (warning suppressed)

**Unknown characters**
- it returns 200 with the unknown character listed in `unknownChars` for a message
  containing an unsupported symbol
- it encodes the remaining supported characters when unknown chars are present

**Validation errors**
- it returns 400 when `message` is missing
- it returns 400 when `message` is an empty string
- it returns 400 when `message` is longer than 29,000 characters
- it returns 400 when uppercasing makes `message` longer than 29,000 characters
  (e.g. 'ß' becomes 'SS')
- it returns 400, with a message giving the image size, when the message
  length, pivot block size and size make an image over the pixel budget
- it returns 400 saying the size cannot be used with that pivot block size when
  even an empty message is over the pixel budget
- it returns 400 when `key` is provided but malformed
- it returns 400 when the sequence leaves every block of a short message unrotated (FEAT-034)
- it returns 400 when `rotationDirection` is not 'cw' or 'ccw'
- it returns 400 when `size` is not 'small', 'medium', or 'large'
- it returns 400 when extra fields are present in the body (strict DTO)

---

## 2. POST /decode (FEAT-012)

```
describe('POST /decode')
```

**Round-trip**
- it decodes a PNG cryptogram produced by POST /encode and recovers the original message
- it decodes an SVG cryptogram produced by POST /encode and recovers the original message
- it recovers the message for all four reading orders
- it recovers the message for both rotation directions
- it recovers the message for a multi-word message with spaces (the real Hexahue
  alphabet supports a space character, unlike the unit-test-only MockAlphabet)

**Validation errors**
- it returns 400 when `cryptogram` is missing
- it returns 400 when `key` is missing
- it returns 400 when `key` is malformed
- it returns 400 when `format` is not 'png' or 'svg'
- it returns 400 when `cryptogram` is not valid base64 (for PNG format)
- it returns 400 when `cryptogram` is not valid SVG (for SVG format)

**Size**
- it decodes without a `size`, parsing the image at the key's own size
- it ignores a `size` that differs from the key's own size
- it ignores any `size` value, even one that is not 'small', 'medium' or 'large'

**Request body size**
- it decodes the largest SVG and PNG cryptograms POST /encode can produce
  (29,000 characters at pivot 255, size medium)
- it returns 413 when the body is over the 24 MB decode limit
- it keeps a small limit on other routes
- it accepts any maximum-length message on encode, even one JSON escapes to
  6 bytes per character

**Animation steps (FEAT-017)**
- it returns only `message` when `steps` is absent or false
- it returns the palette, the scrambled and unrotated grids as palette index
  rows, the pivot block size, the shared direction and one `[x, y, angleIndex]`
  step per block when `steps` is true
- the unrotated grid equals the scrambled grid with every step applied
- it returns 400 when `steps` is not a boolean
- the palette holds at most 10 colours, since each case is one digit (unit test)

---

## 3. POST /key/generate (FEAT-013)

```
describe('POST /key/generate')
```

- it returns 200 with a valid HR key string for a fully specified parameter set
- it returns 200 with a valid HR key string when no body is provided (default params)
- it returns 200 with a valid HR key string for each of the four reading orders
- it returns 200 with a valid HR key string for both rotation directions
- it returns 400 when `rotationDirection` is an invalid value
- it returns 400 when `readingOrder` is an unknown value
- it returns 400 when `pivotBlockSize` is not a positive integer
- it returns 400 when the pivot block size can never fit the size (e.g. pivot
  181 at size large)

**Round-trip with POST /key/parse**
- it generates a key and parses it back to recover the original params without data loss


---

## 4. POST /key/parse (FEAT-013, REFACTOR-004)

```
describe('POST /key/parse')
```

POST rather than GET: the key is a decryption secret, and a GET query string is
written by default into server access logs, reverse-proxy logs, and browser
history/cache - a secret must not travel through that channel (REFACTOR-004).

- it returns 200 with all decoded params for a valid HR key
- it returns the correct pivotBlockSize
- it returns the correct rotationSequence as an array of angles
- it returns the correct rotationDirection ('cw' or 'ccw')
- it returns the correct readingOrder string
- it returns 400 for a malformed key string
- it returns 400 for an empty `key` field
- it returns 400 when the `key` field is missing from the body

---

## 5. Key format V2 (FEAT-032)

- POST /encode, /key/generate and /key/parse return `HR3·` keys (6 payload characters for a 4-angle sequence)
- the DTOs accept a `rotationSequence` of 4 to 32 entries, repetitions allowed, and reject fewer or more
- a `rotationSequence` made only of 0° rotations returns 400 (key generation, encode, correlation score)
- a key generated with `ccw` parses back as `cw` with the angles rewritten as (4 - a) % 4
- POST /decode recovers the message with a 12-angle V2 sequence with repeated angles
- POST /decode still decodes with a V1 key describing the same parameters
- POST /decode returns 400 without echoing back a key longer than any real key (`key` capped at 32 characters on every endpoint)

---

## Fixtures

The following shared fixtures must be defined in `test/fixtures/api.fixtures.ts`:

- `VALID_ENCODE_BODY`: a minimal valid POST /encode request body
- `VALID_ENCODE_BODY_WITH_KEY`: same, with a pre-built HR key instead of individual params
- `WEAK_ENCODE_BODY`: a valid body with pivotBlockSize=2 (triggers weakness warning)
- `ENCODE_BODY_WITH_UNKNOWN_CHARS`: a valid body whose message contains unsupported characters
- `VALID_KEY_STRING`: a pre-computed valid HR key string (matches DEFAULT_KEY_PARAMS
  from key.fixtures.ts)
- `MALFORMED_KEY_STRINGS`: array of strings that are structurally invalid HR keys
