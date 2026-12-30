# Guide Complet & Soutenance — OliveSmart [OLV-5]

Ce document explique **toute l'application OliveSmart [OLV-5]** de A à Z : son objectif métier, l'architecture des microservices, le rôle exact de chaque technologie (PostGIS, JWT RS256, RabbitMQ, XGBoost, Split Conformal 90 %, SHAP), **où se trouve le code de chaque partie**, les **limites et avantages** du modèle ML, ainsi qu'un **scénario complet réel (End-to-End)** montrant **qui intervient en premier**, **qui continue** et **comment tester toutes les fonctionnalités** dans l'interface web.

---

## 1. C'est quoi OliveSmart [OLV-5] ?

**OliveSmart** est une plateforme de gestion agricole oléicole qui couvre **3 processus métier (BPMN)** complémentaires :

1. **P1 — Gestion parcellaire & Récoltes** :
   - Gérer les exploitations agricoles et leurs parcelles géolocalisées (polygones PostGIS).
   - Déclarer les quantités récoltées sur le terrain, contrôler automatiquement la plausibilité du rendement (kg/ha) et faire valider ou rejeter la récolte par un agronome.
2. **P2 — Prévision du rendement par Machine Learning (asynchrone)** :
   - Importer les données climatiques et historiques (`dataset_10pays.csv`, NASA POWER, FAOSTAT).
   - Entraîner un modèle **XGBoost** qui estime le rendement national avec un **intervalle de confiance conforme à 90 %** et une **explication SHAP** des facteurs climatiques.
3. **P3 — Planification logistique & Détection d'écarts** :
   - Générer 3 scénarios de récolte (**Prudent**, **Médian**, **Optimiste**) calculant le volume total (kg), le nombre d'ouvriers nécessaires et la durée en jours.
   - Comparer automatiquement chaque récolte réelle validée (P1) à la prévision (P2) : si l'écart dépasse **15 %**, une alerte est générée dans le centre de notifications.

> **Point crucial à toujours rappeler en soutenance** :  
> Les prévisions produites par le modèle ML sont des **estimations à l'échelle nationale** (basées sur les rendements FAOSTAT par pays), et **pas une mesure propre à la parcelle**.

---

## 2. Architecture globale & Microservices

L'application suit une architecture **microservices événementielle** (Database-per-Service + Event-Driven via RabbitMQ) :

```text
Navigateur (http://localhost:3000)
   │
   ▼
[ Frontend Next.js 15 / React 19 / Leaflet ]
   ├──► farm-harvest-service      (:18081 -> :8081)  [Spring Boot 3.4 + PostGIS]
   ├──► data-feature-service      (:8082)            [Spring Boot 3.4 + PostgreSQL]
   ├──► forecast-planning-service (:8083)            [Spring Boot 3.4 + PostgreSQL]
   └──► yield-ml-worker           (:8090)            [Python FastAPI + XGBoost + SHAP]
            ▲
            │  Événements asynchrones (Topic Exchange: olive.events + DLQ)
            ▼
       [ RabbitMQ :5672 / UI :15672 ]
       [ PostgreSQL 16 + PostGIS 3.4 :5432 (3 bases isolées) ]
```

### Tableau récapitulatif des composants

| Composant | Port hôte | Base / Stockage | Rôle principal |
|---|---|---|---|
| `frontend` | `3000` | `localStorage` (JWT) | Interface utilisateur Next.js 15, carte Leaflet, graphiques Conformal/SHAP |
| `farm-harvest-service` | `18081` | `farm_harvest_db` (PostGIS) | Authentification JWT RS256, exploitations, parcelles géospatiales, récoltes P1 |
| `data-feature-service` | `8082` | `data_feature_db` | Import CSV, sync NASA POWER & FAOSTAT, réplica des parcelles, construction des features anti-fuite |
| `yield-ml-worker` | `8090` | Volume `/app/models` (`xgb_model.json`, `model_meta.json`) | Entraînement XGBoost, Split Conformal 90 %, calcul SHAP, consommation `forecast.requested` |
| `forecast-planning-service` | `8083` | `forecast_planning_db` | Orchestration prévisions P2 (`202 Accepted`), scénarios P3, alertes d'écart `> 15 %` |
| `postgres` | `5432` | 3 bases séparées | Stockage isolé par service (`farm_harvest_db`, `data_feature_db`, `forecast_planning_db`) |
| `rabbitmq` | `5672` / `15672` | Broker durable | Échange `olive.events` + file d'erreurs `olive.dlq` |

---

## 3. Technologies clés expliquées & Localisation du code

### 3.1 C'est quoi PostGIS et où est son code ?
**PostGIS** est une extension spatiale de PostgreSQL qui permet de stocker et manipuler des **objets géométriques** (points, lignes, polygones) directement en base de données, avec un système de coordonnées GPS standard (**SRID 4326 / WGS 84**, c'est-à-dire latitude/longitude).

**Pourquoi on l'utilise dans OliveSmart ?**
- Une parcelle agricole n'est pas qu'un nom et une surface : elle possède un **contour géographique** (`GEOMETRY(Polygon, 4326)`).
- Lorsqu'on crée ou modifie une parcelle avec son polygone GeoJSON, le backend convertit ce GeoJSON en objet géométrique JTS (`org.locationtech.jts.geom.Polygon`) et calcule automatiquement son **centroïde** (`centroidLat`, `centroidLon`).
- Ce centroïde est ensuite envoyé par RabbitMQ à `data-feature-service` pour interroger l'API météo satellite **NASA POWER** exactement aux coordonnées GPS de la parcelle.

**Où se trouve le code PostGIS ?**
- Activation de l'extension : `infra/postgres/init-databases.sql` (`CREATE EXTENSION IF NOT EXISTS postgis;`)
- Table `parcels` avec colonne `geometry GEOMETRY(Polygon, 4326)` : `services/farm-harvest-service/src/main/resources/db/migration/V1__init_farm_harvest.sql`
- Entité JPA avec géométrie JTS : `services/farm-harvest-service/src/main/java/ma/olivesmart/farmharvest/domain/Parcel.java`
- Conversion GeoJSON ↔ JTS `Polygon` : `services/farm-harvest-service/src/main/java/ma/olivesmart/farmharvest/service/GeoJsonMapper.java`
- Calcul du centroïde et publication événement : `services/farm-harvest-service/src/main/java/ma/olivesmart/farmharvest/service/ParcelService.java`
- Affichage et dessin sur carte côté Frontend : `frontend/src/components/map/ParcelMap.tsx` et `frontend/src/components/map/PolygonPickerMap.tsx`

---

### 3.2 Comment fonctionne la sécurité (JWT RS256 & Contrôle par parcelle) ?
Au lieu d'un serveur d'authentification lourd (comme Keycloak), le projet utilise une **paire de clés asymétriques RSA 2048 bits** (`keys/private.pem` et `keys/public.pem`) :
- **Seul `farm-harvest-service`** possède `private.pem` pour **signer** les tokens JWT lors du `POST /api/auth/login`.
- **Tous les autres services** (`data-feature-service`, `forecast-planning-service`, `yield-ml-worker`) n'ont que `public.pem` pour **vérifier** l'authenticité du token localement sans appel réseau.
- Le JWT contient le rôle (`AGRICULTEUR`, `AGRONOME`, `DATA_SCIENTIST`, `ADMIN`) et la liste **`parcel_ids`** :
  - Pour un `AGRICULTEUR`, `parcel_ids` contient uniquement les UUIDs de ses parcelles. S'il tente d'accéder à une autre parcelle, le service renvoie **`403 Forbidden`**.
  - Pour `AGRONOME`, `DATA_SCIENTIST` et `ADMIN`, `parcel_ids` vaut `["*"]`.

**Où se trouve le code de sécurité ?**
- `farm-harvest-service` : `services/farm-harvest-service/src/main/java/ma/olivesmart/farmharvest/security/` et `service/AuthService.java`
- `data-feature-service` : `services/data-feature-service/src/main/java/ma/olivesmart/datafeature/security/`
- `forecast-planning-service` : `services/forecast-planning-service/src/main/java/ma/olivesmart/forecastplanning/security/`
- `yield-ml-worker` : `services/yield-ml-worker/app/auth.py`
- Frontend : `frontend/src/context/AuthContext.tsx` et `frontend/src/lib/api.ts`

---

### 3.3 Comment fonctionne RabbitMQ (Asynchronisme, Découplage & DLQ) ?
Les microservices communiquent via l'exchange `olive.events` (type `topic`) :

1. `parcel.created` / `parcel.updated` :
   - Émis par `farm-harvest-service` → consommé par `data-feature-service` pour maintenir sa table locale `parcel_replicas` (principe CQRS / réplication asynchrone).
2. `harvest.validated` :
   - Émis par `farm-harvest-service` (quand un agronome valide une récolte) → consommé par `data-feature-service` (historique) ET par `forecast-planning-service` (vérifie si l'écart entre le rendement réel et la prévision dépasse **15 %** ; si oui, crée une alerte idempotente).
3. `forecast.requested` → `forecast.completed` :
   - Quand un utilisateur demande une prévision (`POST /api/yield-forecasts`), `forecast-planning-service` récupère les features sans fuite auprès de `data-feature-service`, enregistre la prévision au statut `EN_ATTENTE`, renvoie immédiatement **`202 Accepted`**, et publie `forecast.requested`.
   - `yield-ml-worker` consomme `forecast.requested`, exécute XGBoost + Conformal + SHAP, et publie `forecast.completed`.
   - `forecast-planning-service` consomme `forecast.completed`, passe la prévision à `TERMINE` et crée une notification.
- **Résilience (DLQ)** : En cas de message corrompu ou d'erreur non récupérable, les files routent vers `olive.dlq` (*Dead Letter Queue*).
- **Idempotence** : `notifications` utilise une clé unique `idempotency_key` pour qu'un événement reçu deux fois ne crée jamais de doublon d'alerte.

**Où se trouve le code RabbitMQ ?**
- `farm-harvest-service/src/main/java/ma/olivesmart/farmharvest/messaging/`
- `data-feature-service/src/main/java/ma/olivesmart/datafeature/messaging/`
- `forecast-planning-service/src/main/java/ma/olivesmart/forecastplanning/messaging/`
- `services/yield-ml-worker/app/consumer.py`

---

### 3.4 Détail complet des 4 services Backend (Où trouver quoi ?)

1. **`farm-harvest-service`** (`services/farm-harvest-service/src/main/java/ma/olivesmart/farmharvest/`)
   - `web/AuthController.java` : `/api/auth/login`, `/api/auth/register`
   - `web/FarmController.java` : `/api/farms`
   - `web/ParcelController.java` : `/api/parcels`
   - `web/HarvestController.java` : `/api/harvests` + `/{id}/validate`
   - `service/HarvestService.java` : calcul `yieldKgHa = quantityKg / areaHa` et règle de plausibilité (`< 200` ou `> 15000` → `ANOMALIE` ; `[200, 500[` ou `]10000, 15000]` → `AVERTISSEMENT` ; `[500, 10000]` → `OK`).

2. **`data-feature-service`** (`services/data-feature-service/src/main/java/ma/olivesmart/datafeature/`)
   - `web/DataController.java` : `/api/data/import-csv`, `/sync/nasa-power`, `/sync/faostat`, `/jobs`, `/training-dataset`
   - `web/FeatureSetController.java` : `/api/feature-sets`
   - `service/DatasetCsvPipeline.java` : lecture de `data/raw/dataset_10pays.csv` sans modifier le CSV brut, réalignement Maroc (`recolte == annee_fao`).
   - `service/NasaPowerClient.java` & `FaostatClient.java` : clients HTTP externes (renvoient `502` si API externe indisponible).
   - `service/FeatureEngineeringService.java` : filtre temporel strict `< forecastDate` (anti-fuite).

3. **`yield-ml-worker`** (`services/yield-ml-worker/app/`)
   - `main.py` : API FastAPI (`/health`, `POST /ml/train`, `GET /ml/metrics`).
   - `ml_pipeline.py` : entraînement XGBoost, Split Conformal 90 %, SHAP `TreeExplainer`, calcul métriques vs baseline `y1`.
   - `consumer.py` : écoute RabbitMQ `forecast.requested` et publie `forecast.completed`.

4. **`forecast-planning-service`** (`services/forecast-planning-service/src/main/java/ma/olivesmart/forecastplanning/`)
   - `web/ForecastController.java` : `POST/GET /api/yield-forecasts`
   - `web/PlanController.java` : `POST /api/plans/generate`, `GET /api/plans/{campaignYear}`
   - `web/NotificationController.java` : `GET /api/notifications`, `PATCH /{id}/read`
   - `service/HarvestPlanningService.java` : calcul des 3 scénarios (`estimatedWorkers = ceil(estimatedKg / 800)`, `estimatedDays = ceil(estimatedKg / (estimatedWorkers * 80))`) et détection d'écart `> 15 %`.

---

## 4. Le Modèle Machine Learning en détail

### 4.1 Données utilisées
- **Source principale** : `data/raw/dataset_10pays.csv` (3 960 lignes × 18 colonnes : 10 pays méditerranéens × 33 campagnes × 12 mois).
- **Agrégation** : regroupement par campagne `(pays, recolte)` avec fenêtre climatique allant de **novembre `N-1`** à **octobre `N`**.
- **Correction Maroc** : dans le CSV brut, les années Maroc avaient un décalage ; le pipeline réaligne `recolte == annee_fao` en mémoire (sans toucher au CSV brut). Après exclusion des campagnes sans `y1` ou `y2` réels, **309 campagnes valides** sont conservées.
- **Seuil minimal d'entraînement** : `>= 50` lignes valides (sinon HTTP `422 Unprocessable Entity`).

### 4.2 Features acceptées vs Features exclues

**Features acceptées (10 variables + encodage `pays`)** :
1. `t2m_mean` : température moyenne à 2 m (°C)
2. `t2m_max_mean` : moyenne des températures maximales (°C)
3. `t2m_min_mean` : moyenne des températures minimales (°C)
4. `pluie_total_mm` : cumul de précipitations (mm)
5. `rh2m_mean` : humidité relative moyenne (%)
6. `rayonnement_mean` : rayonnement solaire moyen
7. `y1_kg_ha` : rendement national de la campagne `N-1` (FAOSTAT)
8. `y2_kg_ha` : rendement national de la campagne `N-2` (FAOSTAT)
9. `horizon_months` : horizon de prévision (`6`, `3` ou `1` mois)
10. `pays` : encodé en variables binaires (*one-hot encoding*)

**Features explicitement EXCLUES (et pourquoi)** :
- `NDVI`, `jours_froids`, `jours_30`, `jours_35` : exclues du périmètre retenu pour homogénéiser avec les variables disponibles en temps réel sur NASA POWER.
- `annee_fao` : exclue pour éviter toute fuite d'information temporelle (le modèle ne doit pas « mémoriser » l'année).

### 4.3 Garantie Anti-Fuite Temporelle (*Data Leakage*)
Les dates de prévision sont figées par horizon pour une campagne `N` :
- **Horizon `6` mois** → `1er mai N`
- **Horizon `3` mois** → `1er août N`
- **Horizon `1` mois** → `1er octobre N`

Lors de l'inférence, `FeatureEngineeringService` n'agrège **que** les mois compris entre `novembre N-1` et **strictement `< forecastDate`**. Aucune donnée météo future ne peut fuiter dans la prévision.

### 4.4 Découpage temporel, Split Conformal 90 % et SHAP
- **Découpage temporel strict (sans mélange aléatoire)** :
  - **Train** : `campaign_year <= 2012`
  - **Calibration** : `2013 <= campaign_year <= 2017`
  - **Test** : `campaign_year > 2017`
- **Modèle** : `XGBRegressor` (200 arbres, profondeur max 4, learning rate 0.05).
- **Split Conformal Prediction (90 %)** :
  - On calcule les résidus $|y_i - \hat{y}_i|$ sur l'ensemble de **calibration**.
  - On prend le quantile fini $q_{0.90}$ (rang $\lceil (n+1) \cdot 0.90 \rceil$).
  - L'intervalle prédit pour toute nouvelle requête est $[\max(0, \hat{y} - q_{0.90}),\; \hat{y} + q_{0.90}]$.
- **SHAP (`TreeExplainer`)** : mesure la contribution exacte (positive ou négative, en kg/ha) de chaque feature sur la prévision finale.

### 4.5 Avantages et Limites honnêtes (à assumer devant le jury !)

**Avantages :**
- Architecture microservices propre, découplée (Java pour le métier/transactions, Python pour le ML) et résiliente (RabbitMQ + DLQ + idempotence).
- **Zéro fuite temporelle** grâce au split par année et au filtrage `< forecastDate`.
- **Incertitude quantifiée** (Split Conformal 90 % sans hypothèse gaussienne) permettant de dimensionner 3 scénarios P3 réalistes.
- **Explicabilité** via SHAP + comparaison transparente face à une baseline simple (`y1`, rendement de l'année précédente).

**Limites :**
1. **Échelle nationale uniquement** : `y1`, `y2` et la cible `yield_kg_ha` proviennent des statistiques nationales FAOSTAT, pas de mesures parcellaires réelles.
2. **Disponibilité de `y1` à l'horizon 6 mois** : au 1er mai de l'année `N`, le rendement officiel FAOSTAT de l'année `N-1` (`y1`) peut ne pas encore être publié.
3. **Correction Maroc non confirmée par API** : l'API externe FAOSTAT QCL est instable/inaccessible (`521`/`401`), donc le réalignement Maroc repose sur l'analyse du CSV local.
4. **Absence d'images satellites (NDVI / Sentinel-2)** dans cette version simplifiée.

---

## 5. Comment utiliser l'application : Scénario complet End-to-End

Voici **l'ordre exact des rôles et des actions** à suivre sur `http://localhost:3000` pour tester **100 % des fonctionnalités** de l'application du début à la fin.

### Comptes de démonstration disponibles (remplissage en 1 clic sur `/login`)
- `admin1` / `admin123` (`ADMIN`)
- `agronomist1` / `agro123` (`AGRONOME`)
- `ds1` / `ds123` (`DATA_SCIENTIST`)
- `farmer1` / `farmer123` (`AGRICULTEUR`)

---

### Étape 1 — Préparer le terrain : Exploitation & Parcelle (`AGRONOME` ou `ADMIN`)
**Qui intervient ?** `agronomist1` (ou `admin1`).
1. Ouvrir `http://localhost:3000/login`, cliquer sur **`agronomist1`**, puis **Se connecter**.
2. Sur le **Tableau de bord (`/`)**, cliquer sur **« + Nouvelle exploitation »** :
   - Nom : `Domaine Al Haouz`
   - Région : `Marrakech-Safi`
   - Valider → l'exploitation est créée via `POST /api/farms`.
3. Cliquer sur **« + Nouvelle parcelle »** :
   - Exploitation : `Domaine Al Haouz`
   - Nom : `Parcelle Nord`
   - Variété : `Picholine Marocaine`
   - Irrigation : `Goutte-à-goutte`
   - Surface : `3.5` ha, Arbres : `450`
   - Sur la carte interactive, cliquer sur **« Carré démo (Marrakech) »** (ou cliquer 3-4 points sur la carte) → Valider.
4. **Résultat** : La parcelle apparaît sur la carte Leaflet et dans le tableau (`POST /api/parcels` + événement `parcel.created` envoyé à `data-feature-service`).
   - *Astuce* : Vous pouvez aussi tester le bouton **« Modifier »** sur la ligne de la parcelle (`PUT /api/parcels/{id}`).

---

### Étape 2 — (Optionnel) Créer un utilisateur et lui assigner la parcelle (`ADMIN`)
**Qui intervient ?** `admin1`.
1. Se déconnecter et se connecter avec **`admin1`**.
2. Aller dans l'onglet **Admin (`/admin`)**.
3. Créer un nouvel agriculteur (ex. `farmer2`, `farmer2@olivesmart.ma`, mot de passe `farmer123`, rôle `AGRICULTEUR`), cocher **`Parcelle Nord`**, puis cliquer sur **« Créer le compte »** (`POST /api/auth/register`).
4. *Vérification sécurité* : si vous vous connectez avec `farmer2`, il ne verra **que** `Parcelle Nord` (toute tentative sur une autre parcelle retourne `403`).

---

### Étape 3 — Importer les données et entraîner le modèle XGBoost (`DATA_SCIENTIST`)
**Qui intervient ?** `ds1` (ou `admin1`).
1. Se connecter avec **`ds1`**.
2. Aller dans **Données & ML (`/data`)** :
   - **Étape 1 (CSV)** : Cliquer sur **« Importer CSV serveur »** (`POST /api/data/import-csv`). Vous obtenez le résumé : 309 campagnes valides stockées.
   - **Étape 2b (NASA POWER)** : Sélectionner `Parcelle Nord`, dates `2020-11-01` → `2021-10-31`, cliquer sur **« Synchroniser NASA POWER »** (nécessite un accès internet pour contacter la NASA).
   - **Étape 3 (Entraînement ML)** : Cliquer sur **« Lancer l'entraînement »** (`POST /ml/train`).
3. **Résultat** :
   - Le badge en haut passe à **« ML Worker : Modèle prêt »**.
   - Les métriques s'affichent (MAE, RMSE, R², Couverture réelle 90 %, comparaison Baseline `y1`).
   - Le tableau **Historique des jobs d'ingestion** (`GET /api/data/jobs`) trace toutes les exécutions.

---

### Étape 4 — Lancer une prévision de rendement P2 (`AGRICULTEUR` ou `AGRONOME`)
**Qui intervient ?** `agronomist1` (ou `farmer2` sur sa parcelle).
1. Aller dans **Prévisions (P2) (`/forecasts`)**.
2. Remplir le formulaire :
   - Parcelle : `Parcelle Nord`
   - Campagne : `2021`
   - Horizon : `6 mois (1er mai)`
   - Pays : `Morocco`
3. Cliquer sur **« Lancer la prévision »** (`POST /api/yield-forecasts` → `202 Accepted`).
4. **Résultat** :
   - La carte passe brièvement par `En attente` (calcul asynchrone via RabbitMQ), puis passe automatiquement à **`Terminé`**.
   - Vous voyez :
     - Le bandeau obligatoire d'estimation nationale.
     - La barre visuelle de l'**Intervalle conforme à 90 %** face à la **Baseline `y1`**.
     - Le graphique **SHAP** montrant les variables météo qui augmentent ou diminuent le rendement.
   - Une notification de prévision terminée apparaît dans la **Navbar** (pastille rouge sur **Alertes**).

---

### Étape 5 — Générer les scénarios de planification P3 (`AGRONOME`)
**Qui intervient ?** `agronomist1` (ou `admin1`).
1. Directement depuis la carte de prévision terminée sur `/forecasts`, cliquer sur **« Planifier la campagne (P3) → »** (ou aller sur `/planning`).
2. La prévision de `Parcelle Nord (2021)` est pré-sélectionnée. Cliquer sur **« Générer les scénarios »** (`POST /api/plans/generate`).
3. **Résultat** :
   - 3 cartes comparatives s'affichent : **PRUDENT** (borne basse IC 90 %), **MEDIAN** (mis en avant, prévision XGBoost), **OPTIMISTE** (borne haute IC 90 %).
   - Chaque scénario affiche le volume total (kg et tonnes), le nombre d'ouvriers requis et la durée estimée en jours.

---

### Étape 6 — Déclarer une récolte P1, Valider et Déclencher l'alerte d'écart P3 (`AGRICULTEUR` → `AGRONOME`)
**Qui intervient ?** D'abord `farmer2` (ou `agronomist1`) pour déclarer, puis `agronomist1` pour valider.
1. Aller dans **Récoltes (P1) (`/harvests`)**.
2. Déclarer une récolte sur `Parcelle Nord` pour la campagne **`2021`** (la même campagne que la prévision P2 !), date `2021-11-15`, avec une quantité volontairement très haute ou très basse pour provoquer un écart `> 15 %` par rapport à la prévision (ex. `25000` kg sur `3.5` ha = `7 142,9` kg/ha → badge **Conforme**).
3. Cliquer sur **« Déclarer »** (`POST /api/harvests`). Statut : **`En attente`**.
4. Connecté en tant que **`agronomist1`**, cliquer sur **« Valider »** sur la ligne de cette récolte :
   - Saisir un commentaire dans la modale : `"Récolte pesée et validée au domaine."`
   - Confirmer (`PATCH /api/harvests/{id}/validate`).
5. **Résultat End-to-End** :
   - La récolte passe au statut **`Validée`**.
   - `farm-harvest-service` publie `harvest.validated` sur RabbitMQ.
   - `forecast-planning-service` compare le rendement réel (`7 142,9` kg/ha) à la prévision `2021`. L'écart étant supérieur à `15 %`, il crée automatiquement une **alerte d'écart** !
   - Aller dans **Alertes (`/notifications`)** : l'alerte apparaît en non lue ; vous pouvez la marquer comme lue (`PATCH /api/notifications/{id}/read`).

---

## 6. Observabilité et test de charge (Prometheus, Grafana, JMeter)

Cette stack permet de vérifier l'état des services et d'observer leur activité pendant un test. Elle ne constitue pas, à elle seule, une mesure de capacité en production.

### 6.1 Collecte des métriques avec Prometheus

Prometheus est configuré dans `infra/prometheus/prometheus.yml` avec une collecte toutes les **15 secondes**. Il interroge les quatre cibles sur le réseau Docker Compose :

| Cible | Endpoint de métriques |
|---|---|
| `farm-harvest-service:8081` | `/actuator/prometheus` |
| `data-feature-service:8082` | `/actuator/prometheus` |
| `forecast-planning-service:8083` | `/actuator/prometheus` |
| `yield-ml-worker:8090` | `/metrics` |

Les services Spring Boot exposent Actuator et Micrometer Prometheus. L'endpoint `/metrics` du worker FastAPI est fourni par `prometheus-fastapi-instrumentator`. Il ne faut pas confondre cet endpoint technique de métriques avec `GET /ml/metrics`, qui renvoie les résultats du modèle entraîné et nécessite un JWT.

Lancer ou reconstruire la stack depuis PowerShell, à la racine du dépôt :

```powershell
docker compose up -d --build
docker compose ps
```

Vérifier ensuite les états de scrape réellement observés :

```powershell
$targets = (Invoke-RestMethod 'http://localhost:9090/api/v1/targets?state=active').data.activeTargets
$targets | Select-Object @{Name='job'; Expression={$_.labels.job}}, health, lastError
```

Les quatre lignes doivent être `up` et `lastError` doit être vide. Si une cible est `down`, consulter les journaux du service correspondant (`docker compose logs --tail=100 <service>`) et vérifier que le service a fini de démarrer. Les noms DNS internes comme `farm-harvest-service` ne sont résolus que depuis le réseau Docker ; depuis Windows, utiliser les ports publiés.

Prometheus est disponible sur `http://localhost:9090`. Les endpoints de métriques applicatifs peuvent aussi être vérifiés depuis l'hôte :

```powershell
Invoke-WebRequest 'http://localhost:18081/actuator/prometheus'
Invoke-WebRequest 'http://localhost:8082/actuator/prometheus'
Invoke-WebRequest 'http://localhost:8083/actuator/prometheus'
Invoke-WebRequest 'http://localhost:8090/metrics'
```

### 6.2 Visualisation dans Grafana

Grafana est publié sur `http://localhost:3001`. La datasource Prometheus et le tableau de bord **« OliveSmart - Vue d'ensemble »** sont provisionnés depuis `infra/grafana/provisioning/`; le tableau de bord est défini dans `infra/grafana/dashboards/olivesmart-overview.json`.

Le tableau de bord présente cinq séries :

1. **Requêtes par seconde** : débit HTTP agrégé par service.
2. **Latence p95** : quantile 95 calculé à partir des histogrammes de durée HTTP.
3. **Erreurs HTTP 4xx + 5xx par seconde**.
4. **CPU process**.
5. **Mémoire du processus / heap JVM**.

La fenêtre initiale est de 15 minutes et le rafraîchissement de 15 secondes. Il faut générer du trafic, par exemple avec JMeter, pour alimenter les graphiques de requêtes et de latence ; une courbe vide au démarrage ne signifie pas nécessairement que le provisioning a échoué. Vérifier également que la datasource pointe vers `http://prometheus:9090` : c'est l'adresse interne utilisée par Grafana dans Docker, et non `localhost:9090`.

### 6.3 Exécution du scénario JMeter

Le plan `tests/load/olivesmart.jmx` est prévu pour **Apache JMeter 5.6.3** en mode non graphique. Pour chaque utilisateur virtuel et chaque boucle, il exécute dans l'ordre :

1. `POST /api/auth/login` sur Farm/Harvest (`localhost:18081`) et vérifie le code `200` ainsi que la présence du token ;
2. `GET /api/parcels` sur Farm/Harvest avec le token Bearer et vérifie `200` ;
3. `GET /api/yield-forecasts` sur Forecast/Planning (`localhost:8083`) avec le token Bearer et vérifie `200`.

Les valeurs par défaut du plan sont `baseUrl=http://localhost`, `port=18081`, `forecastPort=8083`, `threads=1` et `loops=1`. `username` et `password` sont à fournir au lancement ; aucune valeur de connexion n'est inscrite dans le fichier `.jmx`. Les ports sont séparés car les parcours sollicitent deux services différents.

Enregistrer les paramètres dans un fichier local non versionné, par exemple `%TEMP%\olivesmart-jmeter.properties` :

```properties
baseUrl=http://localhost
port=18081
forecastPort=8083
username=<compte_de_demo>
password=<mot_de_passe>
threads=1
loops=1
```

Remplacer les deux valeurs de connexion par un compte de démonstration disponible dans la section 5. Ce fichier contient le mot de passe en clair : le garder hors du dépôt et le supprimer après le test. Installer JMeter 5.6.3 et Java au préalable, puis adapter le chemin de `jmeter.bat` à l'emplacement local de l'installation. Exemple de lancement depuis la racine du dépôt :

```powershell
$jmeter = Join-Path $env:TEMP 'apache-jmeter-5.6.3\bin\jmeter.bat'
$properties = Join-Path $env:TEMP 'olivesmart-jmeter.properties'
$results = Join-Path $env:TEMP 'olivesmart-jmeter.jtl'
$report = Join-Path $env:TEMP 'olivesmart-jmeter-report'

& $jmeter -n -t tests\load\olivesmart.jmx -q $properties -l $results -e -o $report
```

Le dossier de rapport HTML ne doit pas déjà exister. Examiner le code de sortie de JMeter, les assertions et le rapport HTML/JTL : relever le nombre d'échantillons, le taux d'erreur, le débit et la latence p95 **uniquement à partir de cette exécution réelle**. Si une assertion échoue, vérifier d'abord les identifiants, l'état sain des services, les ports et les autorisations du compte.

Avec les valeurs par défaut, ce scénario est un contrôle fonctionnel léger, pas un test de capacité : un seul utilisateur, une seconde de montée en charge, une seule boucle, sans durée soutenue ni seuils de performance définis. Augmenter `threads` et `loops` seulement pour l'essai voulu, puis rapporter ces paramètres avec les résultats. Ne pas présenter un débit ou une latence mesurés comme une garantie de performance en production.

## 7. Questions fréquentes de Soutenance (FAQ Jury)

1. **Pourquoi avoir choisi une architecture à 3 services Java + 1 worker Python ?**
   > Les règles métier transactionnelles, la sécurité et le géospatial PostGIS s'intègrent naturellement avec Spring Boot / JPA / Hibernate Spatial, tandis que l'écosystème Data Science (XGBoost, scikit-learn, SHAP) est natif en Python (FastAPI). RabbitMQ assure le découplage asynchrone entre les deux mondes.

2. **Comment évitez-vous qu'un microservice accède à la base d'un autre ?**
   > Chaque microservice possède sa propre base PostgreSQL (`farm_harvest_db`, `data_feature_db`, `forecast_planning_db`) et communique uniquement via événements RabbitMQ (`parcel.created`, `harvest.validated`) ou appels REST propagant le JWT. Le worker ML n'a même aucun accès SQL : il consomme `GET /api/data/training-dataset`.

3. **Pourquoi une prévision renvoie-t-elle HTTP `202 Accepted` au lieu de `200 OK` ?**
   > L'inférence ML (récupération des features, calcul XGBoost et des valeurs SHAP) est découplée via RabbitMQ (`forecast.requested` → `forecast.completed`). `202 Accepted` évite de bloquer la requête HTTP du navigateur et permet au frontend de faire du polling proprement jusqu'au statut `TERMINE`.

4. **Quelle est la différence entre la prévision XGBoost et la réalité d'une parcelle ?**
   > Le modèle est entraîné sur des rendements nationaux FAOSTAT agrégés par pays. Il capture la tendance climatique macro-régionale et fournit un intervalle conforme à 90 %, mais ne remplace pas une mesure agronomique propre à la parcelle (variété, âge des oliviers, taille, irrigation locale). C'est pourquoi l'avertissement national est affiché systématiquement dans l'API et l'UI.
