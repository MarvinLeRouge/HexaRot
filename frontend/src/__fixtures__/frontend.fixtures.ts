import type { EncodeResult } from '../stores/encode'
import type { PublicUser } from '../stores/auth'
import type { AdminUserSummary } from '../stores/admin'

// A minimal valid 1x1 transparent PNG, base64-encoded — realistic enough to
// exercise data-URL rendering and blob-download code paths without needing
// a real render.
export const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

export const MOCK_ENCODE_RESPONSE: EncodeResult = {
  png: TINY_PNG_BASE64,
  svg: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#000"/></svg>',
  key: 'HR1·A1B2',
  warnings: [],
  unknownChars: [],
  size: 'medium',
}

export const MOCK_ENCODE_RESPONSE_WITH_WARNINGS: EncodeResult = {
  ...MOCK_ENCODE_RESPONSE,
  warnings: ['pivotBlockSize is below the recommended minimum for this alphabet'],
  unknownChars: ['@', '#'],
}

export const MALFORMED_KEY = 'not-a-valid-key'

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)) as Uint8Array<ArrayBuffer>
}

export const MOCK_PNG_FILE = new File([base64ToBytes(TINY_PNG_BASE64)], 'cryptogram.png', {
  type: 'image/png',
})

export const SVG_CRYPTOGRAM_CONTENT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#000"/></svg>'

export const MOCK_SVG_FILE = new File([SVG_CRYPTOGRAM_CONTENT], 'cryptogram.svg', {
  type: 'image/svg+xml',
})

export const MOCK_DECODE_RESPONSE = {
  message: 'HELLO WORLD',
}

// 4 x 2 cases, pivot 2: two blocks, undone right block first.
export const MOCK_DECODE_ANIMATION_RESPONSE = {
  message: 'HELLO WORLD',
  palette: ['#ff00ff', '#ff0000', '#66ff00', '#ffff00', '#0000ff', '#00ffff', '#ffffff', '#000000', '#888888'],
  scrambled: ['0123', '4567'],
  unrotated: ['5437', '1026'],
  pivotBlockSize: 2,
  steps: [
    { x: 1, y: 0, angle: 90 as const, direction: 'ccw' as const },
    { x: 0, y: 0, angle: 180 as const, direction: 'ccw' as const },
  ],
}

export const MOCK_KEY_GENERATE_RESPONSE = {
  key: 'HR1·035X',
}

export const MOCK_KEY_PARSE_RESPONSE = {
  pivotBlockSize: 5,
  rotationSequence: [0, 90, 180, 270],
  rotationDirection: 'cw' as const,
  readingOrder: 'LR-TB',
}

export const MOCK_PUBLIC_USER: PublicUser = {
  id: 'user-1',
  email: 'user@example.com',
  role: 'USER',
  emailVerified: true,
  active: true,
  createdAt: '2026-09-01T00:00:00.000Z',
}

export const MOCK_ADMIN_USER: PublicUser = {
  ...MOCK_PUBLIC_USER,
  id: 'admin-1',
  email: 'admin@example.com',
  role: 'ADMIN',
}

export const MOCK_ADMIN_USERS_LIST: AdminUserSummary[] = [
  { id: 'user-1', email: 'user1@example.com', role: 'USER', active: true, emailVerified: true, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'user-2', email: 'user2@example.com', role: 'USER', active: false, emailVerified: false, createdAt: '2026-09-02T00:00:00.000Z' },
]
