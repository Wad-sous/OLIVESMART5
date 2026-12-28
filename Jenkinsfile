pipeline {
    agent any

    options {
        // Bound the whole job so a hung build or external service cannot run forever.
        timeout(time: 45, unit: 'MINUTES')
    }

    stages {
        stage('Checkout') {
            steps {
                echo 'Checking out the revision selected by Jenkins SCM.'
                checkout scm
            }
        }

        stage('Verify Java and Maven') {
            options {
                timeout(time: 2, unit: 'MINUTES')
            }
            steps {
                echo 'Checking that Java 21 and Maven are available on this Windows agent.'
                bat '''@echo off
where java >nul 2>nul
if errorlevel 1 (
    echo ERROR: Java was not found on PATH. Configure the Jenkins agent with Java 21.
    exit /b 1
)
where mvn >nul 2>nul
if errorlevel 1 (
    echo ERROR: Maven was not found on PATH. Configure the Jenkins agent with Maven 3.10.3.
    exit /b 1
)
echo --- Java version ---
java -version
if errorlevel 1 exit /b 1
echo --- Maven version ---
mvn -version
if errorlevel 1 exit /b 1
'''
            }
        }

        stage('Verify Python') {
            options {
                timeout(time: 2, unit: 'MINUTES')
            }
            steps {
                echo 'Checking that Python 3.11 is available on the Jenkins Windows agent.'
                bat '''@echo off
where python
if errorlevel 1 (
    echo ERROR: Python was not found on PATH.
    exit /b 1
)
python -c "import sys; print(sys.version); assert sys.version_info[:2] == (3, 11), 'Python 3.11 is required'"
if errorlevel 1 exit /b 1
'''
            }
        }

        stage('Farm Harvest: build and tests') {
            options {
                timeout(time: 30, unit: 'MINUTES')
            }
            steps {
                echo 'Running Farm Harvest clean verify. No Docker services are started.'
                bat '''@echo off
call mvn -B -ntp -f services/farm-harvest-service/pom.xml clean verify
exit /b %ERRORLEVEL%
'''
            }
        }

        stage('Farm Harvest: SonarQube analysis') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Analyzing only the Farm Harvest service with the configured SonarQube installation.'
                withSonarQubeEnv('SonarQube') {
                    bat '''@echo off
call mvn -B -ntp -f services/farm-harvest-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:3.11.0.3922:sonar -Dsonar.projectKey=olivesmart-farm-harvest -Dsonar.sources=src/main/java -Dsonar.tests=src/test/java -Dsonar.java.binaries=target/classes -Dsonar.junit.reportPaths=target/surefire-reports
exit /b %ERRORLEVEL%
'''
                }
            }
        }

        stage('Farm Harvest: Quality Gate') {
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Waiting for SonarQube to evaluate the Farm Harvest analysis.'
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }


        stage('Data Feature: build and tests') {
            options {
                timeout(time: 30, unit: 'MINUTES')
            }
            steps {
                echo 'Running Data Feature clean verify, including its dataset-based tests and JaCoCo report.'
                bat '''@echo off
call mvn -B -ntp -f services/data-feature-service/pom.xml clean verify
exit /b %ERRORLEVEL%
'''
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
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Waiting for the Data Feature SonarQube Quality Gate.'
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Forecast Planning: build and tests') {
            options {
                timeout(time: 30, unit: 'MINUTES')
            }
            steps {
                echo 'Running Forecast Planning clean verify, including tests and JaCoCo report.'
                bat '''@echo off
call mvn -B -ntp -f services/forecast-planning-service/pom.xml clean verify
exit /b %ERRORLEVEL%
'''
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
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Waiting for the Forecast Planning SonarQube Quality Gate.'
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Yield ML Worker: build and tests') {
            options {
                timeout(time: 30, unit: 'MINUTES')
            }
            steps {
                echo 'Installing Python dependencies and running Yield ML Worker tests.'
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
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Waiting for the Python ML Worker Quality Gate.'
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Frontend: install, test and build') {
            options {
                timeout(time: 30, unit: 'MINUTES')
            }
            steps {
                echo 'Installing frontend dependencies, running Vitest tests and building Next.js.'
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
            options {
                timeout(time: 10, unit: 'MINUTES')
            }
            steps {
                echo 'Waiting for the frontend SonarQube Quality Gate.'
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

    }

    post {
        always {
            echo 'Publishing Farm Harvest, Data Feature and Forecast Planning Surefire test results.'
            junit testResults: 'services/farm-harvest-service/target/surefire-reports/TEST-*.xml', allowEmptyResults: true
            junit testResults: 'services/data-feature-service/target/surefire-reports/TEST-*.xml', allowEmptyResults: true
            junit testResults: 'services/forecast-planning-service/target/surefire-reports/TEST-*.xml', allowEmptyResults: true
            junit testResults: 'services/yield-ml-worker/test-results/pytest-results.xml', allowEmptyResults: true
            junit testResults: 'frontend/test-results/vitest-results.xml', allowEmptyResults: true
        }
    }

}
// changing jenkinsfile to test the new pipeline syntax