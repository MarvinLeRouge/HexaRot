🇫🇷 Version française | [🇬🇧 English version](README.md)

---

# 🔐 HexaRot

> *Chiffrement visuel combinant un encodage de symboles par couleurs (alphabet Hexahue) et des rotations géométriques de blocs, regroupés dans une clé compacte et réutilisable. Application web et API REST en NestJS, Vue.js et TypeScript.*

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

HexaRot encode n'importe quel message texte dans une grille de couleurs à l'aide de
l'alphabet visuel [Hexahue](https://www.geocachingtoolbox.com/index.php?lang=en&page=hexahue),
puis brouille cette grille en appliquant des rotations géométriques à des blocs pivots de
taille fixe, disloquant délibérément les symboles pour produire du bruit visuel.

Tous les paramètres de chiffrement (taille de bloc, séquence de rotations, ordre de lecture,
taille du cryptogramme) sont condensés dans une clé base36 compacte préfixée `HR` (par exemple `HR3·1Z670L`).
La même clé déchiffre tous les messages qu'elle a servi à chiffrer.

---

## 🎯 Fonctionnalités

- **Encodage** : texte → cryptogramme coloré (sortie PNG + SVG)
- **Décodage** : cryptogramme + clé → texte en clair
- **Génération et analyse de clé** : format base36 compact, copiable à la main
- **Validation des paramètres** : détection de faiblesse par PGCD, avec override possible
- **Translittération** : caractères accentués traités automatiquement (é→E, à→A, ç→C…)
- **Rendu configurable** : taille de sortie small / medium / large
- **10 ordres de lecture** : LR-TB, RL-TB, TB-LR, BT-LR, chacun avec mode alterné optionnel, plus une spirale vers le centre et une spirale vers l'extérieur (SPIRAL-IN, SPIRAL-OUT)
- **API REST** : pipeline complet d'encodage/décodage accessible programmatiquement

---

## 🧱 Stack technique

| Couche | Technologie |
|---|---|
| Backend | NestJS 12 + TypeScript |
| Base de données | PostgreSQL + Prisma |
| Rendu d'images | Sharp (PNG) + SVG natif |
| Frontend | Vue.js 3 + TypeScript + vue-i18n |
| DevOps | Docker Compose, Traefik (en local et en production), GitHub Actions (CI, puis build vers GHCR et déploiement sur un VPS) |
| Tests | Suites Jest unitaires et e2e Supertest (backend), Vitest (frontend), Playwright (navigateur) |

---

## 🏗️ Architecture

Voir [docs/architecture.fr.md](docs/architecture.fr.md) pour la vue d'ensemble, [docs/architecture/backend_architecture.fr.md](docs/architecture/backend_architecture.fr.md) et [docs/architecture/frontend_architecture.fr.md](docs/architecture/frontend_architecture.fr.md) pour les détails d'implémentation, et [docs/adr/](docs/adr/) pour le registre des décisions d'architecture.

```
backend/
├── alphabet/        # Interface VisualAlphabet + implémentation HexahueAlphabet
├── cipher/          # Pré-traitement, construction de grille (pas d'en-tête de métadonnées, par conception)
├── rotation/        # Moteur de rotation de blocs (encodage + inverse)
├── key/             # KeyCodec : encode/décode/valide en base36
├── reading-order/   # Implémentations de ReadingOrderStrategy
├── renderer/        # PngRenderer, SvgRenderer
├── validation/      # Validateur de paramètres par PGCD
├── correlation/     # Score de corrélation : la structure de grille qui survit aux rotations
├── auth/            # Inscription, vérification de l'e-mail, connexion JWT et gardes de routes
├── admin/           # Endpoints de modération des utilisateurs (rôle admin uniquement)
├── mailer/          # E-mails de vérification (Nodemailer, mailer inactif en test)
└── api/             # Contrôleurs NestJS + DTOs

frontend/
├── views/           # Encodage, Décodage, Clé, Aide, connexion et administration
├── stores/          # Stores Pinia
└── i18n/            # Anglais (V1), Français (V2)
```

---

## 🔑 Format de la clé

Une clé HexaRot condense tous les paramètres de chiffrement dans une courte chaîne base36 :

```
HR3·1Z670L
│  │ └─── paramètres encodés (base36)
│  └───── séparateur
└──────── préfixe de version
```

Les paramètres condensés dans la clé, avec exemples de valeurs :

| Paramètre | Valeur exemple | Signification |
|---|---|---|
| Version | `3` | Version du format de clé (les clés `1` et `2` se décodent toujours) |
| Taille de bloc pivot | `5` | Blocs de 5×5 cases |
| Séquence de rotations | `[0°, 90°, 180°, 270°]` | De 4 à 32 angles, répétitions permises, jamais uniquement 0° |
| Ordre de lecture | `LR-TB` | Gauche-droite, haut-bas |
| Taille du cryptogramme | `medium` | Cases de 16 pixels |

La clé est **indépendante du message** : la même clé chiffre et déchiffre autant de messages
que souhaité. Le cryptogramme ne contient aucune métadonnée de longueur par conception (un
choix délibéré anti-fuite) : le décodage traite toujours la grille entière, en remplissant
le padding éventuel par un caractère `?` plutôt que de stocker ou de laisser fuiter la
longueur d'origine.

---

## 🚀 Démarrage

**Prérequis :** Docker, Docker Compose, et un reverse proxy Traefik local (le
développement local passe par Traefik pour refléter la production ; voir
[CONTRIBUTING.fr.md](docs/i18n/fr/CONTRIBUTING.fr.md#environnement-de-développement-local) pour
la configuration initiale, notamment l'entrée `/etc/hosts` requise).

```bash
git clone https://github.com/MarvinLeRouge/HexaRot.git && cd HexaRot
cp .env.example .env
docker compose up
```

L'interface web est disponible sur `http://hexarot.marvinlerouge.local`.
L'API est disponible sur `http://hexarot.marvinlerouge.local/api`.

---

## 📡 API

Tous les endpoints sont préfixés par `/api` : `POST /encode`, `POST /decode`,
`POST /key/generate`, `POST /key/parse`. Voir
[docs/api/api_endpoints.fr.md](docs/api/api_endpoints.fr.md) pour la référence
complète, avec des exemples de requêtes/réponses.

---

## 🗺️ Feuille de route

La V1 est terminée : infra, pipeline de chiffrement, codec de clé, API, frontend
et couverture de tests sont tous faits. La V2 a déjà livré l'interface en
français, le score de corrélation (endpoint d'API), l'authentification
utilisateur, la page d'aide, une séquence de rotation aléatoire de longueur variable (4 à 32 angles) et un
ordre de lecture en spirale. Reste à venir : un mode de décodage animé. Voir [docs/roadmap.fr.md](docs/roadmap.fr.md) pour
le détail complet.

---

## 📝 À propos

Projet personnel à double vocation :

- **Apprentissage** : TypeScript strict, architecture NestJS (modules, injection de
  dépendances, pipes), Prisma + PostgreSQL, Vue.js 3 Composition API, rendu d'images avec
  Sharp, encodage base36, algorithmes de rotation de matrices 2D, CI/CD GitHub Actions
- **Portfolio** : démontre une approche structurée sur un domaine algorithmique non trivial,
  du design du chiffre jusqu'à la livraison full-stack testée et documentée

---

## 🤝 Contribuer

Voir [CONTRIBUTING.fr.md](docs/i18n/fr/CONTRIBUTING.fr.md) pour les instructions de configuration,
notamment la mise en place du token GitHub Actions requis pour le pipeline CI/CD complet.

---

## 📋 Licence

Ce projet est sous licence MIT. Voir le fichier [LICENSE](LICENSE) pour plus de détails.
