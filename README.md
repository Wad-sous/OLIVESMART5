# OliveSmart — Integrated Olive Farm Management, Yield Forecasting and Harvest Planning

OliveSmart is a web-based agricultural platform designed to support olive farm management, yield forecasting and harvest planning. It combines geographical farm and parcel management, harvest declaration and validation, historical and climatic data processing, machine learning and scenario-based operational planning.

The platform is composed of a Next.js web application, three Spring Boot backend services, a Python-based machine learning worker, PostgreSQL/PostGIS and RabbitMQ. Docker Compose is used to deploy the application stack.

## Table of Contents

- [Project Overview](#project-overview)
- [Main Features](#main-features)
- [Software Architecture](#software-architecture)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Installation and Execution](#installation-and-execution)
- [Application Workflow](#application-workflow)
- [Security and Configuration](#security-and-configuration)
- [Testing](#testing)
- [Application Screenshots](#Application-Screenshots)
- [Continuous Integration with Jenkins](#continuous-integration-with-jenkins)
- [Code Quality with SonarQube](#code-quality-with-sonarqube)
- [Performance Testing with Apache JMeter](#performance-testing-with-apache-jmeter)
- [Monitoring with Prometheus and Grafana](#monitoring-with-prometheus-and-grafana)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [License](#license)

---

## Project Overview

OliveSmart is organized around three main functional areas:

| Module | Description |
|---|---|
| P1 — Farm and Harvest Management | Authentication, farm and parcel management, geographical visualization, harvest declarations and agronomic validation. |
| P2 — Yield Forecasting | Historical and climatic data preparation, XGBoost model training, national-level yield forecasting, prediction intervals and SHAP explanations. |
| P3 — Harvest Planning | Prudent, Median and Optimistic scenarios, resource estimation and comparison between forecast and validated harvest information. |

**Forecasting scope:** The current machine learning model estimates olive yield at the national level. It does not provide individual parcel-level yield predictions. Geographical parcel management and national-level forecasting are distinct functionalities.

## Main Features

### P1 — Farm and Harvest Management

- User authentication and role-based authorization.
- Farm and geographical parcel management.
- Spatial parcel representation using PostGIS polygons.
- Harvest declaration and management.
- Agronomist validation or rejection of harvest declarations.

### P2 — Data Management and Yield Forecasting

- Import of local agricultural datasets in CSV format.
- Retrieval of historical agricultural production data from FAOSTAT.
- Retrieval of climatic data from NASA POWER.
- Feature preparation for machine learning.
- XGBoost model training and forecasting.
- Split Conformal Prediction intervals with a target coverage level of 90%.
- SHAP-based explanations of model predictions.
- Asynchronous forecast processing through RabbitMQ.

### P3 — Harvest Planning

- Generation of Prudent, Median and Optimistic planning scenarios.
- Estimation of expected harvest volume.
- Estimation of workforce and harvesting duration.
- Comparison between forecast information and validated harvest data.
- Notifications for significant deviations according to the implemented planning rules.

---

## Software Architecture

OliveSmart follows a modular microservice architecture. The frontend communicates directly with the backend REST APIs. The three backend services maintain separate logical databases hosted on a shared PostgreSQL instance.

The Python worker executes machine learning operations and communicates with the backend through RabbitMQ for asynchronous forecasting.

### High-level architecture

<img width="1372" height="717" alt="ArchitectureMicro drawio" src="https://github.com/user-attachments/assets/e6b179ee-7f55-4e68-af56-1ad6e519afe8" />


The forecasting workflow uses HTTP communication to prepare the required feature set, then RabbitMQ to dispatch the prediction task. The frontend retrieves the result after the backend has processed the completion event.

### Main Components

| Component | Responsibility |
|---|---|
| `frontend/` | Next.js 15, React 19 and Leaflet web interface. |
| `services/farm-harvest-service/` | Authentication, farms, parcels, harvest declarations and validation. |
| `services/data-feature-service/` | CSV imports, external data retrieval, feature preparation and training datasets. |
| `services/forecast-planning-service/` | Forecast orchestration, result persistence, notifications and harvest planning. |
| `services/yield-ml-worker/` | Python-based model training, XGBoost forecasting, conformal intervals and SHAP explanations. |
| `infra/postgres/` | PostgreSQL database initialization. |
| `data/raw/` | Local agricultural datasets. |
| `Jenkinsfile` | Declarative Jenkins pipeline for automated verification and integration checks. |
| `tests/load/` | Apache JMeter load-test plan, when included in the selected repository version. |

### Database Organization

The application uses three logical databases hosted on a shared PostgreSQL instance:

- `farm_harvest_db`
- `data_feature_db`
- `forecast_planning_db`

PostGIS is enabled for geographical parcel data in the farm and harvest database. The machine learning worker does not access PostgreSQL directly; it retrieves training data through the data-feature service.

### Asynchronous Forecasting

The main forecasting process is:

1. The frontend submits a forecast request.
2. Forecast and Planning requests the required feature set from Data and Feature through HTTP.
3. Forecast and Planning publishes a `forecast.requested` event to RabbitMQ.
4. The Python worker consumes the event and executes the prediction.
5. The worker publishes a `forecast.completed` event.
6. Forecast and Planning consumes the event, stores the result and creates the corresponding notification.
7. The frontend retrieves the forecast status and result through polling.

---

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript, Leaflet |
| Backend | Java 21, Spring Boot 3.4.3, Maven |
| Machine Learning | Python 3.11, FastAPI, XGBoost, scikit-learn, SHAP |
| Data Processing | pandas, NumPy |
| Database | PostgreSQL 16, PostGIS 3.4 |
| Messaging | RabbitMQ 3.13 |
| Security | JWT, RS256, role-based authorization |
| Containerization | Docker, Docker Compose |
| Continuous Integration | Jenkins |
| Code Quality | SonarQube |
| Performance Testing | Apache JMeter |
| Monitoring | Prometheus and Grafana |

## Repository Structure

```text
.
├── docker-compose.yml
├── Jenkinsfile
├── .env.example
├── frontend/
├── services/
│   ├── farm-harvest-service/
│   ├── data-feature-service/
│   ├── forecast-planning-service/
│   └── yield-ml-worker/
├── infra/
│   └── postgres/
│       └── init-databases.sql
├── data/
│   └── raw/
├── tests/
│   └── load/
│       └── olivesmart.jmx
└── README.md
```

The exact structure may contain additional configuration and test directories depending on the selected branch.

---

## Prerequisites

For the Docker-based application deployment:

- Docker Desktop or Docker Engine.
- Docker Compose v2.
- At least 4–6 GB of memory available to Docker.
- Internet access to download images and retrieve external datasets when required.

For development and CI execution:

- Java JDK 21.
- Maven 3.10.3 for the current Jenkins pipeline configuration.
- Python 3.11.
- Node.js and npm.
- Git.
- Apache JMeter for performance testing.
- Jenkins and SonarQube for automated quality verification.

The Jenkins pipeline uses Windows batch and PowerShell commands, so its current configuration requires a compatible Windows Jenkins agent.

## Installation and Execution

The following commands are intended for PowerShell from the project root on Windows.

### 1. Clone the repository

```powershell
git clone https://github.com/Wad-sous/OLIVESMART5.git
cd OLIVESMART5
```

Select the branch containing the version you want to execute.

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env
```

Review the `.env` file and configure the local database and RabbitMQ credentials.

Do not commit `.env` or other files containing secrets.

### 3. Prepare RSA keys

The application requires an RSA key pair for JWT signing and verification.

Generate the keys locally if they are not already provisioned:

```powershell
New-Item -ItemType Directory -Force keys

openssl genrsa -out keys/private.pem 2048
openssl rsa -in keys/private.pem -pubout -out keys/public.pem
```

The private key must remain local and must never be committed to the public repository.

### 4. Build and start the application

```powershell
docker compose up -d --build
```

Check container status:

```powershell
docker compose ps
```

Inspect logs if a service does not become healthy:

```powershell
docker compose logs --tail=100
```

### 5. Access the application

| Component | Local address |
|---|---|
| Web application | http://localhost:3000 |
| Farm and Harvest API | http://localhost:18081 |
| Data and Feature API | http://localhost:8082 |
| Forecast and Planning API | http://localhost:8083 |
| Machine Learning Worker | http://localhost:8090 |
| RabbitMQ Management | http://localhost:15672 |

RabbitMQ credentials are configured through environment variables.

### 6. Stop the application

```powershell
docker compose down
```

To remove persistent local volumes as well:

```powershell
docker compose down -v
```

**Warning:** Removing volumes deletes persisted local database data, RabbitMQ data and saved ML models.

---

## Application Workflow

A representative P1 → P2 → P3 workflow is:

1. Authenticate using an authorized account.
2. Create a farm and its geographical parcels.
3. Submit a harvest declaration.
4. Review and validate or reject the declaration using an agronomist account.
5. Import the required historical dataset and retrieve external data.
6. Prepare the training dataset and train the XGBoost model.
7. Submit a national-level forecast request.
8. Retrieve the forecast result, prediction interval and SHAP explanations.
9. Generate Prudent, Median and Optimistic planning scenarios.
10. Compare forecast information with validated harvest data and review the resulting notifications.

---

## Security and Configuration

OliveSmart uses JWT authentication with RS256 signing and role-based authorization.

Important security considerations:

- The farm and harvest service signs JWTs using the private RSA key.
- Other services verify tokens using the public RSA key.
- The machine learning worker retrieves training data through the data-feature service.
- Credentials and private keys must be supplied through local configuration or a secure secret-management mechanism.
- Production deployments must replace development credentials and default configuration values.
- Demonstration accounts, if enabled, must be restricted to local development and must not use production credentials.

Important environment variables include:

| Variable | Purpose |
|---|---|
| `POSTGRES_USER` | PostgreSQL username |
| `POSTGRES_PASSWORD` | PostgreSQL password |
| `RABBITMQ_DEFAULT_USER` | RabbitMQ username |
| `RABBITMQ_DEFAULT_PASS` | RabbitMQ password |
| `NASA_POWER_API_URL` | NASA POWER endpoint |
| `FAOSTAT_API_URL` | FAOSTAT endpoint |
| `DATA_FEATURE_URL` | Training dataset endpoint |
| `PLANNING_KG_PER_WORKER_DAY` | Planning capacity per worker per day |
| `PLANNING_KG_PER_WORKER_HOUR` | Planning capacity per worker per hour |

Refer to `.env.example` for the configuration variables used by the current deployment.

---

## Application Screenshots

This section presents the main user interfaces of OliveSmart, illustrating the application's core workflows, from farm and parcel management to yield forecasting and harvest planning.

### P1 – Farm and Harvest Management

**Parcel Creation and Management**

Users can register agricultural parcels, associate them with farms and manage their geographical information.

<img width="1256" height="923" alt="image" src="https://github.com/user-attachments/assets/5e1a43c9-916c-47b3-a364-8c650bde6507" />


**Harvest Declaration and Validation**

Farmers can submit harvest declarations, while agronomists can review, validate or reject submitted information.

<img width="1290" height="754" alt="image" src="https://github.com/user-attachments/assets/e364bf87-dd55-4e91-86c5-0aceb8fb196e" />


### P2 – Data Processing and Yield Forecasting

**Model Training**

The platform provides a model-training workflow using prepared agricultural and climatic datasets. The training process uses historical olive production data and climate features to build the forecasting model.

<img width="1252" height="922" alt="image" src="https://github.com/user-attachments/assets/005bf24f-c536-482d-8bd6-cd4e40001944" />

**National-Level Yield Forecasting**

OliveSmart generates national-level olive yield forecasts using the trained machine learning model. Results include predicted yield, uncertainty intervals and SHAP-based explanations to help users understand the factors influencing predictions.

<img width="1271" height="912" alt="image" src="https://github.com/user-attachments/assets/d1714a2a-991d-414d-97a1-814c51a46be8" />

### P3 – Harvest Planning

**Harvest Planning and Scenarios**

Based on the forecasting results, users can explore Prudent, Median and Optimistic scenarios to support harvest planning, including expected production volume, workforce requirements and estimated harvesting duration.

<img width="1266" height="758" alt="image" src="https://github.com/user-attachments/assets/d5ec5e3b-a617-4ff6-b753-df740b8542be" />



## Testing

### Backend Unit and Integration Tests

Each Spring Boot service has its own Maven test suite.

```powershell
mvn -B -ntp -f services/farm-harvest-service/pom.xml clean verify

mvn -B -ntp -f services/data-feature-service/pom.xml clean verify

mvn -B -ntp -f services/forecast-planning-service/pom.xml clean verify
```

### Machine Learning Worker Tests

```powershell
cd services/yield-ml-worker

python -m pytest -v tests
```

### Frontend Tests and Production Build

```powershell
cd frontend

npm ci
npm test
npm run build
```

These commands provide local verification of the individual application components. The Jenkins pipeline automates the corresponding build and test activities.

---

## Continuous Integration with Jenkins

OliveSmart includes a declarative Jenkins pipeline defined in the root-level `Jenkinsfile`.

The pipeline automates environment verification, component builds, automated tests, coverage generation, code analysis and Docker-based integration checks.

### Pipeline Organization

The current pipeline follows a combination of sequential and parallel execution:

| Stage | Execution | Purpose |
|---|---|---|
| Checkout | Sequential | Retrieves the selected repository revision. |
| Verify Build Environment | Sequential | Checks Java, Maven, Python, Node.js, npm and Docker availability. |
| Build and Test All Components | Parallel | Builds and tests the three Java services, ML worker and frontend. |
| SonarQube Analysis | Parallel | Runs code analysis for the five application components. |
| Verify Quality Gates | Sequential | Checks the completion and Quality Gate status of all five SonarQube analyses. |
| Docker Compose Validation and Image Build | Sequential | Validates the Compose configuration and builds application images. |
| Docker Integration and Smoke Tests | Conditional | Starts the application stack and checks service health and HTTP availability. |
| Reporting and Cleanup | Always | Publishes test results, archives coverage reports and cleans up integration-test resources. |

### Automated Verification

The pipeline performs:

- Maven verification and JaCoCo coverage for the Java services.
- Pytest execution and coverage reporting for the Python worker.
- Frontend tests with Vitest and a production Next.js build.
- SonarQube analysis for all five application components.
- SonarQube Quality Gate verification.
- Docker Compose configuration validation and image building.
- Optional application startup and HTTP smoke tests.

Jenkins publishes JUnit-compatible test reports and archives the generated coverage reports.

### Jenkins Configuration

The current pipeline expects the following Jenkins configuration:

- A compatible Windows build agent.
- Java 21 and Maven 3.10.3.
- Python 3.11.
- Node.js and npm.
- Docker Engine and Docker Compose.
- A SonarQube server configuration named `SonarQube-Server`.
- A Jenkins secret-text credential named `sonarqube-token`.

The SonarQube server URL used in the current pipeline is configured as `http://localhost:9000`. Adapt it to the actual Jenkins execution environment when necessary.

The Docker integration stage can be controlled through the `RUN_DOCKER_INTEGRATION` pipeline parameter.

---

## Code Quality with SonarQube

SonarQube is used to analyze the application components independently.

The current Jenkins pipeline defines five analysis projects:

- `olivesmart-farm-harvest`
- `olivesmart-data-feature`
- `olivesmart-forecast-planning`
- `olivesmart-yield-ml-worker`
- `olivesmart-frontend`

The analysis uses the corresponding source code, test reports and coverage reports where available.

The pipeline subsequently checks the status of each Quality Gate. A failed analysis or a non-passing Quality Gate causes the verification stage to fail.

---

## Performance Testing with Apache JMeter

Apache JMeter is used to evaluate the response behavior of selected OliveSmart API operations under simulated concurrent requests.

The JMeter test plan is maintained separately from the Jenkins pipeline.

The documented test scenarios cover an authenticated API journey:

1. User authentication.
2. Retrieval of parcel information.
3. Retrieval of forecast information.

The test plan uses configurable parameters for the target host, port, user credentials, number of threads and loop count.

Typical configuration parameters include:

| Parameter | Purpose |
|---|---|
| `baseUrl` | Target application host |
| `port` | API port, 18081 by default |
| `username` | Test account username |
| `password` | Test account password |
| `threads` | Number of simulated concurrent users |
| `loops` | Number of iterations per thread |

Use dedicated test accounts and keep credentials outside the version-controlled JMeter plan.

The test results should be interpreted using metrics such as response time, throughput, error rate and the number of completed requests. The current scenarios represent API-level performance tests, not a complete end-to-end test of every business workflow.

---

## Monitoring with Prometheus and Grafana

The monitoring setup is intended to collect and visualize application metrics.

### Prometheus

Prometheus collects metrics exposed by the application services.

<img width="1372" height="717" alt="ArchitectureMicro drawio" src="https://github.com/user-attachments/assets/8005a12b-3e0b-41dd-9e59-7369d0fae81f" />

The documented metrics endpoints are:

| Component | Metrics endpoint |
|---|---|
| Farm and Harvest | `/actuator/prometheus` |
| Data and Feature | `/actuator/prometheus` |
| Forecast and Planning | `/actuator/prometheus` |
| Machine Learning Worker | `/metrics` |

Prometheus can be used to inspect the availability of configured scrape targets and retrieve application metrics.

### Grafana

Grafana provides dashboards for visualizing the collected metrics.

<img width="1600" height="716" alt="grafana" src="https://github.com/user-attachments/assets/c620afb1-6715-41ea-a033-e0d71028611b" />

The documented local access addresses are:

- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001

The monitoring configuration and dashboard provisioning should be started using the monitoring deployment files provided in the repository version being used.

The main application `docker-compose.yml` should not be assumed to start Prometheus and Grafana unless those services are explicitly included in that Compose configuration.

---

## Troubleshooting

### Check container status

```powershell
docker compose ps
```

### Inspect a service's logs

```powershell
docker compose logs --tail=100 farm-harvest-service
docker compose logs --tail=100 data-feature-service
docker compose logs --tail=100 forecast-planning-service
docker compose logs --tail=100 yield-ml-worker
docker compose logs --tail=100 frontend
```

### Verify PostGIS

```powershell
docker compose exec postgres psql -U olivesmart -d farm_harvest_db -c "SELECT PostGIS_Version();"
```

### Verify RabbitMQ

```powershell
docker compose exec rabbitmq rabbitmqctl status
```

### Rebuild the application

```powershell
docker compose down
docker compose up -d --build
```

Use `docker compose down -v` only when you intentionally want to delete persistent local data.

---

## Limitations

- The current machine learning model provides national-level yield estimates rather than parcel-level predictions.
- Forecast quality depends on the availability, consistency and historical coverage of the production and climatic datasets.
- The JMeter scenarios cover selected authenticated API operations and should not be interpreted as complete business-process performance testing.
- Monitoring and performance-test results depend on the configuration and execution environment used.

## License

OliveSmart is distributed under the Apache License 2.0.

See the `LICENSE` file for the complete licence terms.

Copyright 2026 OliveSmart contributors.
