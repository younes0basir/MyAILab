# Qualité, Sécurité & Monitoring — MyAILab (Étape E)

Ce guide documente les garde-fous qualité, sécurité et supervision mis en place conformément à l'étape E de [DEVOPS.md](../../DEVOPS.md).

---

## 1. Pipeline GitHub Actions (`.github/workflows/ci-quality-security.yml`)

Le workflow s'exécute automatiquement sur les push (`main`, `radouane`, `feat/**`, `fix/**`, `devops/**`), sur les pull requests vers `main`, et manuellement via **Run workflow** (`workflow_dispatch`).

| Job | Outil / Commande | Rôle |
| --- | --- | --- |
| `gitleaks` | `ghcr.io/gitleaks/gitleaks:latest` | Vérifie qu'aucun secret (`DATABASE_URL`, clés API, tokens) n'est présent dans le dépôt. Produit l'artifact `gitleaks-report`. |
| `backend` | `npm ci`, `node --check`, `node tests/smoke-health.js` | Vérifie la syntaxe de tous les fichiers JS du backend et valide `GET /api/health` + `404` sans secrets externes. |
| `frontend` | `npm ci`, `npm run lint` (`oxlint`), `npm run build` (`vite`) | Vérifie la qualité du code frontend et la compilation production (`VITE_API_URL=""`). |
| `docker-trivy` | `docker build` + `aquasec/trivy:latest` | Construit l'image `backend`, vérifie l'absence de `.env` / `.env.local` dans l'image, puis lance un scan **Trivy** (`HIGH`, `CRITICAL`, correctifs disponibles) sur l'image et les lockfiles. Produit l'artifact `trivy-security-reports`. |

---

## 2. Mises à jour automatiques des dépendances (`.github/dependabot.yml`)

Dependabot vérifie chaque lundi les mises à jour de sécurité et de dépendances pour :

- `/frontend` (`npm`)
- `/backend` (`npm`)
- `/` (`github-actions`)

---

## 3. Supervision avec Uptime Kuma (`docker-compose.monitoring.yml`)

### Démarrage

En parallèle du backend déjà lancé (`http://127.0.0.1:1528`) :

```powershell
docker compose -f docker-compose.monitoring.yml up -d
```

Ou sur le même réseau Docker que `docker-compose.yml` :

```powershell
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d
```

### Configuration de la sonde `/api/health`

1. Ouvrir `http://127.0.0.1:3001` (accessible uniquement en local sur le laptop).
2. Créer un monitor de type **HTTP(s) - Keyword** :
   - **Nom** : `MyAILab API + Neon DB`
   - **URL** :
     - Mode combiné (`docker-compose.yml` + `docker-compose.monitoring.yml`) : `http://api:3000/api/health` (ou `http://proxy/api/health` quand Caddy est actif)
     - Mode séparé : `http://host.docker.internal:1528/api/health`
   - **Keyword** : `"status":"ok"` (vérifie à la fois Express et la connexion à Neon Postgres)
   - **Heartbeat Interval** : `60` secondes
3. **Scénario de démonstration (soutenance)** :
   - Vérifier que la sonde est verte (`UP`) et que `GET /api/health` renvoie `database.status = "ok"`.
   - Arrêter le conteneur API : `docker compose stop api` → Uptime Kuma passe au rouge (`DOWN`).
   - Relancer le conteneur API : `docker compose start api` → Uptime Kuma repasse au vert (`UP`).

### Arrêt

```powershell
docker compose -f docker-compose.monitoring.yml down
```
