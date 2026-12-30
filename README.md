[🇫🇷 Version française](README.fr.md) | 🇬🇧 English version

---

# 🔐 HexaRot

> *Visual cipher combining colour-based symbol encoding (Hexahue alphabet) with geometric block rotations, packed into a compact, reusable key. Web application and REST API built with NestJS, Vue.js and TypeScript.*

![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![Vue.js](https://img.shields.io/badge/Vue.js-3-4FC08D?logo=vuedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
[![CI](https://github.com/MarvinLeRouge/HexaRot/actions/workflows/ci.yml/badge.svg)](https://github.com/MarvinLeRouge/HexaRot/actions/workflows/ci.yml)
[![Backend coverage](https://img.shields.io/codecov/c/github/MarvinLeRouge/HexaRot?flag=backend&label=backend&logo=codecov)](https://app.codecov.io/gh/MarvinLeRouge/HexaRot)
[![Frontend coverage](https://img.shields.io/codecov/c/github/MarvinLeRouge/HexaRot?flag=frontend&label=frontend&logo=codecov)](https://app.codecov.io/gh/MarvinLeRouge/HexaRot)
[![Quality](https://img.shields.io/endpoint?url=https%3A%2F%2Fradar.marvinlerouge.dev%2Fapi%2Fusers%2Fmarvinlerouge%2Frepositories%2Fhexarot%2Fbadge)](https://radar.marvinlerouge.dev/u/marvinlerouge/hexarot)
[![License](https://img.shields.io/github/license/MarvinLeRouge/HexaRot?cacheSeconds=3600)](LICENSE)

## 💡 Concept

HexaRot encodes any text message into a colour grid using the
[Hexahue](https://www.geocachingtoolbox.com/index.php?lang=en&page=hexahue) visual alphabet,
then scrambles that grid by applying geometric rotations to fixed-size pivot blocks,
deliberately dislocating symbols to produce visual noise.

All encryption parameters (block size, rotation sequence, reading order, cryptogram size) are
packed into a compact base36 key string prefixed with `HR` (for example `HR3·1Z670L`).
The same key decodes any message it was used to encode.

---

## 🎯 Features

- **Encode**: text → colour cryptogram (PNG + SVG output)
- **Decode**: cryptogram + key → plaintext
- **Key generation and parsing**: compact base36 format, human-copyable
- **Parameter validation**: GCD-based weakness detection with override
- **Transliteration**: accented characters handled automatically (é→E, à→A, ç→C…)
- **Configurable rendering**: small / medium / large output size
- **10 reading orders**: LR-TB, RL-TB, TB-LR, BT-LR, each with optional alternate mode, plus an inward and an outward spiral (SPIRAL-IN, SPIRAL-OUT)
- **REST API**: full encoding/decoding pipeline accessible programmatically

---

## 🧱 Tech stack

| Layer | Technology |
|---|---|
| Backend | NestJS 12 + TypeScript |
| Database | PostgreSQL + Prisma |
| Image rendering | Sharp (PNG) + native SVG |
| Frontend | Vue.js 3 + TypeScript + vue-i18n |
| DevOps | Docker Compose, Traefik (local and production), GitHub Actions (CI, then build to GHCR and deploy to a VPS) |
| Tests | Jest unit and Supertest e2e suites (backend), Vitest (frontend), Playwright (browser) |

---

## 🏗️ Architecture

See [docs/architecture.md](docs/architecture.md) for the overview, [docs/architecture/backend_architecture.md](docs/architecture/backend_architecture.md) and [docs/architecture/frontend_architecture.md](docs/architecture/frontend_architecture.md) for implementation details, and [docs/adr/](docs/adr/) for architecture decision records.

```
backend/
├── alphabet/        # VisualAlphabet interface + HexahueAlphabet implementation
├── cipher/          # Pre-processing, grid construction (no metadata header, by design)
├── rotation/        # Block rotation engine (encode + inverse)
├── key/             # KeyCodec: base36 encode/decode/validate
├── reading-order/   # ReadingOrderStrategy implementations
├── renderer/        # PngRenderer, SvgRenderer
├── validation/      # GCD-based parameter validator
├── correlation/     # Correlation score: how much grid structure survives the rotations
├── auth/            # Registration, email verification, JWT login and route guards
├── admin/           # User moderation endpoints (admin role only)
├── mailer/          # Verification emails (Nodemailer, no-op mailer in tests)
└── api/             # NestJS controllers + DTOs

frontend/
├── views/           # Encode, Decode, Key, Help, sign-in and admin views
├── stores/          # Pinia stores
└── i18n/            # English (V1), French (V2)
```

---

## 🔑 The key format

A HexaRot key encodes all encryption parameters into a short base36 string:

```
HR3·1Z670L
│  │ └─── encoded parameters (base36)
│  └───── separator
└──────── version prefix
```

The parameters packed into the key, with example values:

| Parameter | Example value | Meaning |
|---|---|---|
| Version | `3` | Key format version (`1` and `2` keys still decode) |
| Pivot block size | `5` | 5×5 cases per rotation block |
| Rotation sequence | `[0°, 90°, 180°, 270°]` | 4 to 32 angles, repetitions allowed, never only 0° |
| Reading order | `LR-TB` | Left-right, top-bottom |
| Cryptogram size | `medium` | 16-pixel squares |

The key is **message-independent**: the same key encrypts and decrypts any number of
messages. The cryptogram carries no message-length metadata by design (a deliberate
anti-leakage choice): decoding always processes the full grid, filling any padding
with a `?` placeholder rather than storing or leaking the original length anywhere.

---

## 🚀 Getting started

**Prerequisites:** Docker, Docker Compose, and a local Traefik reverse proxy (local
dev is routed through Traefik to mirror production; see
[CONTRIBUTING.md](CONTRIBUTING.md#local-development-environment) for the one-time
setup, including the required `/etc/hosts` entry).

```bash
git clone https://github.com/MarvinLeRouge/HexaRot.git && cd HexaRot
cp .env.example .env
docker compose up
```

The web interface is available at `http://hexarot.marvinlerouge.local`.
The API is available at `http://hexarot.marvinlerouge.local/api`.

---

## 📡 API

All endpoints are prefixed with `/api`: `POST /encode`, `POST /decode`,
`POST /key/generate`, `POST /key/parse`. See
[docs/api/api_endpoints.md](docs/api/api_endpoints.md) for the full reference,
including request/response examples.

---

## 🗺️ Roadmap

V1 is complete: infra, cipher pipeline, key codec, API, frontend, and test
coverage are all done. V2 has already shipped the French interface, the
correlation score (API endpoint), user authentication, the help page, a random, variable-length rotation sequence (4 to 32 angles) and a spiral reading order. Still
to come: an animated decoding mode. See
[docs/roadmap.md](docs/roadmap.md) for the full breakdown.

---

## 📝 About

Personal project with a dual purpose:

- **Learning**: TypeScript strict mode, NestJS architecture (modules, dependency injection,
  pipes), Prisma + PostgreSQL, Vue.js 3 Composition API, image rendering with Sharp,
  base36 encoding, 2D matrix rotation algorithms, GitHub Actions CI/CD
- **Portfolio**: demonstrates a structured approach across a non-trivial algorithmic domain,
  from cipher design to tested, documented full-stack delivery

---

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, including the GitHub Actions
token configuration required to run the full CI/CD pipeline.

---

## 📋 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
