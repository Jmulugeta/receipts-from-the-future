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

## Local Supabase sign-in setup

Email and password sign-in uses Supabase Auth. In the Supabase dashboard, leave email confirmation disabled as requested and copy the project's publishable key (or legacy anon key).

Create these local files by copying the examples:

```powershell
Copy-Item .\frontend\.env.example .\frontend\.env.local
Copy-Item .\backend\.env.example .\backend\.env.local
```

In `frontend/.env.local`, set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to the publishable key. The frontend also accepts `VITE_SUPABASE_ANON_KEY` if the dashboard only provides the legacy anon key. Restart Vite after changing this file.

In `backend/.env.local`, set `SUPABASE_URL` to the same project URL. If the current JWT signing key in Supabase Settings → JWT Keys is legacy HS256, set `SUPABASE_JWT_SECRET` to that server-side secret. Leave it blank for an asymmetric signing key; Spring verifies those tokens using the project's public JWKS endpoint. Never put the JWT secret or a service role key in the frontend file.

The frontend account menu supports sign-up, sign-in, and sign-out. After sign-in it calls the protected `/api/auth/me` endpoint so the UI can confirm Spring Security accepted the token. Receipt calculations remain available without an account. This phase does not save receipts or connect Spring Boot to Postgres.

The local env files are ignored by Git. Do not commit them or paste their secrets into chat.

## Deploy to Render

Create one Render Web Service for this repository and select the Docker runtime. Keep the repository root as the service root so Render uses the root `Dockerfile`. The image builds the Vite app, packages it into Spring Boot's static resources, and serves both the app and `/api` from the same service. Spring Boot listens on Render's `PORT` environment variable, with `8080` as the local default.

For Supabase sign-in on Render, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) as Render environment variables so they are available while the frontend is built. Set `SUPABASE_URL` at runtime as well, and set `SUPABASE_JWT_SECRET` only for legacy HS256 signing. The publishable/anon key is intended for browser use; never set a service role key as a Vite variable.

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
