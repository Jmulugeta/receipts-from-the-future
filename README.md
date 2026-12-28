# Receipts From the Future

A mobile-first purchase reflection tool for students. It calculates work time and optional budget context without sign-up or storing financial inputs.

## Requirements

- Java 17 or newer
- Maven 3.9+
- Node.js 20.19+ or 22.12+

## Run the backend

```sh
cd backend
mvn spring-boot:run
```

The API listens on `http://localhost:8080`.

## Run the frontend

In a second terminal:

```sh
cd frontend
npm install
npm run dev
```

Open the local URL Vite prints. Vite proxies `/api` requests to the backend on port 8080.

## Run backend tests

```sh
cd backend
mvn test
```

Financial inputs are held in browser memory only. The backend does not persist them or log request bodies.
