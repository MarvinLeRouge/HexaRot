# HexaRot Test Strategy Index

## 1. Philosophy

Tests are written **before implementation** (spec-first). Each spec document in this
folder defines the expected behaviour of a module from the outside: inputs, outputs,
edge cases, and error conditions. The Implementation thread must honour these specs.
Tests are the contract; implementation is the fulfilment.

Unit tests must be **pure and isolated**: no database access, no filesystem, no network.
Dependencies are mocked at the module boundary.

Integration tests (API layer) are the only layer allowed to hit a real database, and
only in a dedicated test environment.

---

## 2. Coverage Thresholds

| Scope | Threshold | Metric |
|---|---|---|
| Algorithmic core (cipher, rotation, key, reading-order) | **90%** | branch coverage |
| Peripheral modules (renderer, validation, API controllers) | **75%** | branch coverage |
| Global (backend + frontend combined) | **≥ 85%** | branch coverage |

The algorithmic core row is enforced locally per test run (Jest `--coverage` with
`coverageThreshold` in `package.json`'s `jest` block, scoped to
cipher/key/rotation/reading-order). The peripheral modules row (renderer, validation,
API controllers) is now real and measured - `backend/test/jest-e2e.json` collects
coverage from the e2e suite that actually exercises this layer - but has no local
`coverageThreshold` gate of its own; it is visible in Codecov's per-file view and rolls
into the global combined check below. The global combined row - the only one that spans
both languages and both backend test layers (unit + e2e) - is enforced by Codecov
(`codecov.yml`, `project` coverage status), which merges the backend's unit and e2e
reports under a single `backend` flag and the frontend's under `frontend`, then checks
the combined project total against the target on every pull request.

---

## 3. Test Layers

### Unit tests (Jest, backend)
- Scope: pure functions and classes, no I/O
- Location: co-located with source files (`*.spec.ts`)
- Mocking: Jest mocks for any injected dependency (PrismaClient, etc.)
- Must run in under 30 seconds total

### Integration tests (Jest, backend)
- Scope: HTTP endpoints via NestJS testing module + supertest
- Location: `test/` directory at backend root
- Requires: seeded PostgreSQL test database
- Must clean up state between runs (transactions or truncation)

### Unit tests (Vitest, frontend)
- Scope: Vue components and Pinia stores
- Location: co-located with source files (`*.spec.ts`)
- Mocking: `vi.mock` for API calls (fetch/axios)

### Browser tests (Playwright)
- Scope: main user flows (login, encode then decode, key), on the real frontend, API and database
- Location: `e2e/` directory at the repository root
- Requires: the seeded admin account; nothing is mocked and no account is created

---

## 4. Conventions

- Test file naming: `<module>.spec.ts`
- Each `describe` block maps to one class or function
- Each `it` block describes one behaviour, written as a sentence:
  `it('returns an empty array when input is an empty string')`
- No logic in tests: no loops, no conditionals, one assertion path per `it`
- Shared fixtures go in a `__fixtures__` directory adjacent to the spec file

---

## 5. Backlog Correspondence

| Backlog item | Spec document | Layer |
|---|---|---|
| FEAT-001 (VisualAlphabet / Hexahue) | [cipher.md](./cipher.md) | Unit |
| FEAT-002 (Pre-processing) | [cipher.md](./cipher.md) | Unit |
| FEAT-003 (Parameter validation) | [cipher.md](./cipher.md) | Unit |
| FEAT-004 (Key codec) | [key.md](./key.md) | Unit |
| FEAT-005 (Reading order strategies) | [reading-order.md](./reading-order.md) | Unit |
| FEAT-006 (Grid construction) | [cipher.md](./cipher.md) | Unit |
| FEAT-007 (Block rotation engine) | [rotation.md](./rotation.md) | Unit |
| FEAT-008 (Metadata header) | [cipher.md](./cipher.md) | Unit |
| FEAT-009 (PNG renderer) | [renderer.md](./renderer.md) | Unit + Integration |
| FEAT-010 (SVG renderer) | [renderer.md](./renderer.md) | Unit + Integration |
| FEAT-011 (Encode endpoint) | [api.md](./api.md) | Integration |
| FEAT-012 (Decode endpoint) | [api.md](./api.md) | Integration |
| FEAT-013 (Key endpoints) | [api.md](./api.md) | Integration |
| FEAT-014/015/016 (Frontend views) | [frontend.md](./frontend.md) | Unit (Vitest) |
| TEST-001 | cipher.md, key.md, rotation.md, reading-order.md | Consolidation |
| TEST-002 | api.md | Consolidation |
| TEST-003 | frontend.md | Consolidation |
| TEST-005 | this document (§2) | Coverage reconciliation |
| CI-005 | this document (§2) | Codecov reporting |

---

## 6. Open Points

- **PostgreSQL in CI**: TEST-002 requires a live database in the CI environment.
  CI-001 is `done`, and CI-003 (`status: done`) confirms a real `postgres:16` service is
  provisioned in `.github/workflows/ci.yml`, with migrations and seeding run before the
  test step. This open point is resolved.
