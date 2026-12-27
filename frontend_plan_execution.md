# `frontend_plan_execution.md` — Plan d'Exécution Frontend Senior OliveSmart [OLV-5]

> **RÈGLES IMPÉRATIVES POUR L'EXÉCUTANT (Agent / Développeur)**
> 1. **Suivre les phases dans l'ordre exact** (Phase 0 → Phase 8), une phase à la fois. Ne jamais sauter une vérification de build ou de test.
> 2. **Respecter strictement les contrats backend existants** (URLs, DTOs, rôles JWT RS256, codes HTTP) documentés dans la section 2. Ne jamais inventer d'endpoint ni laisser un bouton sans action backend réelle.
> 3. **Design sobre, lisible et professionnel** : palette neutre (`slate`) + **une seule couleur d'accentuation** (`emerald` olive) + couleurs sémantiques discrètes uniquement pour les statuts (`amber`, `red`, `emerald`). Zéro surcharge visuelle, zéro gradient criard.
> 4. **Aucune donnée fictive codée en dur** dans les écrans métier (hormis le panneau d'aide à la connexion sur `/login` pour les comptes de démo documentés dans `README.md`).
> 5. **Code maintenable niveau Senior** : séparation stricte `types/` → `lib/services/` → `components/ui/` → `app/` (pages fines), composants réutilisables, gestion systématique des états `loading`, `error`, `empty` et `success`.
> 6. **Valider chaque phase** avec `npx tsc --noEmit`, `npm test` et `npm run build` avant de passer à la suivante.

---

## Suivi d'avancement global

- [ ] **Phase 0** — Audit, dépendances & fondations CSS / Design System (`globals.css`, `tailwind.config.ts`)
- [ ] **Phase 1** — Types centralisés & couche client API typée (`src/types/api.ts`, `src/lib/services/*`, `src/lib/formatters.ts`)
- [ ] **Phase 2** — Composants UI réutilisables & Shell de navigation (`src/components/ui/*`, `Navbar.tsx`, badge alertes, stepper P1→P2→P3)
- [ ] **Phase 3** — Connexion UX améliorée (`/login` avec sélection rapide des comptes démo) & Tableau de bord + CRUD Exploitations/Parcelles + Carte Leaflet interactive (`/`)
- [ ] **Phase 4** — Écran Récoltes P1 enrichi (`/harvests` : noms de parcelles, filtres, modale de validation avec commentaire)
- [ ] **Phase 5** — Écran Données & ML (`/data` : pipeline guidé 1→2→3, métriques vs baseline `y1`, historique `GET /api/data/jobs`)
- [ ] **Phase 6** — Écran Prévisions P2 (`/forecasts` : intervalle conforme 90 % visuel, graphique SHAP, polling asynchrone, lien direct vers P3)
- [ ] **Phase 7** — Écran Planification P3 (`/planning`), Centre d'Alertes (`/notifications`) & Administration Utilisateurs (`/admin`)
- [ ] **Phase 8** — Tests unitaires Vitest, vérification TypeScript/Build & intégration Docker Compose

---

## 1. Contexte & Diagnostic de l'existant

### 1.1 Ce qui existe déjà (`frontend/`)
- **Stack** : Next.js `15.1.6` (App Router), React `19.0.0`, TypeScript `5.7.3`, Tailwind CSS `3.4.17`, Leaflet `1.9.4`, Vitest `2.1.8`.
- **Auth** : `AuthContext.tsx` + `api.ts` gérant le JWT RS256 dans `localStorage` (`olivesmart_jwt`), décodage des claims (`sub`, `username`, `role`, `parcel_ids`, `exp`) et redirection `/login` sur `401`.
- **Pages actuelles** : `/login`, `/`, `/harvests`, `/data`, `/forecasts`, `/planning`, `/notifications`.

### 1.2 Lacunes fonctionnelles & UX à corriger absolument
| Lacune identifiée | Impact utilisateur / projet | Correction prévue |
|---|---|---|
| `POST/GET /api/farms` et `POST/PUT /api/parcels` non exposés dans l'UI | Impossible de créer une exploitation ou une parcelle depuis le frontend | Ajouter modales/drawers CRUD Exploitations & Parcelles + saisie/dessin de polygone sur carte Leaflet (Phase 3) |
| `POST /api/auth/register` non exposé dans l'UI | Un `ADMIN` ne peut pas créer de comptes ni assigner des parcelles via l'UI | Ajouter la page `/admin` réservée au rôle `ADMIN` (Phase 7) |
| `GET /api/data/jobs` non affiché sur `/data` | Aucun historique visible des imports CSV / sync NASA POWER / FAOSTAT | Ajouter le tableau d'historique des jobs d'ingestion avec statuts et compteurs (Phase 5) |
| UUID bruts affichés (`parcelId.slice(0, 8)...`) dans Récoltes, Prévisions, Planning, Alertes | Difficile à lire et à présenter en soutenance | Résoudre systématiquement le nom de la parcelle via un dictionnaire `Map<parcelId, ParcelItem>` (Phases 1, 4, 6, 7) |
| Validation P1 (`PATCH /api/harvests/{id}/validate`) sans champ commentaire | L'agronome ne peut pas saisir de justification terrain | Ajouter une modale/tiroir de validation avec commentaire optionnel/recommandé (Phase 4) |
| Aucun guidage du cycle métier `P1 → P2 → P3` | L'utilisateur ne sait pas dans quel ordre exécuter les actions | Ajouter un **Workflow Stepper** interactif sur `/` et des CTA contextuels (ex: Prévision `TERMINE` → bouton « Planifier P3 ») |
| Pas de badge de notifications non lues dans la Navbar | Les alertes d'écart `> 15 %` passent inaperçues | Afficher le compteur de notifications non lues dans la Navbar (Phase 2) |
| Interface visuelle trop brute (formulaires compacts, pas de hiérarchie, barres SHAP basiques) | Aspect prototype | Appliquer un Design System sobre (palette `slate` + `emerald`), cartes structurées, jauge d'intervalle conforme 90 % et barres SHAP lisibles |

---

## 2. Contrats Backend Exactement Supportés (Référence)

> **Règle** : Toujours utiliser les variables d'environnement de `src/lib/config.ts` (`SERVICE_URLS`).

| Service | URL par défaut (navigateur) | Endpoints utilisés par le Frontend |
|---|---|---|
| `farm-harvest-service` | `http://localhost:18081` | `POST /api/auth/login`, `POST /api/auth/register` (`ADMIN`), `GET /api/farms`, `POST /api/farms` (`AGRONOME`, `ADMIN`), `GET /api/parcels`, `GET /api/parcels/{id}`, `POST /api/parcels` (`AGRONOME`, `ADMIN`), `PUT /api/parcels/{id}` (`AGRONOME`, `ADMIN`), `GET /api/harvests`, `POST /api/harvests`, `PATCH /api/harvests/{id}/validate` (`AGRONOME`, `ADMIN`) |
| `data-feature-service` | `http://localhost:8082` | `POST /api/data/import-csv` (multipart optionnel ou défaut serveur), `POST /api/data/sync/nasa-power`, `POST /api/data/sync/faostat`, `GET /api/data/jobs`, `POST /api/feature-sets` |
| `yield-ml-worker` | `http://localhost:8090` | `GET /health` (public), `POST /ml/train` (`DATA_SCIENTIST`, `ADMIN`), `GET /ml/metrics` |
| `forecast-planning-service` | `http://localhost:8083` | `POST /api/yield-forecasts` (`202 Accepted`), `GET /api/yield-forecasts`, `GET /api/yield-forecasts/{id}`, `POST /api/plans/generate` (`AGRONOME`, `ADMIN`), `GET /api/plans/{campaignYear}`, `GET /api/notifications`, `PATCH /api/notifications/{id}/read` |

### 2.1 Rappel des Rôles & Permissions
- `AGRICULTEUR` : voit ses parcelles (`parcel_ids` du JWT), déclare des récoltes (`P1`), consulte ses prévisions (`P2`), consulte la planification (`P3`) et ses alertes.
- `AGRONOME` : toutes les parcelles ; crée/modifie exploitations et parcelles ; déclare et **valide/rejette** les récoltes (`P1`) ; lance des prévisions (`P2`) ; **génère les plans** (`P3`) ; voit toutes les alertes.
- `DATA_SCIENTIST` : importe CSV, synchronise NASA POWER / FAOSTAT, entraîne le modèle XGBoost (`POST /ml/train`), lance et consulte les prévisions (`P2`).
- `ADMIN` : tous les droits ci-dessus + création d'utilisateurs et affectation de parcelles (`POST /api/auth/register`).

### 2.2 Règles métier à refléter dans l'UI
1. **Avertissement obligatoire (P2 & ML)** : Toujours afficher clairement : *« Estimation à l'échelle nationale, pas une mesure propre à la parcelle. »*
2. **Plausibilité récolte (P1)** : Rendement `< 200` ou `> 15 000` kg/ha → `ANOMALIE` ; `[200, 500[` ou `]10 000, 15 000]` → `AVERTISSEMENT` ; `[500, 10 000]` → `OK`. Afficher l'explication dans un tooltip ou une légende.
3. **Horizons figés (P2)** : `6` mois (`1er mai`), `3` mois (`1er août`), `1` mois (`1er octobre`).

---

## 3. Architecture Cible & Design System

### 3.1 Palette & Principes Visuels (« Simple, lisible, pas trop de couleurs »)
- **Fond principal** : `#F8FAFC` (`bg-slate-50`)
- **Surfaces / Cartes** : `#FFFFFF` (`bg-white`) avec bordure fine `#E2E8F0` (`border-slate-200`) et ombre légère (`shadow-sm`)
- **Typographie** : `#0F172A` (`text-slate-900`) pour les titres, `#475569` (`text-slate-600`) pour les descriptions, `#64748B` (`text-slate-500`) pour les métadonnées. Chiffres alignés avec `tabular-nums`.
- **Couleur d'accentuation unique** : Vert Olive / Émeraude `#047857` (`emerald-700`, hover `emerald-800`) pour les boutons principaux, liens actifs et éléments de marque.
- **Couleurs sémantiques (badges discrets uniquement)** :
  - Succès / Validé / Terminé : `bg-emerald-50 text-emerald-800 border-emerald-200`
  - Attention / En attente / National Disclaimer : `bg-amber-50 text-amber-900 border-amber-200`
  - Erreur / Anomalie / Rejeté / SHAP négatif : `bg-red-50 text-red-800 border-red-200`
  - Neutre / Info : `bg-slate-100 text-slate-700 border-slate-200`

### 3.2 Arborescence cible (`frontend/src/`)
```text
frontend/src/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   ├── login/page.tsx
│   ├── page.tsx                  # Dashboard, Stepper P1->P2->P3, Carte Leaflet, Exploitations & Parcelles
│   ├── harvests/page.tsx         # P1 : Déclaration & Validation agronomique
│   ├── data/page.tsx             # Data & ML : CSV, NASA POWER, FAOSTAT, XGBoost, Jobs
│   ├── forecasts/page.tsx        # P2 : Demande 202, Conformal 90%, SHAP
│   ├── planning/page.tsx         # P3 : Scénarios Prudent / Médian / Optimiste
│   ├── notifications/page.tsx    # Centre d'alertes & écarts > 15%
│   └── admin/page.tsx            # ADMIN : Création utilisateurs & affectation parcelles
├── components/
│   ├── Navbar.tsx                # Barre supérieure épurée + navigation par rôle + badge alertes
│   ├── WorkflowStepper.tsx       # Guide visuel interactif du cycle P1 -> P2 -> P3
│   ├── ui/
│   │   ├── Alert.tsx
│   │   ├── Badge.tsx
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── EmptyState.tsx
│   │   ├── Modal.tsx
│   │   ├── PageHeader.tsx
│   │   └── Spinner.tsx
│   ├── map/
│   │   ├── ParcelMap.tsx         # Carte Leaflet consultation + sélection de parcelle
│   │   └── PolygonPickerMap.tsx  # Carte interactive pour dessiner/générer un polygone GeoJSON
│   └── charts/
│       ├── ConformalRangeBar.tsx # Visualisation [lowerBound90, predicted, upperBound90] + baseline y1
│       └── ShapImpactChart.tsx   # Barres horizontales divergentes SHAP (+ / -)
├── context/
│   └── AuthContext.tsx
├── lib/
│   ├── api.ts                    # apiFetch, decodeJwt, isTokenExpired, ApiError
│   ├── config.ts                 # SERVICE_URLS
│   ├── formatters.ts             # Formatage nombres/dates fr-FR, labels statuts, map parcelle
│   └── services/
│       ├── farmHarvestApi.ts
│       ├── dataFeatureApi.ts
│       ├── forecastPlanningApi.ts
│       └── mlWorkerApi.ts
├── types/
│   └── api.ts                    # Tous les types DTO alignés sur les contrôleurs backend
└── __tests__/
    ├── api.test.ts
    ├── formatters.test.ts
    └── components.test.tsx
```

---

## 4. Étapes d'Exécution Détaillées

### Phase 0 — Audit, Dépendances & Fondations Design System
- [ ] **Objectif** : Installer `lucide-react` (icônes vectorielles sobres et uniformes) et configurer les styles globaux épurés.
- **Tâches** :
  1. Dans `frontend/`, installer `lucide-react` (`npm install lucide-react`). *Note : si un environnement bloque npm, utiliser des composants SVG inline dans `src/components/ui/Icons.tsx`.*
  2. Mettre à jour `frontend/src/app/globals.css` avec une typographie système propre (`Inter` / `system-ui`), `tabular-nums` utilitaire, et un scrollbar discret.
  3. Mettre à jour `frontend/src/app/layout.tsx` : fond `bg-slate-50 text-slate-900`, conteneur principal `max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8`.
- **Vérification** : `cd frontend; npm run build` réussit.

---

### Phase 1 — Types Centralisés & Couche Services API
- [ ] **Objectif** : Éliminer tout appel `fetch` brut dans les pages et centraliser les types et helpers.
- **Fichiers à créer** :
  1. `frontend/src/types/api.ts` : définir les interfaces exactes :
     - `Role`, `IrrigationMode` (`"PLUVIAL" | "GOUTTE_A_GOUTTE" | "GRAVITAIRE"`), `Farm`, `CreateFarmRequest`
     - `ParcelItem`, `CreateParcelRequest`, `UpdateParcelRequest`
     - `HarvestItem`, `DeclareHarvestRequest`, `ValidateHarvestRequest`
     - `DataIngestionJob`, `ImportCsvSummary`, `NasaSyncRequest`, `FaostatSyncRequest`
     - `MlMetrics`, `MlHealth`
     - `ForecastItem`, `CreateForecastRequest`
     - `PlanBundle`, `Scenario`, `GeneratePlanRequest`
     - `NotificationItem`, `RegisterUserRequest`, `UserResponse`
  2. `frontend/src/lib/formatters.ts` :
     - `formatNumber(val, decimals = 1)` en `fr-FR`
     - `formatDate(iso)` en `fr-FR`
     - `buildParcelNameMap(parcels)` retournant une fonction `getParcelName(id)` (évite d'afficher des UUID tronqués)
     - Mappings de libellés et variantes de badges pour `EN_ATTENTE`, `VALIDEE`, `REJETEE`, `TERMINE`, `ECHEC`, `OK`, `AVERTISSEMENT`, `ANOMALIE`.
  3. `frontend/src/lib/services/` :
     - `farmHarvestApi.ts` : `login`, `registerUser`, `listFarms`, `createFarm`, `listParcels`, `getParcel`, `createParcel`, `updateParcel`, `listHarvests`, `declareHarvest`, `validateHarvest`.
     - `dataFeatureApi.ts` : `importCsv(file?)`, `syncNasaPower`, `syncFaostat`, `listJobs`.
     - `mlWorkerApi.ts` : `getHealth`, `getMetrics`, `trainModel`.
     - `forecastPlanningApi.ts` : `listForecasts`, `getForecast`, `requestForecast`, `listPlans(campaignYear)`, `generatePlan`, `listNotifications`, `markNotificationRead`.
- **Vérification** : `cd frontend; npx tsc --noEmit` passe sans erreur.

---

### Phase 2 — Composants UI Réutilisables & Navigation Améliorée
- [ ] **Objectif** : Construire une boîte à outils UI cohérente et une navigation claire indiquant les alertes non lues et le rôle actif.
- **Fichiers à créer / modifier** :
  1. `frontend/src/components/ui/` :
     - `Button.tsx` (variantes `primary` emerald-700, `secondary` slate-100, `outline`, `danger`, état `loading` avec spinner)
     - `Card.tsx` (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`)
     - `Badge.tsx` (variantes `neutral`, `success`, `warning`, `danger`)
     - `Alert.tsx` (bandeau d'erreur, succès ou avertissement national avec icône)
     - `EmptyState.tsx` (icône + titre + description + bouton d'action optionnel)
     - `Modal.tsx` (modale accessible avec fermeture `Escape` et clic backdrop)
     - `PageHeader.tsx` (titre, sous-titre, slot d'actions à droite)
     - `Spinner.tsx`
  2. `frontend/src/components/WorkflowStepper.tsx` :
     - Affiche les 4 étapes du parcours utilisateur : **1. Parcelles (P1)** → **2. Récoltes & Validation (P1)** → **3. Données & Modèle ML (P2)** → **4. Prévisions & Planification (P2/P3)** avec liens cliquables selon les droits du rôle.
  3. `frontend/src/components/Navbar.tsx` :
     - Design clair : barre blanche `bg-white border-b border-slate-200` (plus moderne et moins lourde qu'une barre vert foncé saturée), logo OliveSmart avec pastille discrète `emerald-700`.
     - Liens filtrés par rôle (inclure `/admin` uniquement pour `ADMIN`).
     - Pastille numérique sur « Alertes » affichant le nombre de notifications non lues (chargé via `listNotifications`).
     - Menu mobile responsive (bouton hamburger sur petits écrans).
- **Vérification** : `cd frontend; npx tsc --noEmit && npm run build`.

---

### Phase 3 — Connexion UX (`/login`) & Tableau de Bord / Exploitations / Parcelles (`/`)
- [ ] **Objectif** : Rendre la prise en main immédiate dès la connexion et exposer le CRUD complet des exploitations et parcelles PostGIS.
- **Fichiers à modifier** :
  1. `frontend/src/app/login/page.tsx` :
     - Mise en page centrée épurée avec présentation courte d'OliveSmart (P1 / P2 / P3).
     - Boutons de **remplissage rapide en 1 clic** pour les 4 comptes de démo (`farmer1`, `agronomist1`, `ds1`, `admin1`) affichant clairement ce que chaque rôle permet de tester.
  2. `frontend/src/components/map/ParcelMap.tsx` & `PolygonPickerMap.tsx` :
     - `ParcelMap.tsx` : coloration sobre (`#047857`), mise en surbrillance de la parcelle sélectionnée, popup informative (nom, variété, irrigation, surface, arbres).
     - `PolygonPickerMap.tsx` : permet à un `AGRONOME` ou `ADMIN` de cliquer sur la carte pour définir les sommets d'un polygone GeoJSON (avec bouton « Réinitialiser » et bouton « Générer un carré de test autour de Marrakech » pour aller vite en démo), ou de coller un GeoJSON valide.
  3. `frontend/src/app/page.tsx` :
     - **Cartes KPI en haut** : Nombre de parcelles accessibles, Surface totale (ha), Nombre d'arbres total, Alertes non lues.
     - **WorkflowStepper** repliable ou compact guidant l'utilisateur.
     - **Section Carte + Détail parcelle** : cliquer sur une ligne du tableau ou un polygone met en évidence la parcelle.
     - **Actions `AGRONOME` / `ADMIN`** :
       - Bouton **« + Nouvelle exploitation »** → Modale (`POST /api/farms` : nom, région).
       - Bouton **« + Nouvelle parcelle »** → Modale (`POST /api/parcels` : sélection de l'exploitation `farmId`, nom, variété, mode d'irrigation, nombre d'arbres, surface ha, polygone via `PolygonPickerMap`).
       - Action **« Modifier »** sur chaque ligne de parcelle → Modale pré-remplie (`PUT /api/parcels/{id}`).
     - Liste des exploitations (`GET /api/farms`) affichée dans un onglet ou panneau dédié.
- **Vérification** : Création d'exploitation + création/édition de parcelle fonctionnelles avec mise à jour immédiate de la carte Leaflet.

---

### Phase 4 — Écran Récoltes P1 (`/harvests`)
- [ ] **Objectif** : Clarifier la déclaration et la validation agronomique des récoltes.
- **Fichier à modifier** : `frontend/src/app/harvests/page.tsx`
- **Améliorations** :
  1. Afficher le **nom réel de la parcelle** (jamais l'UUID brut) + sa surface pour contextualiser le rendement calculé.
  2. Dans le formulaire de déclaration (`AGRICULTEUR`, `AGRONOME`, `ADMIN`), afficher une **estimation en direct du rendement (kg/ha)** dès que l'utilisateur saisit `quantityKg` (calcul `quantityKg / selectedParcel.areaHa`) avec indicateur de plausibilité prévisionnel (`OK`, `AVERTISSEMENT`, `ANOMALIE`).
  3. Ajouter des **filtres** simples : par parcelle, par année de campagne, par statut de validation (`Tous`, `EN_ATTENTE`, `VALIDEE`, `REJETEE`).
  4. Remplacer les boutons directs Valider/Rejeter par une **Modale de Validation** (`AGRONOME`, `ADMIN`) affichant le détail de la récolte, la plausibilité, et un champ **Commentaire agronomique** envoyé à `PATCH /api/harvests/{id}/validate`.
  5. Afficher les commentaires et dates de récolte dans le tableau.
- **Vérification** : Déclaration P1 + validation avec commentaire mettent à jour le statut sans rechargement de page.

---

### Phase 5 — Écran Données & ML (`/data`)
- [ ] **Objectif** : Exposer le pipeline de données complet de `data-feature-service` et les métriques de `yield-ml-worker`.
- **Fichier à modifier** : `frontend/src/app/data/page.tsx`
- **Améliorations** :
  1. Présenter les actions en **3 étapes numérotées et guidées** :
     - **Étape 1 — Dataset historique CSV** : bouton « Importer dataset_10pays.csv » + possibilité optionnelle d'uploader un fichier `.csv` local (`FormData` vers `POST /api/data/import-csv`).
     - **Étape 2 — Sources externes (NASA POWER & FAOSTAT)** : formulaire NASA POWER avec nom de parcelle et plage de dates, + formulaire FAOSTAT (code pays, années début/fin avec valeurs par défaut `143`, `1995`, `1997`).
     - **Étape 3 — Entraînement XGBoost** : bouton « Entraîner le modèle » + état de santé du worker (`GET /health`).
  2. **Tableau d'historique des jobs (`GET /api/data/jobs`)** : afficher source (`CSV`, `NASA_POWER`, `FAOSTAT`), statut (`Badge`), nombre d'enregistrements, date de début/fin, et message d'erreur éventuel. Bouton « Actualiser ».
  3. **Panneau Métriques du Modèle Actif** : comparaison claire **XGBoost vs Baseline `y1`** (MAE, RMSE, R², Couverture réelle 90 %, `conformalQ90`, tailles Train/Cal/Test), encadré d'avertissement national, et liste des limitations.
- **Vérification** : Import CSV, sync NASA/FAOSTAT, historique des jobs et entraînement ML fonctionnent de bout en bout.

---

### Phase 6 — Écran Prévisions P2 (`/forecasts`)
- [ ] **Objectif** : Rendre les résultats ML compréhensibles au premier coup d'œil pour un non-data-scientist.
- **Fichiers à créer / modifier** :
  - `frontend/src/components/charts/ConformalRangeBar.tsx`
  - `frontend/src/components/charts/ShapImpactChart.tsx`
  - `frontend/src/app/forecasts/page.tsx`
- **Améliorations** :
  1. **Formulaire de demande (`202 Accepted`)** : sélecteur de parcelle (par nom), année de campagne, sélecteur d'horizon clair (`6 mois — 1er mai`, `3 mois — 1er août`, `1 mois — 1er octobre`), sélecteur/champ Pays (avec suggestions des pays du dataset : `Morocco`, `Spain`, `Italy`, `Tunisia`, `Greece`, `Turkey`, `Portugal`, `Algeria`, `Egypt`, `Syria`).
  2. **Polling automatique** avec indicateur visuel discret tant qu'une prévision est `EN_ATTENTE`.
  3. **Carte de résultat lisible** :
     - Bandeau obligatoire : *« Estimation à l'échelle nationale, pas une mesure propre à la parcelle. »*
     - **ConformalRangeBar** : barre visuelle positionnant `lowerBound90`, `predictedYieldKgHa`, `upperBound90` et la référence `baselineY1KgHa`.
     - **ShapImpactChart** : graphique en barres horizontales divergentes (vert olive pour impact positif, rouge discret pour impact négatif) avec valeurs exactes.
     - Affichage des `warnings` dynamiques du modèle et `modelVersion`.
     - **Bouton CTA « Planifier la campagne (P3) »** (visible pour `AGRONOME` / `ADMIN` lorsque `status === "TERMINE"`) redirigeant vers `/planning?forecastId=<id>&year=<campaignYear>`.
- **Vérification** : Création d'une prévision `202`, passage automatique à `TERMINE`, affichage du range bar et du graphique SHAP.

---

### Phase 7 — Planification P3 (`/planning`), Alertes (`/notifications`) & Admin (`/admin`)
- [ ] **Objectif** : Finaliser la chaîne P3, la gestion des alertes et l'administration des comptes.
- **Fichiers à créer / modifier** :
  1. `frontend/src/app/planning/page.tsx` :
     - Lire les query params optionnels `?forecastId=...&year=...` pour pré-sélectionner la prévision venant de `/forecasts`.
     - Afficher le nom de la parcelle dans le sélecteur et dans chaque carte de plan.
     - Comparateur visuel des **3 scénarios** (`PRUDENT`, `MEDIAN` mis en avant par une bordure `emerald-500`, `OPTIMISTE`) avec icônes pour Volume estimé (kg et tonnes), Équipe requise (ouvriers), Durée estimée (jours), et notes logistiques.
  2. `frontend/src/app/notifications/page.tsx` :
     - Filtres : `Toutes` / `Non lues`.
     - Bouton « Tout marquer comme lu » (enchaîne `PATCH /api/notifications/{id}/read` sur les non lues).
     - Résolution du nom de parcelle + formatage lisible de la date (`createdAt`).
  3. `frontend/src/app/admin/page.tsx` (nouvelle page, accès `ADMIN` uniquement) :
     - Formulaire de création d'utilisateur (`POST /api/auth/register`) : `username`, `email`, `password`, `role` (`AGRICULTEUR`, `AGRONOME`, `DATA_SCIENTIST`, `ADMIN`), et cases à cocher pour assigner les `parcelIds` (pertinent surtout pour `AGRICULTEUR`).
     - Feedback clair avec `Alert` de succès/erreur et réinitialisation du formulaire.
- **Vérification** : Scénarios P3 générés et comparés, notifications marquées lues (badge Navbar mis à jour), création d'un utilisateur `AGRICULTEUR` avec parcelle assignée fonctionnelle.

---

### Phase 8 — Tests Unitaires, Qualité TypeScript & Validation Docker
- [ ] **Objectif** : Garantir zéro régression et un build production propre.
- **Tâches** :
  1. Ajouter/mettre à jour les tests Vitest dans `frontend/src/__tests__/` :
     - `api.test.ts` : décodage JWT, détection expiration, déclenchement `onUnauthorized` sur `401`, parsing `ApiError`.
     - `formatters.test.ts` : formatage `fr-FR`, résolution nom de parcelle, calcul plausibilité client.
     - `components.test.tsx` : rendu `Badge`, `Alert`, `ConformalRangeBar`, filtrage des liens `Navbar` par rôle.
  2. Exécuter les vérifications complètes :
     - `cd frontend; npx tsc --noEmit`
     - `cd frontend; npm test`
     - `cd frontend; npm run build`
  3. Tester la reconstruction du conteneur frontend dans la stack Docker :
     - `docker compose up -d --build frontend`
     - Vérifier l'accès sur `http://localhost:3000`.
- **Critères d'acceptation finaux** :
  - `tsc --noEmit`, `npm test` et `npm run build` passent à 100 % sans avertissement bloquant.
  - Toutes les routes backend documentées en section 2 sont reliées à des actions UI réelles et testées.
  - Aucun UUID brut affiché là où le nom de parcelle est disponible.
  - Design sobre, cohérent, responsive (desktop + mobile) et immédiatement utilisable pour une démonstration projet.
