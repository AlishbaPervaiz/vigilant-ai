# Dependencies - Vigilant AI

Every library below is either required by the spec (Section 5) or justified here with a one-line reason
for any supporting library. Versions are the ranges pinned in each `package.json` / `requirements.txt`;
run `npm install` / `pip install -r requirements.txt` and they resolve to the newest matching release.
(If you need exact reproducibility, commit the generated `package-lock.json` files.)

## Frontend (`frontend/package.json`)

| Library | Version | Why |
| --- | --- | --- |
| react, react-dom | ^18.3.1 | UI framework (spec) |
| react-router-dom | ^6.26.0 | Client-side routing + protected/role routes (spec) |
| axios | ^1.7.2 | HTTP client with interceptors for JWT/401 handling (spec) |
| bootstrap | ^5.3.3 | CSS framework for the SOC-style layout (spec) |
| recharts | ^2.12.7 | Dashboard/report charts (spec) |
| vite, @vitejs/plugin-react | ^5.4.0 / ^4.3.1 | Dev server + build (spec) |
| vitest | ^2.0.5 | Test runner: Vite-native and Jest-API-compatible, so frontend tests need no extra transform config - this is why Vitest + React Testing Library is used instead of Jest here |
| @testing-library/react, @testing-library/jest-dom, @testing-library/user-event | ^16 / ^6 / ^14 | Component tests (render, matchers, realistic user interaction) |
| jsdom | ^24.1.0 | DOM environment for Vitest component tests |

## Backend (`backend/package.json`)

| Library | Version | Why |
| --- | --- | --- |
| @nestjs/common/core/platform-express | ^10.3.8 | NestJS framework (spec) |
| @nestjs/config | ^3.2.2 | `.env` loading/validation support (spec supporting) |
| @nestjs/typeorm, typeorm | ^10.0.2 / ^0.3.20 | ORM + migrations (spec) |
| pg | ^8.12.0 | PostgreSQL driver for TypeORM (spec supporting) |
| class-validator, class-transformer | ^0.14.1 / ^0.5.1 | DTO validation + query transform (spec) |
| passport, @nestjs/passport, passport-jwt, @nestjs/jwt | ^0.7 / ^10 / ^4 / ^10 | JWT authentication strategy + signing (spec) |
| bcrypt | ^5.1.1 | Password hashing, cost 12 (spec requires bcrypt cost >= 10) |
| multer (via @nestjs/platform-express) | ^1.4.5-lts.1 | Multipart CSV upload parsing (spec supporting) |
| csv-parse | ^5.5.6 | Safe CSV parsing in the upload service (spec supporting: `@nestjs/axios` or axios for the AI client - plain `axios` ^1.7.2 is used) |
| dotenv | ^16.4.5 | Loads `backend/.env` for the app, CLI migrations and seed |
| @nestjs/throttler | ^6.2.1 | **Justified addition**: rate limiting on `/auth/login` and `/auth/register` (spec Section 15) |
| helmet | ^7.1.0 | **Justified addition**: standard security headers (spec Section 15) |
| reflect-metadata, rxjs | ^0.2.2 / ^7.8.1 | NestJS runtime requirements |
| jest, ts-jest, supertest, @nestjs/testing | ^29 / ^29 / ^7 / ^10 | Unit + e2e tests (spec: Jest + Supertest against real PostgreSQL) |
| typescript, ts-node, @nestjs/cli | ^5.4.5 / ^10.9.2 / ^10.3.2 | TypeScript build, seed/migration runners, `nest build` |
| @types/* | matching | Type definitions for express/multer/passport-jwt/bcrypt/jest/supertest |

## AI service (`ai-service/requirements.txt`, pinned)

| Library | Version | Why |
| --- | --- | --- |
| fastapi | ==0.111.0 | Inference API (spec) |
| uvicorn[standard] | ==0.30.1 | ASGI server (spec) |
| pydantic, pydantic-settings | ==2.7.4 / ==2.3.4 | Request validation + env config (spec) |
| pandas, numpy | ==2.2.2 / ==1.26.4 | Dataset inspection/preprocessing (spec) |
| scikit-learn | ==1.5.0 | Random Forest pipeline (spec) |
| joblib | ==1.4.2 | Single model-artifact serialization (spec) |
| pytest, httpx | ==8.2.2 / ==0.27.0 | Tests (spec: Pytest; httpx powers FastAPI's TestClient) |

No other libraries are used. In particular: no mock libraries in the app (test doubles exist only inside
tests), no PDF library (browser printing), and no state-management library beyond React Context (spec).
