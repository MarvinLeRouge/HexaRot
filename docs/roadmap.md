[🇫🇷 Version française](roadmap.fr.md) | 🇬🇧 English version

---

# Roadmap

## V1

- ✅ Infra (NestJS, Vue.js, Docker Compose, Prisma)
- ✅ CI (GitHub Actions, tests pipeline, backlog sync)
- ✅ Alphabet (VisualAlphabet interface + Hexahue implementation)
- ✅ Cipher (pre-processing, grid construction, no metadata header by design, a deliberate anti-leakage choice)
- ✅ Rotation engine
- ✅ Key codec (base36 encode / decode / validate)
- ✅ Reading order strategies (4 directions + alternate)
- ✅ Renderers (PNG + SVG)
- ✅ API endpoints (encode, decode, key)
- ✅ Frontend (encode, decode, key views all done, UI/UX polish pass done)
- ✅ Tests & coverage (backend + frontend unit/e2e suites, Codecov reporting, ≥85% global bar confirmed)

## V2

- ✅ French interface (i18n)
- ✅ Animated decoding mode
- ✅ Spiral reading order (inward and outward, V3 keys)
- ✅ Correlation score (API endpoint)
- ✅ User authentication
- ✅ Help page (concept and settings, English and French)
- ✅ Error tracking (Sentry, backend and frontend)
- ✅ Error tracking relay, so ad-blockers cannot drop frontend errors
- ✅ Health check endpoint, wired to the production container healthcheck
- ✅ Structured JSON logging, with no private data
- ✅ Random rotation sequence by default
- ✅ Variable-length rotation sequence (key format v2), with its editor

## Ideas for later (not yet scoped)

- Show the pre-rotation encoding at relevant points (e.g. alongside the
  correlation score) - could make cryptogram effectiveness more tangible,
  but no backlog item yet

## Section 4 - Maintenance

- [x] CI-006 - Run CI on the changelog bot PR so its auto-merge can complete
- [x] FIX-007 - Install dotenv in the production image so `prisma migrate deploy` can load its config
- [x] CHORE-014 - Hold TypeScript 7 and Node types majors in Dependabot
- [x] DOCS-002 - Correct the README and roadmap before the portfolio project sheet
- [x] TEST-006 - Close per-file coverage gaps
- [x] CHORE-015 - Load prod config only from shared/env, drop compose/.env interpolation and the DOMAIN secret
- [x] FIX-008 - Deploy the images tagged with the commit SHA instead of `latest` (`IMAGE_TAG` was never set)
- [x] CHORE-016 - Align the Node runtime on 26 LTS (CI, Docker images, engines, frontend @types/node, docs)
- [x] FIX-009 - Patch the effect ReDoS advisory (high, pinned by Prisma 7 @prisma/config)
- [x] FIX-010 - Patch the critical cross-spawn advisory (GHSA-ghv9-86vm-4v8m, command injection on Windows) in the backend and frontend lockfiles: cross-spawn 7.0.6 -> 7.1.2, lockfile only, CI audit gate was set to fail every PR
- [x] CI-007 - Pin every GitHub Action to its current major by commit SHA, changelog workflow on Node 26, align the Dependabot config (single actions group)
- [x] CI-008 - Rename the deploy workflow to build-push-deploy.yml, two explicit jobs (Build & push, Deploy), no functional change
- [x] CI-009 - Scan staged changes for secrets with gitleaks in the pre-commit hook
- [x] CI-010 - Run backlog syncs one at a time (no duplicate issues), and keep the oldest issue when the Track workflows find several
- [x] DOCS-003 - Add the missing Build, Push & Deploy secrets section to the French CONTRIBUTING
- [x] CI-011 - Run one deploy at a time (concurrency group), so two close merges no longer remove each other's containers
- [x] CHORE-017 - Standard pull request template and PR title rule in CONTRIBUTING
- [x] CHORE-018 - Ignore a gitleaks false positive in the Git history (placeholder token from the default NestJS README, not a real leak)
- [x] CHORE-019 - Fix the container image CVEs: `.dockerignore` files, Alpine security upgrades, no npm in the backend production image, `mysql2` override
- [x] CHORE-020 - Remove npm from the dev images to clear their remaining CVEs
- [x] TEST-007 - Add Playwright browser tests for the main user flows, run in CI
- [x] CI-012 - Fix the shell injections in the Track workflows, and their actionlint findings
- [x] CHORE-021 - Run the four container images as a non-root user
- [x] CHORE-022 - Clear the remaining Semgrep findings: 7-day Dependabot cooldown, justified annotations on false positives
- [x] DOCS-004 - Plan the next maintenance tasks found during the security audit fixes
- [ ] CI-013 - Pin the Octokit packages of the backlog sync, which has access to a GitHub token
- [x] CHORE-023 - Clear the remaining vulnerable dependencies (`glob`, `minimatch`, `semver`, `js-yaml`): lockfile updates, and backend overrides to drop when jest, `test-exclude`, `@sentry/bundler-plugins` (`glob` 15) and `@nestjs/cli` (`minimatch` 11.0.25 or later) accept the fixed versions
- [ ] FIX-011 - Make the Track workflows recognise the current branch names (`type/NNN-description`)
- [x] DOCS-005 - Align the README introduction with the other portfolio projects (language menu, title, tagline, stack and quality badges, Concept)
- [x] DOCS-006 - Align the README sections with the other portfolio projects (names, order, one pictogram per section)

---

`BACKLOG.md` (gitignored, local to the maintainer) is the single source of truth
for planned work at the item level; this roadmap tracks the higher-level phases.
