# Plan DevOps — MyAILab

Méthode pour le cours, adaptée au dépôt tel qu’il est aujourd’hui : frontend React + Vite, API Express 5 (Node 20), Postgres Neon, médias Cloudinary. Le backend possède un `Dockerfile`, `docker-compose.yml` sert l’API sur `127.0.0.1:1528`, et `.github/workflows/ci.yml` vérifie chaque pull request. Dependabot et Uptime Kuma complètent le dispositif. L’endpoint `GET /api/health` et le lint frontend (`oxlint`) restent les deux points d’appui. Le frontend appelle `/api` en chemin relatif quand `VITE_API_URL` est vide (`frontend/src/config/env.js`), donc un reverse proxy sur le laptop suffit pour la démo.

Équipe : **Wajih**, **Younes**, **Adnane**, **Radouane**.

Le serveur de démo est **le laptop du groupe**, temporairement, via Docker. Il n’y a pas de VM cloud. Tout l’outillage est gratuit ou open source.

Le travail se fait dans cet ordre, et pas l’inverse :

1. **Le laptop devient le VPS** — Docker Compose sert l’application à la classe. Déploiement encore manuel.
2. **Ensuite seulement, CI puis CD** — GitHub vérifie chaque pull request, puis le merge redéploie tout seul sur ce même laptop.

---

## 1. Ce que « méthode DevOps » veut dire ici

Une modification suit toujours le même chemin, une fois l’étape CD atteinte :

1. Une branche courte, une pull request, une revue par un autre membre.
2. La CI reconstruit et vérifie le projet sur une machine GitHub neuve.
3. Un merge sur `main` produit les images, les pousse sur GHCR, et le laptop les prend.
4. La démo expose `GET /api/health`.
5. Un secret ne voyage jamais dans Git. Il vit dans un `.env` sur le laptop, à côté de Compose.

`main` reste déployable. On ne pousse pas directement dessus.

Modèle de branches : **GitHub Flow**. Avant la CI, le laptop prouve déjà que l’application tourne hors du mode `npm run dev`.

---

## 2. Rôles

| Personne | Rôle | Livrable |
| --- | --- | --- |
| **Wajih** | Flux Git | Protection de `main`, modèle de pull request, une revue minimum, ce document |
| **Younes** | Intégration continue | `.github/workflows/ci.yml` : lint, `node --check`, build frontend. Ce workflow ne déploie pas |
| **Adnane** | Laptop VPS, puis livraison | Dockerfiles, Compose, mode manuel, puis GHCR et le job de déploiement |
| **Radouane** | Qualité sur le pipeline | Gitleaks, Trivy, Uptime Kuma, `pg_dump` |

La personne dont le laptop sert de VPS le laisse allumé, branché, et connecté au Wi-Fi de la salle le jour de la démo. Adnane possède les fichiers Docker ; l’hôte physique exécute les commandes sur la machine.

---

## 3. Deux temps

### Temps 1 — VPS temporaire (Docker sur le laptop)

Le laptop remplace le serveur. Docker Desktop (moteur WSL2) fait tourner les conteneurs de l’application. La base reste Neon : le conteneur lit `backend/.env.local` et n’embarque pas de Postgres. Le mode développement (`npm run dev`, ports 5173 et 3000) reste utilisé pour coder. Le mode VPS est un autre lancement : il n’utilise pas Vite.

| Service | Image | Publié sur le laptop |
| --- | --- | --- |
| `proxy` | Caddy | **hôte 127.0.0.1:1528 → conteneur 80** |
| `web` | build Vite servi par nginx | non, réseau Docker seulement |
| `api` | Node 20 | **aujourd’hui : hôte 127.0.0.1:1528 → conteneur 3000** ; ensuite, réseau Docker seulement, derrière Caddy |
| `uptime-kuma` | Uptime Kuma | **hôte 127.0.0.1:3001 → conteneur 3001**, dashboard local seulement |
| `tunnel` | cloudflared | rien : connexion sortante vers Cloudflare |

Caddy envoie `/` vers `web` et `/api` vers `api`. Le navigateur parle à une seule origine, donc `VITE_API_URL` reste vide au build. Aucune IP n’est écrite dans le frontend.

Le port **1528** est lié à `127.0.0.1` seulement (`127.0.0.1:1528:3000`). Il sert à la personne devant le laptop (`http://localhost:1528`). Il n’est pas ouvert sur le Wi-Fi. Le port **3001** est lui aussi lié à `127.0.0.1` seulement (`127.0.0.1:3001:3001`) : c’est le dashboard Uptime Kuma. Le port 80 de Windows reste libre, ainsi que 5173 et 3000 pour `npm run dev`.

L’adresse publique ne contient pas d’IP. Le conteneur `tunnel` appelle Cloudflare en sortie et pointe vers `http://proxy:80` sur le réseau Docker. Cloudflare donne un nom HTTPS. Le laptop peut changer de Wi-Fi, de box ou d’adresse DHCP : le nom continue de marcher tant que le conteneur tourne et que le laptop a Internet. Aucun port n’est ouvert sur la box.

Deux façons d’obtenir ce nom :

1. **Sans compte** — quick tunnel. Au démarrage, les logs affichent `https://<mots-aléatoires>.trycloudflare.com`. Cette URL est celle qu’on envoie à la classe. Elle change à chaque `docker compose up`. On la relit avec `docker compose logs tunnel`.
2. **Lien stable** — tunnel nommé, compte Cloudflare gratuit, et un nom de domaine déjà possédé par le groupe. Le jeton `TUNNEL_TOKEN` reste dans `C:\myailab-vps\.env`. L’URL fixe (`https://myailab.exemple.com`) est la même à la maison et en salle. Sans domaine à soi, on reste sur le quick tunnel : le lien change, l’IP n’apparaît toujours pas.

Démarrage manuel de ce temps :

```powershell
docker compose up -d --build
curl http://localhost:1528/api/health
start http://localhost:3001
```

Arrêt : `docker compose down`. Les données applicatives restent sur Neon. Le dashboard Uptime Kuma garde son historique dans le volume Docker `myailab_uptime_kuma_data`, qui survit à `docker compose down` (mais pas à `docker compose down -v`).

Règles physiques du « VPS » :

- Alimentation branchée. Veille Windows et veille de l’écran désactivées pendant le cours.
- Docker Desktop configuré pour démarrer avec la session.
- Le port 1528 n’écoute que sur localhost. Le `npm run dev` peut continuer à côté : Vite reste sur 5173, l’API de dev reste sur 3000.
- Avant d’envoyer le lien, lire l’URL dans `docker compose logs tunnel`. Un quick tunnel mort veut dire que le conteneur a redémarré : on renvoie la nouvelle URL.

### Temps 2 — CI, puis CD, sur ce même laptop

| Environnement | Où ça tourne | Rôle |
| --- | --- | --- |
| Dev | `npm run dev` sur chaque poste | Coder |
| VPS | Docker Compose sur le laptop | La classe et la soutenance |
| CI | GitHub Actions, runner `ubuntu-latest` | Prouver lint + build sur une machine neuve. Ne touche pas au laptop |
| CD | Runner **self-hosted** installé sur le laptop | Au merge de `main`, tirer les images GHCR et relancer Compose |

Le runner self-hosted ouvre une connexion **sortante** vers GitHub. GitHub n’a pas besoin d’entrer dans le laptop. C’est le point qui rend le CD possible sans IP publique et sans SSH à travers la box.

Le jour où le groupe a un vrai VPS, on déplace le runner (ou on le remplace par un SSH) et on garde les mêmes images GHCR. L’application et les Dockerfiles ne changent pas.

---

## 4. Catalogue

| Besoin | Outil | Prix | Qui |
| --- | --- | --- | --- |
| Code et revues | GitHub Free, pull requests | Gratuit | Wajih |
| Moteur du VPS | Docker Desktop + Compose | Gratuit / open source | Adnane |
| Proxy du VPS | Caddy | Open source | Adnane |
| Base | Neon, déjà en place, via `DATABASE_URL` | Offre gratuite | déjà branchée |
| Adresse publique, sans IP | cloudflared, dans Compose | Open source | Adnane |
| CI | GitHub Actions, runner hébergé par GitHub | Quota gratuit | Younes |
| Registre | GHCR | Gratuit avec GitHub | Adnane |
| CD | GitHub Actions, runner self-hosted sur le laptop | Gratuit | Adnane |
| Lint | oxlint, déjà dans le frontend | Open source | Younes |
| Secrets dans Git | Gitleaks | Open source | Radouane |
| Failles des images | Trivy | Open source | Radouane |
| Dépendances | Dependabot, `.github/dependabot.yml` | Gratuit | Radouane |
| Sonde | Uptime Kuma, conteneur `uptime-kuma`, dashboard `127.0.0.1:3001` | Open source | Radouane |
| Sauvegarde | Historique de la branche Neon | Inclus dans Neon | Radouane vérifie que `/api/health` voit la base |

Écartés : VM Oracle, SSH depuis GitHub vers le laptop, Jenkins, Kubernetes, Terraform, Grafana. Le laptop n’a pas d’adresse publique stable ; un tunnel SSH serait le premier point de panne le jour de la soutenance.

`backend/.env.local` (ignoré par Git) fournit `DATABASE_URL`, Cloudinary et NVIDIA au conteneur. Compose ne redéfinit pas `DATABASE_URL`. Le pipeline ne se connecte pas à Neon : la CI lint et build sans ces clés.

---

## 5. Cible, une fois le CD en place

```text
pull request
    │
    ▼
runner GitHub (ubuntu-latest)
    lint · node --check · vite build · gitleaks
    │
    │  merge sur main
    ▼
runner GitHub
    docker build · trivy · push ghcr.io/<org>/myailab-api:<sha>
                         · push ghcr.io/<org>/myailab-web:<sha>
    │
    │  le laptop appelle GitHub (sortie seulement)
    ▼
runner self-hosted sur le laptop
    docker compose pull && docker compose up -d
    curl http://localhost:1528/api/health

laptop
┌──────────────────────────────────────────┐
│ cloudflared  → sortie vers Cloudflare    │
│ Caddy  (127.0.0.1:1528 pour l’hôte)      │
│   /      → web (fichiers Vite)           │
│   /api   → api (Express) → Neon          │
│ Uptime Kuma 127.0.0.1:3001 (login requis) │
│   → http://api:3000/api/health (60 s)    │
│   → https://desktop-d4s3nko.tail7f42f1.ts.net/api/health │
│   → https://myailab.vercel.app (60 s)    │
└──────────────────────────────────────────┘
        │
        └─ partout : https://<nom>.trycloudflare.com
           ou https://myailab.exemple.com si tunnel nommé
```

Fichier `.env` du VPS, présent seulement sur le laptop, à un chemin fixe qui ne se fait pas écraser par le checkout du runner, par exemple `C:\myailab-vps\.env` :

- `DATABASE_URL` vers Neon, la même valeur que dans `backend/.env.local`
- `CLIENT_URL` vide : la page et `/api` sont servis par le même nom, donc le navigateur ne fait pas d’appel vers une IP
- `TUNNEL_TOKEN` seulement si le groupe a un tunnel nommé ; vide pour un quick tunnel
- `IMAGE_TAG` (posé par le job de CD ; en temps 1 la valeur est `local` et Compose construit sur place)
- clés Cloudinary et NVIDIA, uniquement pour une génération réelle

Le Compose versionné déclare à la fois `build:` (temps 1) et `image: ghcr.io/<org>/myailab-api:${IMAGE_TAG:-local}` (temps 2). Le temps 1 lance `docker compose up -d --build`. Le temps 2 ne reconstruit plus sur le laptop : il tire le tag du commit.

---

## 6. Pipeline (temps 2)

### CI — chaque pull request (Younes)

Runner `ubuntu-latest`. Aucun accès au laptop.

1. `npm ci` dans `frontend/` et `backend/` (commit du `package-lock.json` s’il manque).
2. `npm run lint` dans `frontend/`.
3. `node --check index.js` dans `backend/`.
4. `npm run build` dans `frontend/`.
5. Gitleaks.
6. Merge bloqué tant que ce workflow est rouge.

### CD — merge sur `main` (Adnane, scans par Radouane)

1. Job `package` sur `ubuntu-latest` : build des deux images, tag = SHA, Trivy, push GHCR. Une faille CRITICAL avec correctif connu arrête le déploiement. Le rapport Trivy est un artifact.
2. Job `deploy`, `needs: package`, `runs-on: self-hosted` : le runner est celui du laptop. Il fait `docker login ghcr.io` avec le `GITHUB_TOKEN` du job, puis `docker compose --env-file C:\myailab-vps\.env pull` et `up -d` avec `IMAGE_TAG` égal au SHA.
3. Le même job appelle `http://localhost:1528/api/health` depuis le laptop. Réponse non saine = workflow rouge.

Si le laptop est éteint, le job `deploy` attend puis expire. La CI, elle, reste verte : le code est toujours vérifié. On rallume le laptop et on relance le job.

```text
feature/*  →  PR  →  lint · check · build · gitleaks
                         │
                         ▼ merge
                    build · trivy · push GHCR
                         │
                         ▼ runner du laptop
                    compose pull · up -d · /api/health
```

Les pull requests ouvertes par Dependabot (section 13) déclenchent le même job CI `frontend` + `backend` sur `ubuntu-latest` : lint, build, `node --check`, schéma Postgres et test d’intégration Agent Studio. Elles ne sont jamais fusionnées automatiquement : une revue et un merge humain restent nécessaires.

---

## 7. Règles Git (Wajih)

- `main` protégée : pull request, 1 approbation, CI verte, pas de push direct. La protection se pose au début du temps 2, quand le workflow existe. Au temps 1, les branches et les pull requests sont déjà utilisées, sans blocage CI.
- Branches : `feat/<sujet>`, `fix/<sujet>`, `devops/<sujet>`.
- `.env`, `.env.local`, `.env.production` restent ignorés. Seuls les `.env.example` sont versionnés, valeurs vides.
- Le `.env` du VPS et le jeton d’enregistrement du runner ne sont pas commités.
- Les PR Dependabot suivent le même cycle : CI verte, revue, merge manuel. La fusion automatique GitHub reste désactivée.
- Ne pas activer l’auto-merge sur le dépôt ni dans la protection de `main`.

---

## 8. Secrets (Radouane)

| Secret | Où il vit | Absent de |
| --- | --- | --- |
| `DATABASE_URL` Neon, clés Cloudinary, clés NVIDIA | `backend/.env.local` sur le laptop, passé au conteneur par `env_file` | Git, image Docker, logs de CI, captures |
| Jeton d’enregistrement du runner | Saisi une fois à l’installation, puis révoqué dans GitHub | Dépôt |
| `GITHUB_TOKEN` | Injecté par Actions dans les jobs package et deploy | Fichier du dépôt |
| Identifiants admin Uptime Kuma | Compte créé au premier lancement, stocké dans le volume Docker `myailab_uptime_kuma_data` | Git, `DEVOPS.md`, captures, journaux |

Il n’y a pas de clé SSH de déploiement : le runner sort vers GitHub, GitHub n’entre pas dans le laptop.

---

## 9. Plan de travail

### Étape A — Cadrage (Wajih)

Dépôt partagé aux quatre comptes. Modèle de pull request. Ce fichier est la référence.

**Preuve :** lien du dépôt et capture du modèle de PR.

### Étape B — Le laptop est le VPS (Adnane) — d’abord

- Docker Desktop installé, démarrage avec la session, WSL2.
- `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `Caddyfile`, `.dockerignore`.
- Healthcheck du conteneur `api` sur `/api/health`.
- Pas de conteneur Postgres. L’API reçoit `backend/.env.local` au lancement. Le port 1528 est lié à `127.0.0.1` seulement. Le service `tunnel` joint `http://proxy:80` et ne publie aucun port.
- `docker compose up -d --build`, puis `docker compose logs tunnel` pour copier l’URL HTTPS.
- Court mode d’emploi dans `docs/devops/laptop-vps.md` : allumer, lancer, copier l’URL du tunnel, arrêter. Pas de `ipconfig`, pas de règle de pare-feu entrante.

**Preuve :** depuis un téléphone en 4G (pas le Wi-Fi du laptop), la page s’affiche et `https://<nom-du-tunnel>/api/health` répond. On change de réseau sur le laptop : la même URL répond encore, sans modifier une IP.

### Étape C — CI (Younes) — après un VPS qui tourne

- `.github/workflows/ci.yml` sur pull request et sur `main`.
- Protection de branche activée par Wajih dès que le workflow est vert une fois.
- Une PR avec un lint cassé devient rouge, la correction la rend verte.

**Preuve :** les deux états de la PR, capturés.

### Étape D — CD vers le laptop (Adnane)

- Workflow `deploy.yml` sur `main` seulement.
- Images `ghcr.io/<org>/myailab-api` et `myailab-web`, tag = SHA.
- Runner self-hosted installé comme service Windows, labels `self-hosted`.
- Le job deploy utilise le `.env` fixe, ne rebuild pas, vérifie `/api/health`.

**Preuve :** merge d’un commit cosmétique. Le workflow package est vert sur GitHub. Sans toucher au clavier du laptop, `docker compose ps` montre le nouveau SHA, et l’URL du tunnel sert le nouveau commit.

### Étape E — Garde-fous (Radouane)

- Gitleaks dans `ci.yml`.
- Trivy dans le job package, rapport en artifact.
- Dependabot hebdomadaire configuré dans `.github/dependabot.yml` : npm `frontend/` et `backend/`, GitHub Actions, image Docker du backend et images de `docker-compose.yml` / `docker-compose.sonar.yml`. Les PR passent par la CI existante, sans fusion automatique.
- Uptime Kuma en conteneur (`uptime-kuma` dans `docker-compose.yml`), dashboard sur `127.0.0.1:3001` uniquement, volume persistant `uptime_kuma_data`, redémarrage `unless-stopped`. Trois moniteurs à 60 s : API interne, API publique Tailscale Funnel, frontend Vercel.

**Preuve :** artifact Trivy, une PR Dependabot avec CI verte, Uptime Kuma passe au rouge si on stoppe le conteneur `api` deux minutes, et `/api/health` affiche la base Neon.

### Étape F — Soutenance

1. Le laptop est branché, Docker est up, la classe a l’URL HTTPS du tunnel (pas une IP).
2. Wajih ouvre une petite pull request.
3. Younes montre la CI verte sur le runner GitHub.
4. Adnane merge. Personne ne lance Compose à la main. Le runner du laptop redéploie. On recharge la page.
5. Radouane montre Uptime Kuma et le rapport Trivy.
6. Question à tenir : `DATABASE_URL` est dans `backend/.env.local`, absent du dépôt et de l’image (Gitleaks vert + `.gitignore` + `.dockerignore`).

---

## 10. Rituels

| Quand | Durée | Contenu |
| --- | --- | --- |
| Début de séance | 10 min | L’URL du tunnel répond-elle ? Quelle PR est ouverte ? |
| Revue | au fil de l’eau | L’auteur n’approuve pas sa PR. Docker → Adnane. Workflow → Younes |
| Fin d’étape | 15 min | Une ligne dans le journal |

---

## 11. Critères de réussite

1. Les quatre comptes ont commité au moins une fois.
2. Depuis un téléphone hors du Wi-Fi du laptop, l’URL HTTPS du tunnel affiche l’app et `/api/health` répond, sans `npm run dev` et sans IP dans le lien.
3. `main` refuse le push direct et exige la CI verte.
4. Une pull request exécute lint, check et build sur un runner GitHub, pas sur le laptop.
5. Un merge sur `main` met à jour l’URL du tunnel via le runner self-hosted, images tirées de GHCR, tag = SHA.
6. Gitleaks est vert, un rapport Trivy existe, Dependabot ouvre ses PR hebdomadaires sans auto-merge, Uptime Kuma surveille les trois cibles toutes les 60 s, et `/api/health` répond avec la base Neon.

Le critère 2 est le seuil du temps 1. Les critères 3 à 6 sont le seuil du temps 2. La soutenance vise les six.

---

## 12. Hors du périmètre

- Pas de VM payante ou gratuite, pas de Kubernetes, pas d’ouverture de ports sur la box Internet.
- Pas de refonte produit dans les tâches DevOps.
- La CI ne génère pas d’image et n’appelle pas NVIDIA ni Cloudinary.
- Le laptop n’est pas un serveur permanent : après le cours, `docker compose down` et désinstallation du runner rendent la machine à un usage normal. Les backups `.sql` restent dans `C:\myailab-vps\backups\`.
- Uptime Kuma tourne sur le même laptop que l’API : ce n’est pas une supervision externe indépendante (voir section 15).
- Les notifications Uptime Kuma (e-mail, webhook) ne sont pas configurées par le dépôt ; elles s’ajoutent dans le dashboard.

---

## 13. Dependabot — mise à jour des dépendances (Radouane)

Fichier : `.github/dependabot.yml` (version 2). Dependabot ouvre des pull requests sur `main` ; il ne fusionne jamais à la place de l’équipe.

| Écosystème | Répertoire | Ce qui est surveillé | Planification |
| --- | --- | --- | --- |
| `npm` | `/frontend` | `frontend/package.json` et `frontend/package-lock.json` | lundi 06:00, Europe/Paris |
| `npm` | `/backend` | `backend/package.json` et `backend/package-lock.json` | lundi 06:15, Europe/Paris |
| `github-actions` | `/` | actions de `.github/workflows/*.yml` | lundi 06:30, Europe/Paris |
| `docker` | `/backend` | image de base de `backend/Dockerfile` (`node:20-bookworm-slim`) | lundi 06:45, Europe/Paris |
| `docker-compose` | `/` | images de `docker-compose.yml` et `docker-compose.sonar.yml` (Uptime Kuma, SonarQube) | lundi 07:00, Europe/Paris |

- Intervalle : `weekly`, fuseau `Europe/Paris`. Limite : 5 PR ouvertes par écosystème.
- npm : `versioning-strategy: increase`. Les mises à jour mineures et correctives sont regroupées en une PR par écosystème ; les majeures restent séparées.
- GitHub Actions : mineures/correctives groupées ; majeures séparées.
- Labels : `dependencies` et `frontend`, `backend`, `ci` ou `docker`.
- Préfixes de commit : `chore(frontend)`, `chore(backend)`, `chore(ci)`, `chore(docker)`, `chore(compose)`.
- **CI** : `ci.yml` s’exécute sur `pull_request` vers `main`. Chaque PR Dependabot passe donc lint/build frontend, `node --check`, chargement du schéma Postgres et test d’intégration backend sur `ubuntu-latest`. Une CI rouge bloque le merge si la protection de branche l’exige.
- **Pas de fusion automatique** : aucun auto-merge n’est activé dans le dépôt ni dans ce fichier. Le merge est manuel après revue et CI verte.

### Activer les alertes GitHub Security (étapes manuelles)

Les alertes de sécurité et les mises à jour de sécurité sont des réglages GitHub, pas des clés de `dependabot.yml`.

1. Ouvrir `https://github.com/younes0basir/MyAILab/settings/security_analysis`.
2. Dans **Code security and analysis**, activer :
   - **Dependency graph** (nécessaire aux alertes) ;
   - **Dependabot alerts** : GitHub compare les dépendances aux avis de sécurité ;
   - **Dependabot security updates** : GitHub ouvre automatiquement une PR de correction quand une alerte est publiée ;
   - si disponible, **Dependabot malware alerts** et **Grouped security updates**.
3. Vérifier dans l’onglet **Security → Dependabot alerts** que les alertes remontent.
4. Pour une organisation, activer les mêmes options au niveau de l’organisation, puis vérifier que le dépôt les hérite.
5. Ne pas activer l’auto-merge : les PR de sécurité sont relues et fusionnées manuellement, après CI verte.

Les mises à jour de sécurité ne demandent pas d’entrée supplémentaire dans `dependabot.yml`. Elles respectent `target-branch` et les réglages du dépôt, et restent soumises à la CI et à la revue.

### Vérifier localement

```powershell
python -c "import yaml; yaml.safe_load(open('.github/dependabot.yml', encoding='utf-8')); print('dependabot.yml OK')"
docker compose config --quiet
```

Les PR et leur CI sont visibles dans les onglets **Pull requests** et **Actions** du dépôt. Dependabot peut aussi être relancé manuellement : **Insights → Dependency graph → Dependabot → Check for updates**.

---

## 14. Uptime Kuma — supervision (Radouane)

Service ajouté à `docker-compose.yml`, sans modifier le service `api` :

| Réglage | Valeur |
| --- | --- |
| Image | `louislam/uptime-kuma:2.5.13` (mise à jour par Dependabot `docker-compose`) |
| Port | `127.0.0.1:3001:3001` — localhost seulement |
| Volume | `uptime_kuma_data` monté sur `/app/data` (SQLite : comptes, moniteurs, heartbeats, incidents) |
| Redémarrage | `restart: unless-stopped` |
| Healthcheck | TCP sur `127.0.0.1:3001` toutes les 30 s |
| Réseau | réseau Compose `myailab_default` : `http://api:3000` est joignable en interne |

Le volume est nommé `myailab_uptime_kuma_data` (préfixe du projet Compose). Il survit à `docker compose down` et à la recréation du conteneur ; `docker compose down -v` le supprime.

### Démarrer et ouvrir le dashboard

```powershell
docker compose up -d --build
docker compose ps
docker compose logs -f uptime-kuma
```

| Service | URL | Accès |
| --- | --- | --- |
| Dashboard Uptime Kuma | http://localhost:3001 | Laptop uniquement, login admin |
| API interne | http://localhost:1528/api/health | Laptop uniquement |
| API publique (Tailscale Funnel) | https://desktop-d4s3nko.tail7f42f1.ts.net/api/health | Public HTTPS |
| Frontend (Vercel) | https://myailab.vercel.app | Public HTTPS |

### Première configuration (étapes manuelles)

1. Ouvrir `http://localhost:3001` sur le laptop.
2. Uptime Kuma 2.x affiche d’abord l’assistant **Setup Database** (les journaux montrent `Starting Setup Database … Waiting for user action`). Choisir **SQLite** : le fichier reste dans `/app/data`, donc dans le volume persistant `uptime_kuma_data`. Ne pas pointer vers une base externe.
3. Créer le compte administrateur Uptime Kuma avec un mot de passe fort et unique. Ce compte protège le dashboard ; il n’est pas dans Git. Ne pas réutiliser un mot de passe du `.env` ou de Neon.
4. Se déconnecter, recharger `http://localhost:3001`, et vérifier que la page de connexion apparaît.
5. Créer les trois moniteurs ci-dessous.
6. Ne pas publier le port 3001 via Tailscale Funnel, cloudflared ou la box. Pour un accès à distance, utiliser un tunnel SSH (`ssh -L 3001:127.0.0.1:3001 <laptop>`) ou Tailscale Serve (pas Funnel), jamais une exposition publique.

### Les trois moniteurs (à créer dans le dashboard)

| Moniteur | Type | URL | Intervalle | Timeout | Statut attendu | Mot-clé |
| --- | --- | --- | --- | --- | --- | --- |
| API interne | HTTP(s) - Keyword | `http://api:3000/api/health` | 60 s | 10 s | 200 | `"status":"ok"` |
| API publique | HTTP(s) - Keyword | `https://desktop-d4s3nko.tail7f42f1.ts.net/api/health` | 60 s | 10 s | 200 | `"status":"ok"` |
| Frontend | HTTP(s) | `https://myailab.vercel.app` | 60 s | 10 s | 200 | aucun |

- **API interne** utilise le DNS Docker `api` : le trafic ne quitte pas le réseau Compose et ne dépend ni de Tailscale ni de la box. Le mot-clé vérifie aussi la base Neon (`"status":"ok"` n’apparaît que si la base répond ok).
- **API publique** vérifie le chemin réel de la classe : DNS Tailscale, Funnel, port 1528, conteneur `api`, Neon. Tailscale doit être connecté sur le laptop et Funnel actif.
- **Frontend** vérifie le déploiement Vercel. Un 200 suffit ; le contenu change à chaque déploiement.
- Intervalle : **60 secondes** pour les trois. Retries conseillé : 1 (ou 2) pour éviter les faux positifs sans masquer une panne de plusieurs minutes.
- Les temps de réponse sont visibles dans la colonne « Response » et dans les graphiques de chaque moniteur (moyenne, p50, p95, p99). L’historique des incidents est dans **Events** et dans la barre de heartbeats ; il est conservé dans le volume SQLite. Exporter un backup avant toute mise à jour majeure de l’image.
- Notifications : facultatives. Si besoin, ajouter une notification (e-mail, webhook Discord/Slack) dans Settings → Notifications, puis l’associer à chaque moniteur. Sans notification, une panne n’est visible que dans le dashboard.

### Tester le passage au rouge

```powershell
docker compose stop api
# attendre au moins 60 s : les moniteurs API interne et API publique passent en incident
docker compose start api
# après le prochain heartbeat et rétablissement, ils repassent verts
```

Le frontend reste vert pendant cet essai : c’est le comportement attendu, il dépend de Vercel, pas de l’API.

### Sauvegarde du volume

```powershell
docker run --rm -v myailab_uptime_kuma_data:/data -v "${PWD}:/backup" alpine tar czf /backup/uptime-kuma-backup.tar.gz -C /data .
```

Conserver l’archive hors du dépôt Git. Restauration : arrêter `uptime-kuma`, remonter l’archive dans un volume neuf, redémarrer.

---

## 15. Limites de la supervision sur le PC hôte

Uptime Kuma est un conteneur sur le même laptop que l’API et le runner. C’est pratique pour le cours, mais ce n’est pas une supervision externe :

- **Même point de panne** : si le laptop s’éteint, dort, redémarre, perd le Wi-Fi, ou si Docker Desktop s’arrête, Uptime Kuma s’arrête aussi. Aucune alerte n’est envoyée et aucun historique n’est produit pendant ce temps.
- **Pas de vue externe** : un moniteur lancé depuis le laptop ne distingue pas « le service est down » de « le laptop n’a plus Internet ». Les moniteurs API publique et Vercel dépendent de la connectivité du laptop.
- **Tailscale Funnel** : le moniteur public dépend du client Tailscale, du DNS et du Funnel sur le laptop. Si Tailscale tombe, le moniteur passe rouge même si l’API interne est saine.
- **Dashboard localhost** : `127.0.0.1:3001` n’est volontairement pas accessible aux autres machines. Pour le montrer en soutenance, projeter le laptop ou ouvrir un tunnel SSH ; ne pas exposer 3001 publiquement.
- **Intervalle de 60 s** : une panne plus courte qu’un intervalle peut passer inaperçue. Les retries réduisent les faux positifs mais ajoutent du délai avant l’incident.
- **Volume unique** : la base SQLite est un seul volume Docker. Un disque perdu ou un `docker compose down -v` efface l’historique. Sauvegarder régulièrement.
- **Healthcheck Docker** : il vérifie seulement que le port 3001 écoute, pas que l’application Uptime Kuma ou les moniteurs fonctionnent. La supervision réelle est celle des trois moniteurs.
- **Notifications non configurées** : par défaut, personne n’est prévenu hors dashboard. Ajouter un canal de notification pour un usage réel.
- **Dependabot n’est pas une supervision** : il surveille les dépendances et les vulnérabilités connues, pas la disponibilité. Les alertes de sécurité dépendent de la GitHub Advisory Database et du Dependency graph.
- **Limite de la démo** : pour une disponibilité prouvée de l’extérieur, utiliser un service de supervision externe (UptimeRobot, Better Stack, etc.) ou un moniteur hors laptop. Ce n’est pas dans le périmètre actuel.

---

## 16. Commandes, URLs et étapes manuelles restantes

### Commandes utiles

```powershell
# Tout démarrer (API + Uptime Kuma)
docker compose up -d --build

# Démarrer uniquement la supervision
docker compose up -d uptime-kuma

# État et santé
docker compose ps
docker compose logs -f uptime-kuma
curl http://localhost:1528/api/health

# Test API publique et frontend
curl https://desktop-d4s3nko.tail7f42f1.ts.net/api/health
curl -I https://myailab.vercel.app

# Arrêt (le volume Uptime Kuma est conservé)
docker compose down

# Validation des configurations
docker compose config --quiet
python -c "import yaml; yaml.safe_load(open('.github/dependabot.yml', encoding='utf-8')); print('dependabot.yml OK')"
```

### Étapes manuelles restantes

1. **GitHub Security** : activer Dependency graph, Dependabot alerts et Dependabot security updates dans Settings → Code security and analysis (voir section 13).
2. **Auto-merge** : vérifier qu’il reste désactivé dans Settings → General → Pull Requests et dans la protection de `main`. Exiger la CI verte et une revue.
3. **Protection de `main`** : vérifier que les checks `frontend` et `backend` sont requis.
4. **Dashboard Uptime Kuma** : ouvrir http://localhost:3001, terminer l’assistant Setup Database en choisissant SQLite, créer le compte admin, se déconnecter/reconnecter pour vérifier le login.
5. **Moniteurs** : créer les trois moniteurs du tableau de la section 14 avec intervalle 60 s et les réglages indiqués.
6. **Test d’incident** : `docker compose stop api`, attendre 60 s, vérifier le rouge, puis `docker compose start api` et vérifier le retour au vert.
7. **Notifications** (optionnel) : ajouter un canal dans Uptime Kuma et l’associer aux trois moniteurs.
8. **Sauvegarde** : exécuter la commande de backup du volume et conserver l’archive hors du dépôt.
9. **Ne pas exposer 3001** : vérifier que Tailscale Funnel pointe seulement vers 1528 et que la box ne publie pas 3001.

---

## Journal

| Date | Étape | Preuve | Auteur |
| --- | --- | --- | --- |
|  | A |  | Wajih |
|  | B |  | Adnane |
|  | C |  | Younes |
|  | D |  | Adnane |
| 2026-12-22 | E | `.github/dependabot.yml` et service `uptime-kuma` ajoutés ; compose healthy, cibles 200 ; moniteurs à créer dans le dashboard | Radouane |
|  | F |  | tous |
