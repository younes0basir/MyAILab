# Uptime Kuma — runbook

Uptime Kuma surveille MyAILab depuis le laptop qui héberge l’API. Le service est déclaré dans `docker-compose.yml` et n’est pas exposé sur le réseau local.

## Accès

| Élément | Valeur |
| --- | --- |
| Dashboard | http://localhost:3001 |
| Liaison | `127.0.0.1:3001:3001` (localhost uniquement) |
| Volume | `myailab_uptime_kuma_data` → `/app/data` |
| Redémarrage | `unless-stopped` |
| Image | `louislam/uptime-kuma:2.5.13` |

Au premier lancement, Uptime Kuma 2.x affiche l’assistant **Setup Database** (`Starting Setup Database … Waiting for user action` dans les journaux). Choisir **SQLite** : le fichier reste dans `/app/data`, donc dans le volume persistant. Créer ensuite le compte administrateur ; il est stocké dans le volume, pas dans Git. Le dashboard demande ensuite un login. Ne pas publier le port 3001 via Tailscale Funnel ou la box.

## Commandes

```powershell
# Démarrer l'API et la supervision
docker compose up -d --build

# Démarrer seulement Uptime Kuma
docker compose up -d uptime-kuma

# État, santé, journaux
docker compose ps
docker compose logs -f uptime-kuma

# Arrêter sans supprimer le volume
docker compose down

# Vérifier les cibles
curl http://localhost:1528/api/health
curl https://desktop-d4s3nko.tail7f42f1.ts.net/api/health
curl -I https://myailab.vercel.app
```

## Moniteurs à créer dans le dashboard

| Nom | Type | URL | Intervalle | Timeout | Statut | Mot-clé |
| --- | --- | --- | --- | --- | --- | --- |
| API interne | HTTP(s) - Keyword | `http://api:3000/api/health` | 60 s | 10 s | 200 | `"status":"ok"` |
| API publique | HTTP(s) - Keyword | `https://desktop-d4s3nko.tail7f42f1.ts.net/api/health` | 60 s | 10 s | 200 | `"status":"ok"` |
| Frontend | HTTP(s) | `https://myailab.vercel.app` | 60 s | 10 s | 200 | — |

- L’API interne utilise le DNS Docker : elle ne sort pas du laptop.
- L’API publique traverse Tailscale Funnel et vérifie le chemin de la classe.
- Le frontend est servi par Vercel.
- Les temps de réponse et l’historique des incidents sont conservés dans le volume SQLite.
- Les notifications (e-mail, webhook) sont optionnelles et se configurent dans Settings → Notifications.

## Test d’incident

```powershell
docker compose stop api
# Attendre au moins 60 s : API interne et API publique passent en incident.
docker compose start api
# Après le heartbeat suivant, elles repassent vertes. Le frontend reste vert.
```

## Sauvegarde

```powershell
docker run --rm -v myailab_uptime_kuma_data:/data -v "${PWD}:/backup" alpine tar czf /backup/uptime-kuma-backup.tar.gz -C /data .
```

Conserver l’archive hors du dépôt. `docker compose down -v` supprime le volume et tout l’historique.

## Limites

Uptime Kuma tourne sur le même laptop que l’API : une coupure du laptop, de Docker Desktop, du Wi-Fi ou de Tailscale coupe aussi la supervision. Les pannes de moins de 60 s peuvent passer inaperçues. Le healthcheck Docker ne vérifie que le port 3001. Pour une disponibilité prouvée de l’extérieur, il faut un moniteur externe indépendant. Voir `DEVOPS.md`, section 15.
