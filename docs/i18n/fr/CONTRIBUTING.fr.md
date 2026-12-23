🇫🇷 Version française | [🇬🇧 English version](../../../CONTRIBUTING.md)

---

# Contribuer à HexaRot

Il s'agit avant tout d'un projet personnel. Les contributions externes (rapports de bugs, correctifs, petites améliorations) sont bienvenues mais dans une portée limitée.

## Prérequis

- **Docker & Docker Compose** : pour lancer la stack complète (backend, frontend, PostgreSQL)
- **Node.js 26 LTS** : pour développer le backend ou le frontend sans Docker
- **Une instance Traefik locale** : nécessaire pour accéder à l'application via son domaine local, voir [Reverse proxy local](#reverse-proxy-local) ci-dessous
- **Git**
- [gitleaks](https://github.com/gitleaks/gitleaks) : le hook pre-commit analyse les modifications indexées à la recherche de secrets et refuse de committer s'il est absent

## Installation locale

```bash
git clone https://github.com/MarvinLeRouge/HexaRot.git
cd HexaRot
docker compose up
```

- Frontend : `http://hexarot.marvinlerouge.local`
- API backend : `http://hexarot.marvinlerouge.local/api/...`
- PostgreSQL reste accessible directement sur `127.0.0.1:5433` pour l'outillage local (Prisma Studio, `psql`) - non routé via Traefik.

Les conteneurs de dev tournent avec l'uid 1000, celui du premier utilisateur sous Linux, et celui du backend écrit ses fichiers compilés dans `backend/` :

- **Stack créée quand les conteneurs tournaient encore en root** : lancez `sudo chown -R "$(id -u):$(id -g)" backend/dist`, puis une fois `docker compose up --build -V` (`-V` renouvelle les volumes `node_modules`, la base de données est conservée).
- **Votre uid n'est pas 1000** (à vérifier avec `id -u`) : lancez une fois `setfacl -R -m u:1000:rwX,d:u:1000:rwX,d:u:$(id -u):rwX backend`, pour que vous et le conteneur puissiez y écrire.

### Backend seul

```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev
```

### Frontend seul

```bash
cd frontend
npm install
npm run dev
```

## Lancer les tests

```bash
cd backend && npm run test       # tests unitaires (Jest)
cd backend && npm run test:e2e   # tests de l'API (Supertest, PostgreSQL requis)
cd frontend && npm run test      # tests unitaires (Vitest)
```

Les tests navigateur (Playwright) sont dans `e2e/` et se lancent depuis la racine du dépôt, sur la stack Docker Compose démarrée :

```bash
npm install && npx playwright install chromium   # la première fois seulement
E2E_BASE_URL=http://hexarot.marvinlerouge.local npm run test:e2e
```

Ils se connectent avec le compte admin du seed, via les valeurs `SEED_ADMIN_*` de `.env`. Chaque lancement utilise 3 des 5 connexions autorisées par minute : attendre une minute avant de les relancer.

Seuils de couverture (`codecov.yml`, bloquants) : projet 85% (±2%), patch 90% (±5%).

## Workflow

1. Forker le dépôt et créer une branche à partir de `main`.
2. Faire la modification, avec des tests qui la couvrent.
3. Commiter en suivant la convention ci-dessous.
4. Pousser et ouvrir une pull request vers `main`.
5. La CI doit passer avant la revue.

## Nommage des branches

| Type | Préfixe |
|---|---|
| Fonctionnalité | `feat/description-courte` |
| Correction | `fix/description-courte` |
| Maintenance | `chore/description-courte` |
| Documentation | `docs/description-courte` |
| Refactoring | `refactor/description-courte` |
| Tests | `test/description-courte` |

Minuscules, kebab-case, sans caractères spéciaux.

## Convention de commit

Suivre [Conventional Commits](https://www.conventionalcommits.org/), impératif, minuscules, sans point final, avec une section `Modified files:` obligatoire :

```
<type>(<scope optionnel>): <résumé court>

Modified files:
- chemin/vers/fichier-a.ext - ce qui a été modifié
- chemin/vers/fichier-b.ext - ce qui a été modifié
```

Types : `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `ci`.

## Pull requests

- Titre : `type(scope): summary (TYPE-NNN)`, le résumé Conventional Commits suivi de l'ID de tâche de la roadmap, 72 caractères maximum.
- Description : les sections de `.github/pull_request_template.md`, dans l'ordre : `Summary`, `After merge` (seulement s'il y a des étapes manuelles), `Test plan`.
- Une tâche par pull request.

## Style de code

- **Backend :** vérifié par ESLint et Prettier. Lancer `npm run lint && npm run format` dans `backend/` avant de pousser
- **Frontend :** vérifié par ESLint et TypeScript. Lancer `npm run lint` dans `frontend/` avant de pousser

La CI rejettera toute pull request qui ne passe pas ces vérifications.

## Code de conduite

Ce projet suit un [Code de conduite](CODE_OF_CONDUCT.fr.md). En participant, vous vous engagez à le respecter.

## Licence

En contribuant, vous acceptez que vos contributions soient distribuées sous la [licence MIT](../../../LICENSE) du projet.

---

## Reverse proxy local

Le développement local passe par un reverse proxy Traefik local, sur le même principe qu'en production, plutôt que de publier les ports des conteneurs directement.

### Mise en place

- Une instance Traefik déjà lancée localement, rattachée à un réseau Docker externe nommé `traefik-public`, avec un entrypoint `web` sur le port 80.
- Une entrée dans `/etc/hosts` faisant pointer `hexarot.marvinlerouge.local` vers `127.0.0.1` :
  ```
  127.0.0.1 hexarot.marvinlerouge.local
  ```

## Configuration de GitHub Actions

Le pipeline CI/CD nécessite un Personal Access Token (classic) stocké comme secret de repository.

**Pourquoi un classic token ?** L'API GraphQL GitHub Projects v2 ne supporte pas les fine-grained tokens à ce jour. Un classic token est donc requis pour les opérations sur le Kanban.

### 1. Créer le token

Aller dans **GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)** et générer un nouveau token avec les scopes suivants :

- `repo` (scope entier)
- `project`

Nommer le token `HEXAROT_PROJECT_TOKEN`.

### 2. Stocker le token

Aller dans **repo GitHub → Settings → Secrets and variables → Actions → Repository secrets** et créer un secret nommé `HEXAROT_PROJECT_TOKEN` avec la valeur du token.

### Sécurité

Le token est lié au compte propriétaire du repo. Ne jamais le committer dans le code. Le renouveler immédiatement s'il est compromis.

## Secrets du pipeline Build, Push & Deploy

`.github/workflows/build-push-deploy.yml` construit les images de production du backend et du frontend, les pousse sur GHCR et déploie sur le VPS en SSH. Il nécessite les secrets de repository suivants, en plus du `GITHUB_TOKEN` fourni par GitHub pour le push GHCR (aucun token supplémentaire nécessaire).

Aller dans **repo GitHub → Settings → Secrets and variables → Actions → Repository secrets** et créer chacun des secrets suivants :

| Secret | Rôle |
|---|---|
| `DEPLOY_SSH_HOST` | Nom d'hôte ou IP du VPS |
| `DEPLOY_SSH_USER` | Utilisateur SSH utilisé pour se connecter au VPS |
| `DEPLOY_SSH_PRIVATE_KEY` | Clé privée autorisée sur le VPS pour cet utilisateur |
| `VITE_API_BASE_URL` | URL de base de l'API backend utilisée par le frontend, intégrée au build |

### Sécurité

Ces secrets donnent un accès SSH au serveur de production et contrôlent le routage public. Ne jamais les committer dans le code. Renouveler immédiatement la clé SSH si elle est compromise.

### Fichiers d'environnement du VPS

Indépendamment des secrets de repository ci-dessus, le seed lancé par l'étape de déploiement (`prisma db seed`, voir `backend/prisma/seed.ts`) lit deux variables dans les fichiers d'environnement du service backend sur le VPS. Les ajouter dans `shared/env/secrets.env` (jamais dans `app.env`, ce sont des identifiants) :

| Variable | Rôle |
|---|---|
| `SEED_ADMIN_EMAIL` | Email de l'unique compte administrateur |
| `SEED_ADMIN_PASSWORD` | Son mot de passe, hashé au moment du seed - ne jamais stocker la valeur en clair ailleurs |

Le seed est idempotent (`upsert` avec `update: {}` en cas de conflit) : il crée le compte administrateur une seule fois et n'y touche plus lors des déploiements suivants, même si ces valeurs changent ensuite.
