
pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        timeout(time: 90, unit: 'MINUTES')
        timestamps()
    }

    parameters {
        booleanParam(
            name: 'RUN_DOCKER_INTEGRATION',
            defaultValue: false,
            description: 'Start the complete Docker Compose stack and run HTTP smoke tests.'
        )
    }

    stages {

        // ============================================================
        // 1. PREPARATION — SEQUENTIAL
        // ============================================================

        stage('Checkout') {
            steps {
                echo 'Checking out the revision selected by Jenkins SCM.'
                checkout scm
            }
        }

        stage('Verify Build Environment') {
            options {
                timeout(time: 5, unit: 'MINUTES')
            }
            steps {
                echo 'Verifying Java, Maven, Python, Node.js, npm and Docker.'

                bat '''@echo off

echo ========== JAVA ==========
where java
if errorlevel 1 exit /b 1
java -version
if errorlevel 1 exit /b 1
java -version 2>&1 | findstr /C:"21."
if errorlevel 1 (
    echo ERROR: Java 21 is required.
    exit /b 1
)

echo ========== MAVEN ==========
where mvn
if errorlevel 1 exit /b 1
mvn -version
if errorlevel 1 exit /b 1
mvn -version | findstr /C:"Apache Maven 3.10.3"
if errorlevel 1 (
    echo ERROR: Maven 3.10.3 is required.
    exit /b 1
)

echo ========== PYTHON ==========
where python
if errorlevel 1 exit /b 1
python -c "import sys; print(sys.version); assert sys.version_info[:2] == (3, 11), 'Python 3.11 is required'"
if errorlevel 1 exit /b 1

echo ========== NODE ==========
where node
if errorlevel 1 exit /b 1
node --version
if errorlevel 1 exit /b 1

echo ========== NPM ==========
where npm.cmd
if errorlevel 1 exit /b 1
call npm.cmd --version
if errorlevel 1 exit /b 1

echo ========== DOCKER ==========
where docker
if errorlevel 1 (
    echo ERROR: Docker CLI is not installed or not on PATH.
    exit /b 1
)
docker --version
if errorlevel 1 exit /b 1
docker compose version
if errorlevel 1 exit /b 1
docker info
if errorlevel 1 (
    echo ERROR: Docker Engine is not running or Jenkins cannot access it.
    exit /b 1
)
'''
            }
        }


        // ============================================================
        // 2. BUILD + UNIT TESTS + COVERAGE — PARALLEL
        // ============================================================

        stage('Build and Test All Components') {
            failFast true

            parallel {

                stage('Farm Harvest: build and tests') {
                    options {
                        timeout(time: 30, unit: 'MINUTES')
                    }
                    steps {
                        echo 'Farm Harvest: Maven verification and JaCoCo coverage.'

                        bat '''@echo off
call mvn -B -ntp -f services/farm-harvest-service/pom.xml clean verify
exit /b %ERRORLEVEL%
'''
                    }
                }


                stage('Data Feature: build and tests') {
                    options {
                        timeout(time: 30, unit: 'MINUTES')
                    }
                    steps {
                        echo 'Data Feature: Maven verification, dataset tests and JaCoCo coverage.'

                        bat '''@echo off
call mvn -B -ntp -f services/data-feature-service/pom.xml clean verify
exit /b %ERRORLEVEL%
'''
                    }
                }


                stage('Forecast Planning: build and tests') {
                    options {
                        timeout(time: 30, unit: 'MINUTES')
                    }
                    steps {
                        echo 'Forecast Planning: Maven verification and JaCoCo coverage.'

                        bat '''@echo off
call mvn -B -ntp -f services/forecast-planning-service/pom.xml clean verify
exit /b %ERRORLEVEL%
'''
                    }
                }


                stage('Yield ML Worker: build and tests') {
                    options {
                        timeout(time: 30, unit: 'MINUTES')
                    }
                    steps {
                        echo 'Yield ML Worker: installing Python dependencies and running pytest with coverage.'

                        dir('services/yield-ml-worker') {
                            bat '''@echo off

python -m venv .venv
if errorlevel 1 exit /b 1

call .venv\\Scripts\\python.exe -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 exit /b 1

if not exist test-results mkdir test-results

call .venv\\Scripts\\python.exe -m pytest -v --cov=app --cov-report=xml:coverage.xml --junitxml=test-results\\pytest-results.xml tests
if errorlevel 1 exit /b 1
'''
                        }
                    }
                }


                stage('Frontend: install, test and build') {
                    options {
                        timeout(time: 30, unit: 'MINUTES')
                    }
                    steps {
                        echo 'Frontend: npm installation, Vitest coverage and Next.js production build.'

                        dir('frontend') {
                            bat '''@echo off

call npm.cmd ci --no-audit --no-fund
if errorlevel 1 exit /b 1

if not exist test-results mkdir test-results

call npm.cmd test -- --coverage --reporter=junit --outputFile=test-results/vitest-results.xml
if errorlevel 1 exit /b 1

call npm.cmd run build
if errorlevel 1 exit /b 1
'''
                        }
                    }
                }
            }
        }


        // ============================================================
        // 3. SONARQUBE — SEQUENTIAL ANALYSIS + QUALITY GATES
        // ============================================================

        stage('Farm Harvest: SonarQube analysis') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Analyzing Farm Harvest with its dedicated SonarQube project.'

                withSonarQubeEnv('SonarQube') {
                    bat '''@echo off
call mvn -B -ntp -f services/farm-harvest-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-farm-harvest -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml
exit /b %ERRORLEVEL%
'''
                }
            }
        }

        stage('Farm Harvest: Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }


        stage('Data Feature: SonarQube analysis') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Analyzing Data Feature with its dedicated SonarQube project.'

                withSonarQubeEnv('SonarQube') {
                    bat '''@echo off
call mvn -B -ntp -f services/data-feature-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-data-feature -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml
exit /b %ERRORLEVEL%
'''
                }
            }
        }

        stage('Data Feature: Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }


        stage('Forecast Planning: SonarQube analysis') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Analyzing Forecast Planning with its dedicated SonarQube project.'

                withSonarQubeEnv('SonarQube') {
                    bat '''@echo off
call mvn -B -ntp -f services/forecast-planning-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-forecast-planning -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml
exit /b %ERRORLEVEL%
'''
                }
            }
        }

        stage('Forecast Planning: Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }


        stage('Yield ML Worker: SonarQube analysis') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Analyzing Python ML Worker with SonarQube.'

                script {
                    def scannerHome = tool 'SonarQube-Server'

                    withSonarQubeEnv('SonarQube') {
                        dir('services/yield-ml-worker') {
                            bat """
"${scannerHome}\\bin\\sonar-scanner.bat" ^
-Dsonar.projectKey=olivesmart-yield-ml-worker ^
-Dsonar.projectName=olivesmart-yield-ml-worker ^
-Dsonar.sources=app ^
-Dsonar.tests=tests ^
-Dsonar.python.version=3.11 ^
-Dsonar.python.coverage.reportPaths=coverage.xml ^
-Dsonar.exclusions=**/__pycache__/**,**/.venv/**,**/models/**
"""
                        }
                    }
                }
            }
        }

        stage('Yield ML Worker: Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }


        stage('Frontend: SonarQube analysis') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Analyzing frontend TypeScript and JavaScript with SonarQube.'

                script {
                    def scannerHome = tool 'SonarQube-Server'

                    withSonarQubeEnv('SonarQube') {
                        dir('frontend') {
                            bat """
"${scannerHome}\\bin\\sonar-scanner.bat" ^
-Dsonar.projectKey=olivesmart-frontend ^
-Dsonar.projectName=olivesmart-frontend ^
-Dsonar.sources=src ^
-Dsonar.tests=src/__tests__ ^
-Dsonar.test.inclusions=src/__tests__/**/*.test.ts ^
-Dsonar.exclusions=src/__tests__/**,**/node_modules/**,**/.next/**,**/coverage/**,**/test-results/** ^
-Dsonar.javascript.lcov.reportPaths=coverage/lcov.info
"""
                        }
                    }
                }
            }
        }

        stage('Frontend: Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }


        // ============================================================
        // 4. DOCKER — VALIDATE + BUILD IMAGES
        // ============================================================

        stage('Docker: Compose validation and image build') {
            options {
                timeout(time: 30, unit: 'MINUTES')
            }
            steps {
                echo 'Validating the Docker Compose configuration and building all service images.'

                bat '''@echo off

docker compose config -q
if errorlevel 1 (
    echo ERROR: Docker Compose configuration is invalid.
    exit /b 1
)

docker compose build --parallel
if errorlevel 1 (
    echo ERROR: One or more Docker images failed to build.
    exit /b 1
)
'''
            }
        }


        // ============================================================
        // 5. OPTIONAL DOCKER INTEGRATION TEST
        // ============================================================

        stage('Docker: start stack and smoke tests') {
            when {
                expression {
                    return params.RUN_DOCKER_INTEGRATION
                }
            }

            options {
                timeout(time: 20, unit: 'MINUTES')
            }

            steps {
                echo 'Starting the application stack and checking service health.'

                bat '''@echo off

docker compose -p olivesmart-ci-%BUILD_NUMBER% up -d --wait --wait-timeout 180
if errorlevel 1 (
    echo ERROR: Docker Compose could not start all services successfully.
    docker compose -p olivesmart-ci-%BUILD_NUMBER% ps
    exit /b 1
)

echo ========== SERVICE STATUS ==========
docker compose -p olivesmart-ci-%BUILD_NUMBER% ps

echo ========== FARM HARVEST ==========
curl.exe --fail --silent --show-error --retry 10 --retry-delay 3 --retry-connrefused http://localhost:18081/actuator/health
if errorlevel 1 exit /b 1

echo ========== DATA FEATURE ==========
curl.exe --fail --silent --show-error --retry 10 --retry-delay 3 --retry-connrefused http://localhost:8082/actuator/health
if errorlevel 1 exit /b 1

echo ========== FORECAST PLANNING ==========
curl.exe --fail --silent --show-error --retry 10 --retry-delay 3 --retry-connrefused http://localhost:8083/actuator/health
if errorlevel 1 exit /b 1

echo ========== YIELD ML WORKER ==========
curl.exe --fail --silent --show-error --retry 10 --retry-delay 3 --retry-connrefused http://localhost:8090/health
if errorlevel 1 exit /b 1

echo ========== FRONTEND ==========
curl.exe --fail --silent --show-error --retry 10 --retry-delay 3 --retry-connrefused http://localhost:3000/
if errorlevel 1 exit /b 1

echo All Docker smoke tests passed.
'''
            }
        }
    }


    // ================================================================
    // 6. REPORTING + CLEANUP — ALWAYS
    // ================================================================

    post {
        always {
            echo 'Publishing automated test results.'

            junit testResults: 'services/farm-harvest-service/target/surefire-reports/TEST-*.xml',
                  allowEmptyResults: true

            junit testResults: 'services/data-feature-service/target/surefire-reports/TEST-*.xml',
                  allowEmptyResults: true

            junit testResults: 'services/forecast-planning-service/target/surefire-reports/TEST-*.xml',
                  allowEmptyResults: true

            junit testResults: 'services/yield-ml-worker/test-results/pytest-results.xml',
                  allowEmptyResults: true

            junit testResults: 'frontend/test-results/vitest-results.xml',
                  allowEmptyResults: true

            echo 'Archiving generated coverage reports.'

            archiveArtifacts artifacts: '''
                services/farm-harvest-service/target/site/jacoco/**,
                services/data-feature-service/target/site/jacoco/**,
                services/forecast-planning-service/target/site/jacoco/**,
                services/yield-ml-worker/coverage.xml,
                frontend/coverage/**
            ''',
            allowEmptyArchive: true

            script {
                if (params.RUN_DOCKER_INTEGRATION) {
                    echo 'Cleaning up Docker integration-test containers, networks and volumes.'

                    bat(
                        returnStatus: true,
                        script: '''@echo off
docker compose -p olivesmart-ci-%BUILD_NUMBER% down --volumes --remove-orphans
'''
                    )
                }
            }
        }
    }
}
