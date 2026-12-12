# bar-pos

Application de gestion de stock et de caisse pour un bar :

- **Caisse desktop Windows** (Tauri 2 + React) — offline-first, impression thermique USB
- **Tableau de bord web** responsive (React + Tailwind) — pour le patron, sur téléphone ou PC
- **API centrale** (Express + PostgreSQL + Prisma) — hébergée sur VPS, synchronisation automatique

Documentation complète : [docs/architecture.md](docs/architecture.md)

## Prérequis

| Outil | Usage |
|---|---|
| Node.js ≥ 20 + pnpm | tout le développement |
| Docker | PostgreSQL local, déploiement |
| Rust + MSVC Build Tools | compilation de la caisse Tauri (Phase 4 uniquement) |

## Démarrage rapide (développement)

```bash
pnpm install          # installer les dépendances
pnpm db:up            # démarrer PostgreSQL dans Docker
pnpm dev:api          # API sur http://localhost:3000
pnpm dev:web          # web sur http://localhost:5173
pnpm dev:desktop      # frontend caisse sur http://localhost:1420
```

## Scripts utiles

```bash
pnpm typecheck        # vérification TypeScript de tout le monorepo
pnpm test             # tests unitaires (packages/shared)
pnpm build            # build de tous les projets
pnpm --filter @barpos/api prisma:migrate   # migrations PostgreSQL
```

## État du projet

- [x] **Phase 1** — Architecture, monorepo, modèles de données (Prisma + SQLite), synchro et impression documentées
- [ ] Phase 2 — Backend API complet
- [ ] Phase 3 — Interface web (tableau de bord patron)
- [ ] Phase 4 — Application desktop (caisse, offline, impression)
- [ ] Phase 5 — Synchronisation PUSH/PULL
- [ ] Phase 6 — Déploiement VPS (Docker, nginx, HTTPS, sauvegardes)
