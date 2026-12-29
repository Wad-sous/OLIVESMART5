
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
            defaultValue: true,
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
        // 3. SONARQUBE — FIVE PARALLEL ANALYSES
        // ============================================================

        stage('SonarQube: Parallel Analysis') {
            failFast false

            parallel {

                stage('Farm Harvest: SonarQube') {
                    options {
                        timeout(time: 15, unit: 'MINUTES')
                    }
                    steps {
                        withCredentials([
                            string(credentialsId: 'sonarqube-token', variable: 'SONAR_TOKEN')
                        ]) {
                            withEnv(['SONAR_HOST_URL=http://localhost:9000']) {
                                bat '''@echo off
call mvn -B -ntp -f services/farm-harvest-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-farm-harvest -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml -Dsonar.scanner.metadataFilePath=%WORKSPACE%\services\farm-harvest-service\target\sonar-report-task.txt -Dsonar.host.url=%SONAR_HOST_URL% -Dsonar.token=%SONAR_TOKEN%
if errorlevel 1 exit /b 1
'''
                            }
                        }
                    }
                }

                stage('Data Feature: SonarQube') {
                    options {
                        timeout(time: 15, unit: 'MINUTES')
                    }
                    steps {
                        withCredentials([
                            string(credentialsId: 'sonarqube-token', variable: 'SONAR_TOKEN')
                        ]) {
                            withEnv(['SONAR_HOST_URL=http://localhost:9000']) {
                                bat '''@echo off
call mvn -B -ntp -f services/data-feature-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-data-feature -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml -Dsonar.scanner.metadataFilePath=%WORKSPACE%\services\data-feature-service\target\sonar-report-task.txt -Dsonar.host.url=%SONAR_HOST_URL% -Dsonar.token=%SONAR_TOKEN%
if errorlevel 1 exit /b 1
'''
                            }
                        }
                    }
                }

                stage('Forecast Planning: SonarQube') {
                    options {
                        timeout(time: 15, unit: 'MINUTES')
                    }
                    steps {
                        withCredentials([
                            string(credentialsId: 'sonarqube-token', variable: 'SONAR_TOKEN')
                        ]) {
                            withEnv(['SONAR_HOST_URL=http://localhost:9000']) {
                                bat '''@echo off
call mvn -B -ntp -f services/forecast-planning-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-forecast-planning -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml -Dsonar.scanner.metadataFilePath=%WORKSPACE%\services\forecast-planning-service\target\sonar-report-task.txt -Dsonar.host.url=%SONAR_HOST_URL% -Dsonar.token=%SONAR_TOKEN%
if errorlevel 1 exit /b 1
'''
                            }
                        }
                    }
                }

                stage('Yield ML Worker: SonarQube') {
                    options {
                        timeout(time: 15, unit: 'MINUTES')
                    }
                    steps {
                        script {
                            def scannerHome = tool 'SonarQube-Server'

                            withCredentials([
                                string(credentialsId: 'sonarqube-token', variable: 'SONAR_TOKEN')
                            ]) {
                                withEnv(['SONAR_HOST_URL=http://localhost:9000']) {
                                    dir('services/yield-ml-worker') {
                                        bat """
"${scannerHome}\\bin\\sonar-scanner.bat" ^
-Dsonar.projectKey=olivesmart-yield-ml-worker ^
-Dsonar.projectName=olivesmart-yield-ml-worker ^
-Dsonar.sources=app ^
-Dsonar.tests=tests ^
-Dsonar.python.version=3.11 ^
-Dsonar.python.coverage.reportPaths=coverage.xml ^
-Dsonar.exclusions=**/__pycache__/**,**/.venv/**,**/models/** ^
-Dsonar.scanner.metadataFilePath=%WORKSPACE%\services\yield-ml-worker\sonar-report-task.txt ^
-Dsonar.host.url=%SONAR_HOST_URL% ^
-Dsonar.token=%SONAR_TOKEN%
if errorlevel 1 exit /b 1
"""
                                    }
                                }
                            }
                        }
                    }
                }

                stage('Frontend: SonarQube') {
                    options {
                        timeout(time: 15, unit: 'MINUTES')
                    }
                    steps {
                        script {
                            def scannerHome = tool 'SonarQube-Server'

                            withCredentials([
                                string(credentialsId: 'sonarqube-token', variable: 'SONAR_TOKEN')
                            ]) {
                                withEnv(['SONAR_HOST_URL=http://localhost:9000']) {
                                    dir('frontend') {
                                        bat """
"${scannerHome}\\bin\\sonar-scanner.bat" ^
-Dsonar.projectKey=olivesmart-frontend ^
-Dsonar.projectName=olivesmart-frontend ^
-Dsonar.sources=src ^
-Dsonar.tests=src/__tests__ ^
-Dsonar.test.inclusions=src/__tests__/**/*.test.ts ^
-Dsonar.exclusions=src/__tests__/**,**/node_modules/**,**/.next/**,**/coverage/**,**/test-results/** ^
-Dsonar.javascript.lcov.reportPaths=coverage/lcov.info ^
-Dsonar.scanner.metadataFilePath=%WORKSPACE%\frontend\sonar-report-task.txt ^
-Dsonar.host.url=%SONAR_HOST_URL% ^
-Dsonar.token=%SONAR_TOKEN%
if errorlevel 1 exit /b 1
"""
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }


        // ============================================================
        // 4. SONARQUBE — VERIFY ALL FIVE QUALITY GATES
        // ============================================================

        stage('SonarQube: Verify All Quality Gates') {
            options {
                timeout(time: 15, unit: 'MINUTES')
            }

            steps {
                withCredentials([
                    string(credentialsId: 'sonarqube-token', variable: 'SONAR_TOKEN')
                ]) {
                    powershell '''
$ErrorActionPreference = "Stop"

$reportFiles = @(
    "services/farm-harvest-service/target/sonar-report-task.txt",
    "services/data-feature-service/target/sonar-report-task.txt",
    "services/forecast-planning-service/target/sonar-report-task.txt",
    "services/yield-ml-worker/sonar-report-task.txt",
    "frontend/sonar-report-task.txt"
)

$headers = @{
    Authorization = "Basic " + [Convert]::ToBase64String(
        [Text.Encoding]::ASCII.GetBytes(($env:SONAR_TOKEN + ":"))
    )
}

$tasks = @()

# Read the individual task ID produced by each scanner.
foreach ($file in $reportFiles) {
    if (-not (Test-Path $file)) {
        throw "SonarQube task report not found: $file"
    }

    $properties = @{}

    Get-Content $file | ForEach-Object {
        if ($_ -match "=") {
            $parts = $_ -split "=", 2
            $properties[$parts[0]] = $parts[1]
        }
    }

    if (-not $properties["ceTaskId"] -or -not $properties["serverUrl"]) {
        throw "Invalid SonarQube task report: $file"
    }

    $tasks += [PSCustomObject]@{
        Name       = $file
        TaskId     = $properties["ceTaskId"]
        ServerUrl  = $properties["serverUrl"].TrimEnd("/")
        Status     = "PENDING"
        AnalysisId = $null
    }

    Write-Host "Registered SonarQube task: $($properties['ceTaskId'])"
}

# Poll all five Compute Engine tasks together.
$elapsed = 0
$maxWaitSeconds = 600

while (($tasks | Where-Object { $_.Status -eq "PENDING" }).Count -gt 0) {

    if ($elapsed -ge $maxWaitSeconds) {
        throw "Timed out waiting for SonarQube analyses to finish."
    }

    foreach ($task in $tasks) {
        if ($task.Status -ne "PENDING") {
            continue
        }

        $uri = "$($task.ServerUrl)/api/ce/task?id=$($task.TaskId)"

        $response = Invoke-RestMethod `
            -Uri $uri `
            -Headers $headers `
            -Method Get

        $status = $response.task.status

        if ($status -eq "SUCCESS") {
            $task.Status = "SUCCESS"
            $task.AnalysisId = $response.task.analysisId
            Write-Host "Analysis completed: $($task.Name)"
        }
        elseif ($status -eq "FAILED" -or $status -eq "CANCELED") {
            throw "SonarQube analysis failed: $($task.Name) — $status"
        }
    }

    if (($tasks | Where-Object { $_.Status -eq "PENDING" }).Count -gt 0) {
        Start-Sleep -Seconds 5
        $elapsed += 5
    }
}

# Check the Quality Gate of each completed analysis.
$gateFailed = $false

foreach ($task in $tasks) {
    $uri = "$($task.ServerUrl)/api/qualitygates/project_status?analysisId=$($task.AnalysisId)"

    $response = Invoke-RestMethod `
        -Uri $uri `
        -Headers $headers `
        -Method Get

    $gateStatus = $response.projectStatus.status

    Write-Host "----------------------------------------"
    Write-Host "Project task: $($task.Name)"
    Write-Host "Quality Gate: $gateStatus"

    if ($gateStatus -ne "OK") {
        $gateFailed = $true
        Write-Host "FAILED: Quality Gate did not pass."
    }
}

if ($gateFailed) {
    throw "At least one SonarQube Quality Gate failed."
}

Write-Host "All five SonarQube Quality Gates passed."
'''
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
                echo 'Validating Compose and building all application images.'

                bat '''@echo off

        docker compose -p olivesmart-ci-%BUILD_NUMBER% config -q
        if errorlevel 1 exit /b 1

        docker compose -p olivesmart-ci-%BUILD_NUMBER% build --parallel
        if errorlevel 1 exit /b 1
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
