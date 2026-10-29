# Plan DevOps — MyAILab

Méthode pour le cours, adaptée au dépôt tel qu’il est aujourd’hui : frontend React + Vite, API Express 5 (Node 20), Postgres, médias Cloudinary. Aucun Dockerfile et aucun workflow CI n’existent encore. L’endpoint `GET /api/health` et le lint frontend (`oxlint`) sont les deux points d’appui déjà en place. Le frontend appelle déjà `/api` en chemin relatif quand `VITE_API_URL` est vide (`frontend/src/config/env.js`), donc un reverse proxy sur le laptop suffit pour la démo.

Équipe : **Wajih**, **Younes**, **Adnanae**, **Radouane**.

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
| **Adnanae** | Laptop VPS, puis livraison | Dockerfiles, Compose, mode manuel, puis GHCR et le job de déploiement |
| **Radouane** | Qualité sur le pipeline | Gitleaks, Trivy, Uptime Kuma, `pg_dump` |

La personne dont le laptop sert de VPS le laisse allumé, branché, et connecté au Wi-Fi de la salle le jour de la démo. Adnanae possède les fichiers Docker ; l’hôte physique exécute les commandes sur la machine.

---

## 3. Deux temps

### Temps 1 — VPS temporaire (Docker sur le laptop)

Le laptop remplace le serveur. Docker Desktop (moteur WSL2) fait tourner les conteneurs de l’application. La base reste Neon : le conteneur lit `backend/.env.local` et n’embarque pas de Postgres. Le mode développement (`npm run dev`, ports 5173 et 3000) reste utilisé pour coder. Le mode VPS est un autre lancement : il n’utilise pas Vite.

| Service | Image | Publié sur le laptop |
| --- | --- | --- |
| `proxy` | Caddy | **hôte 127.0.0.1:1528 → conteneur 80** |
| `web` | build Vite servi par nginx | non, réseau Docker seulement |
| `api` | Node 20 | **aujourd’hui : hôte 127.0.0.1:1528 → conteneur 3000** ; ensuite, réseau Docker seulement, derrière Caddy |
| `tunnel` | cloudflared | rien : connexion sortante vers Cloudflare |

Caddy envoie `/` vers `web` et `/api` vers `api`. Le navigateur parle à une seule origine, donc `VITE_API_URL` reste vide au build. Aucune IP n’est écrite dans le frontend.

Le port **1528** est lié à `127.0.0.1` seulement (`127.0.0.1:1528:80`). Il sert à la personne devant le laptop (`http://localhost:1528`). Il n’est pas ouvert sur le Wi-Fi. Le port 80 de Windows reste libre, ainsi que 5173 et 3000 pour `npm run dev`.

L’adresse publique ne contient pas d’IP. Le conteneur `tunnel` appelle Cloudflare en sortie et pointe vers `http://proxy:80` sur le réseau Docker. Cloudflare donne un nom HTTPS. Le laptop peut changer de Wi-Fi, de box ou d’adresse DHCP : le nom continue de marcher tant que le conteneur tourne et que le laptop a Internet. Aucun port n’est ouvert sur la box.

Deux façons d’obtenir ce nom :

1. **Sans compte** — quick tunnel. Au démarrage, les logs affichent `https://<mots-aléatoires>.trycloudflare.com`. Cette URL est celle qu’on envoie à la classe. Elle change à chaque `docker compose up`. On la relit avec `docker compose logs tunnel`.
2. **Lien stable** — tunnel nommé, compte Cloudflare gratuit, et un nom de domaine déjà possédé par le groupe. Le jeton `TUNNEL_TOKEN` reste dans `C:\myailab-vps\.env`. L’URL fixe (`https://myailab.exemple.com`) est la même à la maison et en salle. Sans domaine à soi, on reste sur le quick tunnel : le lien change, l’IP n’apparaît toujours pas.

Démarrage manuel de ce temps :

```powershell
docker compose up -d --build
curl http://localhost:1528/api/health
```

Arrêt : `docker compose down`. Les données restent sur Neon. Rien à effacer sur le laptop.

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
| Moteur du VPS | Docker Desktop + Compose | Gratuit / open source | Adnanae |
| Proxy du VPS | Caddy | Open source | Adnanae |
| Base | Neon, déjà en place, via `DATABASE_URL` | Offre gratuite | déjà branchée |
| Adresse publique, sans IP | cloudflared, dans Compose | Open source | Adnanae |
| CI | GitHub Actions, runner hébergé par GitHub | Quota gratuit | Younes |
| Registre | GHCR | Gratuit avec GitHub | Adnanae |
| CD | GitHub Actions, runner self-hosted sur le laptop | Gratuit | Adnanae |
| Lint | oxlint, déjà dans le frontend | Open source | Younes |
| Secrets dans Git | Gitleaks | Open source | Radouane |
| Failles des images | Trivy | Open source | Radouane |
| Dépendances | Dependabot | Gratuit | Radouane |
| Sonde | Uptime Kuma, conteneur sur le laptop, port 3001 | Open source | Radouane |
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
│ Uptime Kuma :3001 → sonde /api/health    │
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

### CD — merge sur `main` (Adnanae, scans par Radouane)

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

---

## 7. Règles Git (Wajih)

- `main` protégée : pull request, 1 approbation, CI verte, pas de push direct. La protection se pose au début du temps 2, quand le workflow existe. Au temps 1, les branches et les pull requests sont déjà utilisées, sans blocage CI.
- Branches : `feat/<sujet>`, `fix/<sujet>`, `devops/<sujet>`.
- `.env`, `.env.local`, `.env.production` restent ignorés. Seuls les `.env.example` sont versionnés, valeurs vides.
- Le `.env` du VPS et le jeton d’enregistrement du runner ne sont pas commités.

---

## 8. Secrets (Radouane)

| Secret | Où il vit | Absent de |
| --- | --- | --- |
| `DATABASE_URL` Neon, clés Cloudinary, clés NVIDIA | `backend/.env.local` sur le laptop, passé au conteneur par `env_file` | Git, image Docker, logs de CI, captures |
| Jeton d’enregistrement du runner | Saisi une fois à l’installation, puis révoqué dans GitHub | Dépôt |
| `GITHUB_TOKEN` | Injecté par Actions dans les jobs package et deploy | Fichier du dépôt |

Il n’y a pas de clé SSH de déploiement : le runner sort vers GitHub, GitHub n’entre pas dans le laptop.

---

## 9. Plan de travail

### Étape A — Cadrage (Wajih)

Dépôt partagé aux quatre comptes. Modèle de pull request. Ce fichier est la référence.

**Preuve :** lien du dépôt et capture du modèle de PR.

### Étape B — Le laptop est le VPS (Adnanae) — d’abord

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

### Étape D — CD vers le laptop (Adnanae)

- Workflow `deploy.yml` sur `main` seulement.
- Images `ghcr.io/<org>/myailab-api` et `myailab-web`, tag = SHA.
- Runner self-hosted installé comme service Windows, labels `self-hosted`.
- Le job deploy utilise le `.env` fixe, ne rebuild pas, vérifie `/api/health`.

**Preuve :** merge d’un commit cosmétique. Le workflow package est vert sur GitHub. Sans toucher au clavier du laptop, `docker compose ps` montre le nouveau SHA, et l’URL du tunnel sert le nouveau commit.

### Étape E — Garde-fous (Radouane)

- Gitleaks dans `ci.yml`.
- Trivy dans le job package, rapport en artifact.
- Dependabot hebdomadaire sur `frontend/` et `backend/`.
- Uptime Kuma en conteneur, sonde `http://proxy/api/health` toutes les 60 s, interface sur le port 3001 du laptop (non exposée au Wi-Fi, ou exposée seulement le jour de la démo).
**Preuve :** artifact Trivy, Uptime Kuma passe au rouge si on stoppe le conteneur `api` deux minutes, et `/api/health` affiche la base Neon.

### Étape F — Soutenance

1. Le laptop est branché, Docker est up, la classe a l’URL HTTPS du tunnel (pas une IP).
2. Wajih ouvre une petite pull request.
3. Younes montre la CI verte sur le runner GitHub.
4. Adnanae merge. Personne ne lance Compose à la main. Le runner du laptop redéploie. On recharge la page.
5. Radouane montre Uptime Kuma et le rapport Trivy.
6. Question à tenir : `DATABASE_URL` est dans `backend/.env.local`, absent du dépôt et de l’image (Gitleaks vert + `.gitignore` + `.dockerignore`).

---

## 10. Rituels

| Quand | Durée | Contenu |
| --- | --- | --- |
| Début de séance | 10 min | L’URL du tunnel répond-elle ? Quelle PR est ouverte ? |
| Revue | au fil de l’eau | L’auteur n’approuve pas sa PR. Docker → Adnanae. Workflow → Younes |
| Fin d’étape | 15 min | Une ligne dans le journal |

---

## 11. Critères de réussite

1. Les quatre comptes ont commité au moins une fois.
2. Depuis un téléphone hors du Wi-Fi du laptop, l’URL HTTPS du tunnel affiche l’app et `/api/health` répond, sans `npm run dev` et sans IP dans le lien.
3. `main` refuse le push direct et exige la CI verte.
4. Une pull request exécute lint, check et build sur un runner GitHub, pas sur le laptop.
5. Un merge sur `main` met à jour l’URL du tunnel via le runner self-hosted, images tirées de GHCR, tag = SHA.
6. Gitleaks est vert, un rapport Trivy existe, Uptime Kuma surveille la santé, et `/api/health` répond avec la base Neon.

Le critère 2 est le seuil du temps 1. Les critères 3 à 6 sont le seuil du temps 2. La soutenance vise les six.

---

## 12. Hors du périmètre

- Pas de VM payante ou gratuite, pas de Kubernetes, pas d’ouverture de ports sur la box Internet.
- Pas de refonte produit dans les tâches DevOps.
- La CI ne génère pas d’image et n’appelle pas NVIDIA ni Cloudinary.
- Le laptop n’est pas un serveur permanent : après le cours, `docker compose down` et désinstallation du runner rendent la machine à un usage normal. Les backups `.sql` restent dans `C:\myailab-vps\backups\`.

---

## Journal

| Date | Étape | Preuve | Auteur |
| --- | --- | --- | --- |
|  | A |  | Wajih |
|  | B |  | Adnanae |
|  | C |  | Younes |
|  | D |  | Adnanae |
|  | E |  | Radouane |
|  | F |  | tous |
