pipeline {
    agent any

    tools {
        sonarQubeScanner 'SonarQubeScanner'
    }

    environment {
        SONARQUBE_SERVER = 'SonarQubeLocal'
        DOCKERHUB_CREDENTIALS = 'dockerhub-credentials'
        DOCKERHUB_IMAGE = "${params.DOCKERHUB_IMAGE}"
        APP_CONTAINER = 'my-webapp-container'
    }

    parameters {
        string(
            name: 'DOCKERHUB_IMAGE',
            defaultValue: '',
            description: 'Docker Hub image, for example username/my-docker-webapp'
        )
    }

    stages {
        stage('Validate configuration') {
            steps {
                script {
                    if (!params.DOCKERHUB_IMAGE?.trim() ||
                        !(params.DOCKERHUB_IMAGE ==~ /^[a-z0-9]+(?:[._-][a-z0-9]+)*\/[a-z0-9]+(?:[._-][a-z0-9]+)*$/)) {
                        error('Set DOCKERHUB_IMAGE to a valid Docker Hub image name (username/repository).')
                    }
                }
            }
        }

        stage('SonarQube analysis') {
            steps {
                withSonarQubeEnv(env.SONARQUBE_SERVER) {
                    sh 'sonar-scanner'
                }
            }
        }

        stage('SonarQube quality gate') {
            steps {
                timeout(time: 5, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Build image') {
            steps {
                sh 'docker build --pull -t "$DOCKERHUB_IMAGE:$BUILD_NUMBER" .'
            }
        }

        stage('Trivy vulnerability scan') {
            steps {
                sh 'trivy image --severity HIGH,CRITICAL --exit-code 1 "$DOCKERHUB_IMAGE:$BUILD_NUMBER"'
            }
        }

        stage('Push image') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: env.DOCKERHUB_CREDENTIALS,
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh '''
                        set +x
                        printf '%s' "$DOCKER_PASS" | docker login --username "$DOCKER_USER" --password-stdin
                        docker tag "$DOCKERHUB_IMAGE:$BUILD_NUMBER" "$DOCKERHUB_IMAGE:latest"
                        docker push "$DOCKERHUB_IMAGE:$BUILD_NUMBER"
                        docker push "$DOCKERHUB_IMAGE:latest"
                    '''
                }
            }
        }

        stage('Deploy container') {
            steps {
                sh '''
                    docker rm --force "$APP_CONTAINER" 2>/dev/null || true
                    docker run --detach --name "$APP_CONTAINER" --publish 8081:80 "$DOCKERHUB_IMAGE:$BUILD_NUMBER"
                '''
            }
        }
    }

    post {
        always {
            sh 'docker logout || true'
        }
        success {
            echo 'Pipeline succeeded. The app is available at http://localhost:8081.'
        }
    }
}
