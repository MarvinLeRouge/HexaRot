🇫🇷 Version française | [🇬🇧 English version](api_endpoints.md)

---

# Référence API

Tous les endpoints sont préfixés par `/api`. Voir le
[guide d'architecture backend](../architecture/backend_architecture.fr.md) pour
la correspondance entre chaque endpoint et le pipeline sous-jacent.

| Méthode | Route | Description |
|---|---|---|
| `POST` | `/encode` | Encoder un message → cryptogramme PNG + SVG |
| `POST` | `/decode` | Décoder un cryptogramme → texte en clair |
| `POST` | `/correlation-score` | Calculer le score de corrélation d'un cryptogramme |
| `POST` | `/key/generate` | Générer une clé HR depuis des paramètres |
| `POST` | `/key/parse` | Analyser une clé HR → paramètres structurés |
| `GET` | `/health` | Contrôle de santé : `200 {"status":"ok"}`, ou `503 {"status":"error"}` si la base est injoignable |

## `POST /encode`

```json
POST /api/encode
{
  "message": "HELLO WORLD",
  "pivotBlockSize": 5,
  "rotationSequence": [0, 1, 2, 3],
  "rotationDirection": "cw",
  "readingOrder": "LR-TB",
  "size": "medium"
}
```

```json
{
  "png": "<PNG encodé en base64>",
  "svg": "<chaîne SVG>",
  "key": "HR3·1Z670L",
  "warnings": [],
  "unknownChars": [],
  "size": "medium"
}
```

`message` est limité à 29 000 caractères, vérifiés à nouveau après passage en
majuscules (certains caractères, comme `ß`, en deviennent deux). Un message
plus long reçoit une 400.

Le bloc i reçoit l'angle à la position i de la séquence de rotation (la
séquence recommence quand il y a plus de blocs que d'angles) : un message
court n'utilise donc que les premiers angles. Si tous les blocs du message
recevaient 0°, le cryptogramme serait le message en clair : la requête reçoit
une 400 qui demande un angle non nul parmi les N premières entrées, N étant le
nombre de blocs du message. Cela vaut avec des paramètres individuels comme
avec une clé existante.

L'image est limitée à 66 666 666 pixels (un budget mémoire de 200 Mo par
requête). `small` et `medium` passent toujours dans la limite de longueur ;
`large` dépend de la longueur du message et du bloc pivot. Une combinaison
au-delà de la limite reçoit une 400 dont le message donne la taille de
l'image, avant tout rendu. `POST /decode` applique la même limite de pixels
aux PNG envoyés, et `POST /key/generate` refuse un bloc pivot et une taille
qu'aucun message ne pourrait respecter (par exemple un bloc de 181 ou plus en
`large`).

## `POST /decode`

```json
POST /api/decode
{
  "cryptogram": "<PNG encodé en base64 ou chaîne SVG brute>",
  "format": "png",
  "key": "HR3·1Z670L"
}
```

```json
{
  "message": "HELLO WORLD"
}
```

L'image est toujours lue à la taille enregistrée dans la clé. Un champ `size`
est encore accepté par compatibilité, quelle que soit sa valeur, mais ignoré.

Le corps de la requête est limité à 24 Mo sur cette route, de quoi accepter le
plus gros cryptogramme que `POST /encode` peut produire (un SVG d'environ
19 Mo). Un corps plus gros reçoit une 413. Toutes les autres routes sont limitées
à 256 ko, de quoi accepter n'importe quel message valide.

### Étapes d'animation (`steps: true`)

Envoyer `"steps": true` renvoie aussi ce dont l'animation du décodage a besoin.
La réponse contient alors, à côté de `message` :

```json
{
  "message": "HELLO WORLD",
  "palette": ["#ff00ff", "#ff0000", "#66ff00", "#ffff00", "#0000ff", "#00ffff", "#ffffff", "#000000", "#888888"],
  "scrambled": ["0123...", "..."],
  "unrotated": ["7016...", "..."],
  "pivotBlockSize": 5,
  "direction": "ccw",
  "steps": [[3, 2, 1], [2, 2, 3]]
}
```

- `scrambled` est la grille lue dans l'image et `unrotated` la grille une fois
  toutes les étapes appliquées. Chacune est une chaîne par ligne, un chiffre
  par case : le chiffre est un indice dans `palette`. Un nom de couleur
  coûterait environ 9 octets par case, un chiffre en coûte 1.
- `steps` liste les rotations de blocs dans l'ordre où le décodage les
  applique, chacune sous la forme `[x, y, indiceAngle]` : `x` et `y` comptés
  en blocs, l'angle vaut `indiceAngle * 90` degrés, et `direction` (l'inverse
  de celle de la clé) est commune à toutes les étapes. Chaque bloc est lu dans
  `scrambled` (les blocs ne se chevauchent jamais), donc appliquer toutes les
  étapes donne `unrotated`.
- Mesuré pour un message de 29 000 caractères en taille small : environ
  2,4 Mo au pivot 1 (174 306 étapes), 0,86 Mo au pivot 2, 0,45 Mo au pivot 5
  et 0,57 Mo au pivot 255 (510 x 510 cases, 4 étapes). Les étapes dominent
  sur les petits pivots, d'où un champ optionnel.

## `POST /correlation-score`

```json
POST /api/correlation-score
{
  "message": "HELLO WORLD",
  "pivotBlockSize": 5,
  "rotationSequence": [0, 1, 2, 3],
  "rotationDirection": "cw",
  "readingOrder": "LR-TB",
  "size": "medium"
}
```

```json
{
  "score": 0.83
}
```

## `POST /key/generate`

```json
POST /api/key/generate
{
  "pivotBlockSize": 5,
  "rotationSequence": [0, 1, 2, 3],
  "rotationDirection": "cw",
  "readingOrder": "LR-TB"
}
```

```json
{
  "key": "HR3·1Z670L"
}
```

`rotationSequence` accepte de 4 à 32 indices d'angle (`0` à `3` pour 0°, 90°,
180°, 270°), répétitions permises, jamais uniquement `0` ; la même règle vaut
pour `POST /encode` et `POST /correlation-score`. La clé ne stocke pas de
sens : une requête `ccw` reçoit une clé dont les angles sont réécrits en leur
équivalent horaire (A° antihoraire vaut (360 - A)° horaire), donc
`POST /key/parse` renvoie `cw` pour elle. Les clés commençant par `HR1` (une
des 24 permutations des quatre angles, plus un sens) se décodent et
s'analysent toujours.

## `POST /key/parse`

```json
POST /api/key/parse
{
  "key": "HR3·1Z670L"
}
```

```json
{
  "pivotBlockSize": 5,
  "rotationSequence": [0, 90, 180, 270],
  "rotationDirection": "cw",
  "readingOrder": "LR-TB",
  "size": "medium"
}
```

## Format de la clé

Une clé HexaRot condense tous les paramètres de chiffrement dans une courte
chaîne base36 :

```
HR3·1Z670L
│  │ └─── paramètres encodés (base36)
│  └───── séparateur
└──────── préfixe de version
```

| Paramètre | Valeur exemple | Signification |
|---|---|---|
| Version | `3` | Version du format de clé (les clés `1` et `2` se décodent toujours) |
| Taille de bloc pivot | `5` | Blocs de 5×5 cases |
| Séquence de rotations | `[0°, 90°, 180°, 270°]` | De 4 à 32 angles, répétitions permises, jamais uniquement 0° |
| Ordre de lecture | `LR-TB` | Gauche-droite, haut-bas |

La clé est indépendante du message : la même clé chiffre et déchiffre autant de
messages que souhaité. Le cryptogramme ne contient aucune métadonnée de longueur
par conception (voir l'[ADR 0001](../adr/0001-no-message-length-exposure.md)) :
le décodage traite toujours la grille entière, en remplissant le padding
éventuel par un caractère `?` plutôt que de stocker ou de laisser fuiter la
longueur d'origine.
