# Receipts From the Future

A mobile-first purchase reflection tool for students. It calculates work time and optional budget context without sign-up or storing financial inputs.

## Requirements

- Java 17 or newer.
- Node.js 20.19+ or 22.12+

## Run the backend

From the repository root in Windows PowerShell:

```powershell
Set-Location .\backend
.\mvnw.cmd spring-boot:run
```

The Maven Wrapper downloads Maven 3.10.3 on its first run. Java and an internet connection are needed; you do not need to install Maven separately. The API listens on `http://localhost:8080`.

## Run the frontend

In a second PowerShell window, from the repository root:

```powershell
Set-Location .\frontend
npm.cmd install
npm.cmd run dev
```

Open the local URL Vite prints. Vite proxies `/api` requests to the backend on port 8080.

## Deploy to Render

Create one Render Web Service for this repository and select the Docker runtime. Keep the repository root as the service root so Render uses the root `Dockerfile`. The image builds the Vite app, packages it into Spring Boot's static resources, and serves both the app and `/api` from the same service. Spring Boot listens on Render's `PORT` environment variable, with `8080` as the local default.

## Run backend tests

```powershell
Set-Location .\backend
.\mvnw.cmd test
```

## Run frontend tests

```powershell
Set-Location .\frontend
npm.cmd test
```

Financial inputs are held in browser memory only. The backend does not persist them or log request bodies.
