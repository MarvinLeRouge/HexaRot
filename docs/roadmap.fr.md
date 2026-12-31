🇫🇷 Version française | [🇬🇧 English version](roadmap.md)

---

# Roadmap

## V1

- ✅ Infra (NestJS, Vue.js, Docker Compose, Prisma)
- ✅ CI (GitHub Actions, pipeline de tests, synchronisation du backlog)
- ✅ Alphabet (interface VisualAlphabet + implémentation Hexahue)
- ✅ Cipher (pré-traitement, construction de grille, pas d'en-tête de métadonnées, choix délibéré anti-fuite)
- ✅ Moteur de rotation
- ✅ Codec de clé (encodage / décodage / validation base36)
- ✅ Stratégies d'ordre de lecture (4 directions + mode alterné)
- ✅ Renderers (PNG + SVG)
- ✅ Endpoints API (encode, decode, key)
- ✅ Frontend (vues encodage, décodage, clé toutes terminées, passe UI/UX terminée)
- ✅ Tests & couverture (suites unitaires/e2e backend + frontend, reporting Codecov, seuil global ≥85% confirmé)

## V2

- ✅ Interface française (i18n)
- ✅ Mode de décodage animé
- ✅ Ordre de lecture en spirale (vers le centre et vers l'extérieur, clés V3)
- ✅ Score de corrélation (endpoint API)
- ✅ Authentification utilisateur
- ✅ Page d'aide (principe et réglages, en anglais et en français)
- ✅ Suivi des erreurs (Sentry, backend et frontend)
- ✅ Relais du suivi des erreurs, pour que les bloqueurs ne perdent pas les erreurs du frontend
- ✅ Endpoint de contrôle de santé, branché sur le healthcheck du conteneur de production
- ✅ Logs JSON structurés, sans donnée privée
- ✅ Séquence de rotation aléatoire par défaut
- ✅ Séquence de rotation de longueur variable (format de clé v2), avec son éditeur

## Idées pour plus tard (pas encore cadrées)

- Montrer l'encodage avant rotation à certains endroits (par exemple à
  côté du score de corrélation) : pourrait rendre l'efficacité du
  cryptogramme plus tangible, mais aucun item de backlog pour l'instant

## Section 4 - Maintenance

- [x] CI-006 - Lancer la CI sur la PR du bot changelog pour que son auto-merge aboutisse
- [x] FIX-007 - Installer dotenv dans l'image de production pour que `prisma migrate deploy` charge sa config
- [x] CHORE-014 - Bloquer TypeScript 7 et les majeures des types Node dans Dependabot
- [x] DOCS-002 - Corriger le README et la roadmap avant la fiche projet du portfolio
- [x] TEST-006 - Combler les trous de couverture par fichier
- [x] CHORE-015 - Charger la config prod uniquement depuis shared/env, supprimer l'interpolation via compose/.env et le secret DOMAIN
- [x] FIX-008 - Déployer les images taguées avec le SHA du commit plutôt que `latest` (`IMAGE_TAG` n'était jamais fixé)
- [x] CHORE-016 - Aligner le runtime Node sur la 26 LTS (CI, images Docker, engines, @types/node du frontend, docs)
- [x] FIX-009 - Corriger l'alerte ReDoS de effect (haute, figée par @prisma/config de Prisma 7)
- [x] FIX-010 - Corriger l'avis critique cross-spawn (GHSA-ghv9-86vm-4v8m, injection de commande sous Windows) dans les lockfiles backend et frontend : cross-spawn 7.0.6 -> 7.1.2, lockfile seulement, la porte d'audit de la CI allait faire échouer chaque PR
- [x] CI-007 - Épingler chaque GitHub Action sur sa majeure actuelle par SHA de commit, workflow changelog sur Node 26, aligner la config Dependabot (groupe actions unique)
- [x] CI-008 - Renommer le workflow de déploiement en build-push-deploy.yml, deux jobs explicites (Build & push, Deploy), sans changement fonctionnel
- [x] CI-009 - Analyser les modifications indexées avec gitleaks dans le hook pre-commit
- [x] CI-010 - Exécuter les synchronisations du backlog une par une (plus d'issues en double), et garder l'issue la plus ancienne quand les workflows Track en trouvent plusieurs
- [x] DOCS-003 - Ajouter au CONTRIBUTING français la section manquante sur les secrets du pipeline Build, Push & Deploy
- [x] CI-011 - Un seul déploiement à la fois (groupe concurrency), pour que deux merges rapprochés ne suppriment plus les conteneurs l'un de l'autre
- [x] CHORE-017 - Modèle de pull request standard et règle de titre de PR dans CONTRIBUTING
- [x] CHORE-018 - Ignorer un faux positif gitleaks dans l'historique Git (jeton factice du README NestJS par défaut, pas une vraie fuite)
- [x] CHORE-019 - Corriger les CVE des images de conteneurs : fichiers `.dockerignore`, mises à jour de sécurité Alpine, npm retiré de l'image backend de production, override `mysql2`
- [x] CHORE-020 - Retirer npm des images de dev pour éliminer leurs dernières CVE
- [x] TEST-007 - Ajouter des tests navigateur Playwright sur les parcours principaux, lancés en CI
- [x] CI-012 - Corriger les injections shell des workflows Track, et leurs alertes actionlint
- [x] CHORE-021 - Exécuter les quatre images de conteneurs avec un utilisateur non root
- [x] CHORE-022 - Traiter les dernières alertes Semgrep : délai Dependabot de 7 jours, annotations justifiées sur les faux positifs
- [x] DOCS-004 - Planifier les prochaines tâches de maintenance trouvées pendant les corrections de l'audit de sécurité
- [ ] CI-013 - Figer les paquets Octokit de la synchronisation du backlog, qui a accès à un jeton GitHub
- [x] CHORE-023 - Traiter les dernières dépendances vulnérables (`glob`, `minimatch`, `semver`, `js-yaml`) : mises à jour des lockfiles, et overrides backend à retirer quand jest, `test-exclude`, `@sentry/bundler-plugins` (`glob` 15) et `@nestjs/cli` (`minimatch` 11.0.25 ou plus) accepteront les versions corrigées
- [ ] FIX-011 - Faire reconnaître les noms de branches actuels (`type/NNN-description`) par les workflows Track
- [x] DOCS-005 - Aligner l'introduction du README sur les autres projets du portfolio (menu de langue, titre, accroche, badges de stack et de qualité, Concept)
- [x] DOCS-006 - Aligner les sections du README sur les autres projets du portfolio (noms, ordre, un pictogramme par section)

---

`BACKLOG.md` (gitignored, local au mainteneur) est la source de vérité unique pour
le travail planifié au niveau de chaque item ; cette roadmap suit les phases de
plus haut niveau.
