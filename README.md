# My Docker Web App

A small, responsive HTML/CSS/JavaScript app based on the book's example. It includes a click counter, a reset button, and a background color changer.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file server.

## Run with Docker

```sh
docker build -t my-docker-webapp .
docker run --rm -p 8081:80 my-docker-webapp
```

Open <http://localhost:8081>.

## CI/CD pipeline

The `Jenkinsfile` runs SonarQube analysis and its quality gate before building an image. Trivy then blocks images with HIGH or CRITICAL vulnerabilities. Passing images are pushed to Docker Hub and deployed on port 8081.

Configure Jenkins with:

- The Pipeline, Docker Pipeline, SonarQube Scanner, and Credentials plugins
- A SonarQube installation named `SonarQubeLocal`, with a webhook pointing to `http://<jenkins-url>/sonarqube-webhook/`
- A SonarQube Scanner tool named `SonarQubeScanner`
- A username/password credential named `dockerhub-credentials`
- Docker and Trivy installed and available to the Jenkins agent
- A build parameter named `DOCKERHUB_IMAGE`, such as `your-dockerhub-user/my-docker-webapp`

The deploy stage runs on the Jenkins agent and maps the app to port 8081. Ensure that port is available and that the agent is authorized to run Docker.
