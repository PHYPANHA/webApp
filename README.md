# Little Library

A private, responsive PDF bookshelf. Import books you have downloaded or copied to your device, read them in the browser, and revisit recently opened books or your reading history.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file server. Choose **Add a book** to pick PDF files from your device; the app does not scan your Downloads or other folders automatically. Books and reading history are stored in this browser using IndexedDB. No account or network connection is needed.

Removing a book takes it out of the app's library but does not delete the original file from your device. Browser storage can be cleared by your browser settings, so keep important PDFs backed up in your usual files.

## Run with Docker

```sh
docker build -t little-library .
docker run --rm -p 8081:80 little-library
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
- A build parameter named `DOCKERHUB_IMAGE`, such as `your-dockerhub-user/little-library`

The deploy stage runs on the Jenkins agent and maps the app to port 8081. Ensure that port is available and that the agent is authorized to run Docker.
