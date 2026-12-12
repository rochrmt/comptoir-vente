# Architecture technique — bar-pos

Application de gestion de stock et de caisse pour un bar : desktop offline-first
pour la caissière, web responsive pour le patron, serveur central sur VPS.

## 1. Vue d'ensemble

```
┌─────────────────────┐         ┌─────────────────────┐
│  CAISSE (desktop)   │         │   PATRON (web)      │
│  Tauri 2 + React    │         │   React responsive  │
│  SQLite local       │         │   téléphone / PC    │
│  offline-first      │         │                     │
└────────┬────────────┘         └────────┬────────────┘
         │  synchro PUSH/PULL            │  HTTPS
         │  (quand Internet revient)     │  (temps quasi réel)
         ▼                               ▼
┌─────────────────────────────────────────────────────┐
│              VPS — nginx (HTTPS)                    │
│  ┌─────────────────────┐   ┌─────────────────────┐  │
│  │  API Express + TS   │──▶│  PostgreSQL 16      │  │
│  │  Prisma             │   │  (source de vérité  │  │
│  │                     │   │   centrale)         │  │
│  └─────────────────────┘   └─────────────────────┘  │
│              Docker Compose                         │
└─────────────────────────────────────────────────────┘
```

**Principe fondamental : aucune vente ne dépend du réseau.** La caisse est un
système autonome complet qui synchronise ses données quand Internet est disponible.

## 2. Structure du monorepo

```
bar-pos/
  apps/
    api/        Express + TypeScript + Prisma (PostgreSQL)
    web/        React + Vite + Tailwind — tableau de bord patron
    desktop/    Tauri 2 + React + Tailwind — caisse (Windows, offline-first)
  packages/
    shared/     Types, constantes, schémas zod, logique métier pure,
                contrats de synchronisation, rendu de ticket
    ui/         Composants React partagés (TicketPreview…)
  database/
    sqlite/     DDL de la base locale de la caisse (001_init.sql, validé)
  docker/       docker-compose.yml, nginx
  docs/         cette documentation
```

Gestionnaire : **pnpm workspaces**. Les packages internes (`@barpos/shared`,
`@barpos/ui`) sont consommés en **source TypeScript brut** : pas d'étape de
build intermédiaire en développement (HMR immédiat), bundling assuré par Vite
(web/desktop) et tsup (build de production de l'API).

### Pourquoi la logique métier en TypeScript plutôt qu'en Rust ?

Toute la logique métier de la caisse (ventes, stocks, synchro, rendu de ticket)
vit en TypeScript dans `packages/shared` et `apps/desktop/src`. L'accès SQLite
se fait via `tauri-plugin-sql` depuis le frontend. Rust ne fournit que ce que
TypeScript ne peut pas faire : impression thermique USB et accès fichiers.
**Bénéfice : la logique est réellement partagée et testable (vitest), pas
dupliquée en deux langages.**

## 3. Modèles de données

### PostgreSQL (serveur) — `apps/api/prisma/schema.prisma`

| Table | Rôle |
|---|---|
| `establishments` | Identité de l'établissement (nom, RCCM, NIF, logo…) |
| `establishment_settings` | Personnalisation tickets (messages, format 58/80, devise…) |
| `users` | Admin + caissière (bcrypt, rôles) |
| `devices` | Postes de caisse enregistrés |
| `categories` | Bières, vins, gazéifiants… |
| `units` | bouteille, caisse, carton… |
| `products` | Produits (prix achat/vente, seuil d'alerte) |
| `product_units` | Conversions (1 caisse = 24 bouteilles) |
| `inventory` | Stock courant par produit (cache matérialisé) |
| `stock_movements` | Tous les mouvements, signés, historisés |
| `sales` | Ventes — **immuables**, UUID généré à la caisse |
| `sale_items` | Lignes de vente avec **snapshot** nom/prix |
| `payments` | Paiements (mixtes possibles) |
| `cash_sessions` | Ouverture/clôture de caisse, écarts |
| `expenses` | Dépenses |
| `sync_events` | **Inbox serveur** : idempotence de la synchro PUSH |
| `audit_logs` | Journal des opérations importantes |

### SQLite (caisse) — `database/sqlite/001_init.sql` (18 tables, validé)

- **Miroir** : establishments, establishment_settings, users (avec hash, pour
  l'authentification hors ligne), categories, units, products, product_units,
  inventory — alimentés par la synchro PULL.
- **Journal local** : sales, sale_items, payments, stock_movements,
  cash_sessions, expenses — écrits immédiatement, sans réseau.
- **Synchro** : `sync_outbox` (événements en attente), `sync_cursors`
  (avancement PULL). Jamais synchronisées elles-mêmes.
- **Local** : `print_jobs` (suivi des impressions), `device_state` (identité
  du poste).

### Règles de conception

1. **Argent** en `DECIMAL(12,2)` côté serveur ; côté TypeScript/SQLite en
   `number` arrondi à 2 décimales par les helpers `money.ts` à chaque opération
   (testé). Quantités en 3 décimales.
2. **Jamais de suppression physique** des entités synchronisées :
   `is_active = false`. Les ventes sont immuables ; une annulation passe par
   le statut `CANCELLED` + des mouvements de stock compensatoires
   (`CANCEL_SALE_IN`). L'historique est intégralement conservé.
3. **UUID partout** : générés par la caisse pour ventes/paiements/événements —
   c'est la clé de l'idempotence de la synchronisation.
4. `updated_at` sur toutes les entités synchronisées : base du PULL incrémental.
5. **Multi-établissements prêt** : toutes les tables métier portent
   `establishment_id`, mais la v1 n'en exploite qu'un seul.

### Unités et conversions

Chaque produit a une **unité de base** (celle de la vente, ex. bouteille) et
des unités d'achat avec facteur de conversion (`product_units`).
Exemple : entrée de **2 caisses** de Primus → conversion `× 24` → stock
incrémenté de **48 bouteilles** ; la caisse vend à la bouteille.
La conversion est calculée par `convertToBaseQuantity()` (shared, testé).

## 4. Synchronisation — Transactional Outbox

### PUSH (caisse → serveur)

```
validation vente
  └─ transaction SQLite unique :
       sales + sale_items + payments + stock_movements
       + inventory (décrément)
       + 1 événement 'sale.created' dans sync_outbox   ← tout ou rien
```

Un événement `sale.created` est **atomique** : il transporte la vente complète
(lignes, paiements, mouvements). Le serveur l'applique dans **une** transaction
PostgreSQL.

1. Le client envoie les événements en attente par lots à `POST /sync/push`.
2. Pour chaque événement, le serveur vérifie `event_id` dans `sync_events` :
   - déjà présent → ignoré, accusé `duplicate` (renvoi après coupure : pas de doublon) ;
   - sinon → application + insertion dans `sync_events` dans la même transaction.
3. Le client marque l'événement `synced_at` **uniquement après l'accusé**.
   Un événement non confirmé n'est jamais supprimé.
4. Échec réseau → **backoff exponentiel** (`next_retry_at`), reprise automatique.

### PULL (serveur → caisse)

1. `GET /sync/pull?since=<curseur>` par entité (products, categories, units,
   product_units, settings, users, establishment, inventory).
2. Le serveur renvoie les lignes dont `updated_at > curseur` + l'heure serveur
   comme nouveau curseur.
3. La caisse fait un upsert dans SQLite puis avance son curseur.
4. Première synchro : `since = null` → chargement complet.
5. **Logo et images** : le chemin change → la caisse télécharge le fichier
   dans son répertoire local (`logo_local_path`).

### Politique de conflits

| Données | Autorité | Règle |
|---|---|---|
| Produits, prix, catégories, paramètres, logo | **Serveur** | last-write-wins, propagé à la caisse |
| Ventes, paiements | **Caisse** | immuables, jamais modifiées par le serveur |
| Stock | **Serveur** (recalculé de tous les mouvements) | la valeur locale est indicative hors ligne |

**Ne jamais présenter des données non synchronisées comme du temps réel** :
le tableau de bord affiche `last_seen_at` du device et l'heure de la dernière
synchro confirmée.

## 5. Impression thermique USB sur Windows — analyse de risques

| Risque | Probabilité | Mitigation |
|---|---|---|
| L'accès USB brut (WinUSB/libusb) est bloqué par le pilote Windows installé | Élevé | **Ne pas utiliser l'USB brut** : passer par le spouleur Windows |
| Le pilote fabricant filtre/traduit les commandes ESC/POS | Moyen | Partager l'imprimante et envoyer les octets **bruts** à `\\hôte\partage` (passthrough RAW du spouleur) — méthode éprouvée en POS ; à défaut pilote « Generic/Text Only » |
| Logo sur ticket : nécessite conversion en bitmap raster ESC/POS (`GS v 0`) | — | Commande Rust dédiée : redimensionnement, seuillage noir/blanc, encodage raster (Phase 4) |
| Impression HTML (plan B) : marges incontrôlables sur papier thermique | Moyen | Uniquement en secours, avec silent-print WebView2 |
| Découpe du papier / ouverture tiroir-caisse | — | Commandes ESC/POS dédiées (`GS V`, `ESC p`) testées sur le matériel réel |

**Décision : impression par octets ESC/POS bruts via une commande Tauri/Rust
vers le spouleur Windows.** Le texte du ticket provient de `renderTicketText()`
(shared) — exactement le même rendu que l'aperçu à l'écran. Un ticket de test
et la réimpression sont intégrés. **L'échec d'impression n'annule jamais une
vente** : la vente est enregistrée d'abord, le `print_job` est suivi
(PENDING/PRINTED/FAILED) et réimprimable depuis l'historique.

## 6. Paramètres et logo hors ligne

- Les paramètres de l'établissement sont **mirrored dans SQLite** (PULL) ;
  le rendu du ticket lit **exclusivement la base locale** → toujours disponible.
- Le logo est un **fichier local** téléchargé à la synchro.
- Toute modification faite par le patron (web) → PostgreSQL → PULL → prochain
  ticket imprimé à jour automatiquement. Sans Internet, la caisse utilise la
  dernière configuration connue (comportement exigé par le cahier des charges).
- L'authentification de la caissière est locale : le hash bcrypt est synchronisé
  dans SQLite (même principe que les credentials mis en cache de Windows).

## 7. Sécurité

- Mots de passe hachés en **bcrypt** ; jamais de mot de passe en clair, nulle part.
- API : JWT court (12 h) + rôles vérifiés sur chaque route (`ADMIN`/`CASHIER`).
- **HTTPS obligatoire** en production (nginx + Let's Encrypt).
- Validation de toutes les entrées par **zod** (schémas partagés client/serveur).
- Le frontend n'a **jamais** d'accès direct à PostgreSQL : tout passe par l'API.
- Audit log des opérations sensibles (annulations, modifications de prix…).
- Sauvegarde PostgreSQL quotidienne par `pg_dump` (configurée en Phase 6).
- `JWT_SECRET` et mots de passe DB en variables d'environnement — jamais
  commités (`.env` ignoré par git, `.env.example` fourni).

## 8. Prérequis et risques d'environnement (Phase 4)

| Prérequis | Statut | Note |
|---|---|---|
| Node.js 24 / pnpm 11 | ✅ installés | développement général |
| Docker 29 | ✅ installé | PostgreSQL local + déploiement |
| **Rust (rustup)** | ❌ à installer | compilation Tauri |
| **MSVC Build Tools (C++)** | ❌ à installer | linker Windows pour Rust — plusieurs Go, à prévoir |
| Imprimante thermique USB | à brancher | pilote + partage Windows, test réel en Phase 4 |

## 9. Décisions techniques notables

1. **pnpm workspaces** plutôt que npm : installation stricte, rapide, filtrage par package.
2. **Packages internes en source TS brut** : pas de build intermédiaire, HMR instantané.
3. **Express 4** (pas 5) : version la plus éprouvée en production.
4. **Prisma 6** : migrations versionnées, client typé ; DECIMAL côté serveur,
   conversion en `number` à la frontière de l'API (contenue dans la couche data).
5. **Zod partagé** : un seul endroit pour la validation des formulaires et de l'API.
6. **tauri-plugin-sql (SQLite)** : la logique métier reste en TypeScript partagé.
7. **Pas de WebSocket** : polling de synchro simple + backoff — robustesse
   privilégiée pour un contexte réseau instable.
8. **Tailwind 4** (config CSS-first) avec `@source` vers `packages/ui` pour
   les composants partagés.
