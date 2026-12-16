# Technical Skills Matrix (Evidence-Based) — `DayanandD`

**Confidence Scale:**
1. **Strong Evidence:** Multiple real implementations or substantial production-grade usage.
2. **Verified Experience:** At least one meaningful, inspected implementation.
3. **Basic Exposure:** Limited, early, or experimental implementation.
4. **Unverified:** Mentioned in docs only or authored by collaborators — **excluded from profile README**.

---

## 1. Programming Languages

| Skill | Confidence | Evidence Repositories | Key File Paths | Usage Depth |
|---|---|---|---|---|
| **C#** | **Strong Evidence** | `Auton_DineOS`, `Auton_QaAssist_Backend`, `Auton_HMS`, `build-flow-backend`, `ChangeGuard-Codebase`, `stackmatrix-backend`, `.NetCleanArchDapper`, `StudyPilot` | `src/**/*.csproj`, `Program.cs`, Domain/Application/Infrastructure layers | Primary backend language (.NET 8, 9, 10) |
| **TypeScript** | **Strong Evidence** | `Auton_QaAssist_UI`, `qasist-frontend`, `stackmatrix-frontend`, `Auton_AMS`, `JobPilot`, `StudyPilot`, `ChangeGuard-Codebase`, `21-Skill-Up` | `package.json`, `tsconfig.json`, `src/**/*.tsx`, `editors/vscode/` | Primary web frontend & VS Code extension language |
| **SQL / PLpgSQL** | **Strong Evidence** | `Auton_QaAssist_Backend`, `qasist-docs`, `Auton_DineOS`, `.NetCleanArchDapper`, `ChangeGuard-Codebase` | `database/11-rls/*.sql`, `database/08-functions/*.sql`, `database/tables/01_tables.sql` | Schema design, RLS policies, functions, triggers, indexes |
| **Dart** | **Strong Evidence** | `Auton_POS`, `Auton_HMS`, `build-flow-mobile` | `pubspec.yaml`, `lib/**/*.dart`, `test/**/*.dart` | Offline-first Flutter mobile apps |
| **JavaScript** | **Strong Evidence** | `Auton_DineOS`, `Auton_HMS`, `Lerning_curve`, `Dayanand_`, `MovieFlex` | `package.json`, `src/**/*.js` | Frontend & utility scripting |
| **HTML / CSS / SCSS** | **Strong Evidence** | `Auton_DineOS`, `StudyPilot`, `anic-digital`, `Yash-Industries` | `src/**/*.html`, `*.css`, `*.scss` | UI layouts, Tailwind, responsive styling |
| **Java** | **Verified Experience** | `AI_Learning_Platform`, `21skillup`, `Lerning_curve`, `Chatbot-Re-indexing-System` | `pom.xml`, `backend/pom.xml`, `src/**/*.java` | Spring Boot REST APIs & JPA |
| **Python** | **Verified Experience** | `Auton_POS`, `ChangeGuard`, `JobPilot`, `Auton_DineOS` | `scripts/*.py`, `ChangeGuard/` | Tooling, release/automation scripts |
| **PowerShell** | **Verified Experience** | `Auton_QaAssist_Backend`, `Auton_DineOS`, `Auton_POS` | `scripts/*.ps1` | Local dev orchestration & build/release scripts |
| **Kotlin / Swift** | **Basic Exposure** | `Auton_POS`, `build-flow-mobile`, `Auton_HMS` | `android/`, `ios/` | Native Flutter platform wrappers |

---

## 2. Backend Development

| Skill | Confidence | Evidence Repositories | Key File Paths |
|---|---|---|---|
| **ASP.NET Core Web API (.NET 8/9/10)** | **Strong Evidence** | `Auton_DineOS`, `Auton_QaAssist_Backend`, `build-flow-backend`, `stackmatrix-backend`, `Auton_HMS`, `StudyPilot`, `.NetCleanArchDapper` | `Program.cs`, `*.Api.csproj` |
| **Dapper** | **Strong Evidence** | `Auton_QaAssist_Backend`, `stackmatrix-backend`, `.NetCleanArchDapper` | `QAsist.Discovery.Api/Program.cs`, `NETCleanArch.Infrastructure.csproj` |
| **Entity Framework Core (Npgsql & SQLite)** | **Strong Evidence** | `Auton_DineOS`, `build-flow-backend`, `Auton_HMS`, `StudyPilot` | `Persistence/Migrations/*.cs`, `ApplicationDbContext`, `StudyPilotDbContext` |
| **MediatR (CQRS) & FluentValidation** | **Strong Evidence** | `Auton_HMS`, `stackmatrix-backend` | `HMS.Application.csproj`, `StackMatrix.Application.csproj` |
| **AutoMapper** | **Verified Experience** | `stackmatrix-backend`, `.NetCleanArchDapper` | `StackMatrix.Application.csproj`, `NETCleanArch.Application.csproj` |
| **SignalR (Real-Time)** | **Verified Experience** | `stackmatrix-backend`, `Auton_QaAssist_UI`, `qasist-frontend` | `StackMatrix.Api.csproj`, `package.json` (`@microsoft/signalr`) |
| **Background Workers / Hangfire** | **Verified Experience** | `.NetCleanArchDapper`, `build-flow-backend`, `qasist-backend` | `NETCleanArch.Worker.csproj`, `SSConstruction.Background.csproj` |
| **Serilog & HealthChecks & API Versioning** | **Verified Experience** | `stackmatrix-backend`, `.NetCleanArchDapper` | `StackMatrix.Api.csproj`, `NETCleanArch.Api.csproj` |
| **Spring Boot (Web, JPA, Security, OpenAPI)** | **Verified Experience** | `AI_Learning_Platform`, `21skillup`, `Lerning_curve`, `educational-web-app` | `pom.xml`, `backend/pom.xml` |

---

## 3. Frontend & Mobile Development

| Skill | Confidence | Evidence Repositories | Key File Paths |
|---|---|---|---|
| **React + Vite + TypeScript** | **Strong Evidence** | `Auton_QaAssist_UI`, `stackmatrix-frontend`, `Auton_AMS`, `JobPilot`, `StudyPilot`, `ChangeGuard-Codebase` | `package.json`, `vite.config.ts`, `src/` |
| **Next.js (App Router)** | **Verified Experience** | `qasist-frontend`, `21-Skill-Up`, `studyin21days`, `Chatbot-Re-indexing-System` | `qasist-ui/package.json`, `app/` |
| **Material UI (MUI) & Tailwind / Radix UI** | **Strong Evidence** | `Auton_QaAssist_UI`, `Auton_AMS`, `stackmatrix-frontend`, `StudyPilot`, `21-Skill-Up` | `package.json` (`@mui/material`, `@radix-ui/*`, `tailwindcss`) |
| **State & Data: TanStack Query, Redux Toolkit, Zustand** | **Strong Evidence** | `Auton_QaAssist_UI`, `qasist-frontend`, `stackmatrix-frontend`, `JobPilot` | `package.json` |
| **Flutter / Dart (Riverpod, GoRouter, Dio)** | **Strong Evidence** | `Auton_POS`, `Auton_HMS`, `build-flow-mobile` | `pubspec.yaml`, `lib/` |
| **Offline-First Local DB (Drift, sqflite, Dexie)** | **Strong Evidence** | `Auton_POS`, `build-flow-mobile`, `Auton_HMS`, `Auton_AMS` | `pubspec.yaml` (`drift`, `sqflite`), `package.json` (`dexie`) |
| **PDF / Excel Export (`jsPDF`, `xlsx`, `ClosedXML`, `PdfPig`, `printing`)** | **Verified Experience** | `Auton_AMS`, `Auton_DineOS`, `Auton_HMS`, `StudyPilot`, `JobPilot` | `package.json`, `*.csproj`, `pubspec.yaml` |

---

## 4. Database, Architecture, Security & DevOps

| Category | Skill | Confidence | Evidence Repositories |
|---|---|---|---|
| **Database** | PostgreSQL (`Npgsql`, `PL/pgSQL`, migrations, indexes, triggers) | **Strong Evidence** | `Auton_DineOS`, `Auton_QaAssist_Backend`, `build-flow-backend`, `stackmatrix-backend`, `ChangeGuard-Codebase` |
| **Database** | SQLite (offline/embedded persistence) | **Strong Evidence** | `Auton_DineOS`, `Auton_POS`, `Auton_HMS`, `build-flow-mobile`, `StudyPilot` |
| **Database** | PostgreSQL Row-Level Security (RLS) | **Strong Evidence** | `Auton_QaAssist_Backend` (`database/11-rls/`), `Auton_DineOS` (`20260829155007_Reconcile_Rls_Policies_And_Supplier_Seed.cs`) |
| **Architecture** | Clean Architecture & Domain-Driven Design | **Strong Evidence** | `Auton_DineOS`, `Auton_HMS`, `build-flow-backend`, `stackmatrix-backend`, `.NetCleanArchDapper`, `ChangeGuard-Codebase` |
| **Architecture** | Microservices & API Gateway | **Verified Experience** | `Auton_QaAssist_Backend` (`QAsist.ApiGateway`, `QAsist.Discovery.Api`, `QAsist.Identity.Api`) |
| **Architecture** | Multi-Tenancy & Offline-First Sync | **Strong Evidence** | `Auton_DineOS`, `Auton_POS`, `Auton_HMS`, `Auton_QaAssist_Backend` |
| **Security** | JWT Auth, BCrypt, RBAC, Secure Storage | **Strong Evidence** | `Auton_DineOS`, `build-flow-backend`, `stackmatrix-backend`, `.NetCleanArchDapper`, `Auton_POS`, `AI_Learning_Platform` |
| **DevOps** | GitHub Actions CI/CD (build, test, APK/release pipelines) | **Strong Evidence** | `Auton_DineOS` (6 workflows), `Auton_POS` (2), `Auton_HMS` (2), `Auton_AMS` (1), `ChangeGuard` (1) |
| **DevOps** | Docker & Docker Compose | **Verified Experience** | `Auton_DineOS`, `qasist-backend`, `AI_Learning_Platform`, `educational-web-app` |
| **Cloud/Storage** | Object Storage (`AWSSDK.S3` / Cloudflare R2 sync) | **Verified Experience** | `Auton_DineOS` (`AWSSDK.S3`, `feat/local-first-pos-sync-r2-architecture`) |
| **Testing** | xUnit, FluentAssertions, Moq, Coverlet, Integration & Architecture Tests | **Strong Evidence** | `Auton_HMS`, `build-flow-backend`, `ChangeGuard-Codebase`, `stackmatrix-backend`, `StudyPilot` |
| **Testing** | React Testing Library & Vitest/JSDOM | **Verified Experience** | `Auton_AMS`, `Auton_QaAssist_UI`, `JobPilot` |
| **Tooling** | VS Code Extension Development (TypeScript) | **Verified Experience** | `ChangeGuard-Codebase` (`editors/vscode/`) |

---

## 5. Skills Excluded from Profile README (Insufficient / External Evidence)
- **Terraform / Kubernetes / Helm / AKS / OPA:** Found in `Parshchakurkar/MatrubhashaAI` (authored by `Prashant Chakurkar`, forked by `DayanandD`). Excluded.
- **Stripe Billing Implementation:** Documented in `qasist-docs` (`phase_6_STRIPE_INTEGRATION_README.md`), not verified as live production code. Mention only as architectural design if referenced, not as live Stripe production experience.
- **Angular:** Only older/external `Hyperlink-Tech/DigitalERP` (2023) and empty `angular_assignment_temp`. Excluded from core arsenal.
