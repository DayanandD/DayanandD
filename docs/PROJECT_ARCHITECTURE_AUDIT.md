# Project Architecture Audit — Significant Systems

## 1. `Auton_DineOS` & `Auton_POS` (Multi-Tenant Restaurant & Retail POS SaaS)
| Field | Verified Finding |
|---|---|
| **Projects** | `DayanandD/Auton_DineOS` (Backend/Web/MAUI) + `DayanandD/Auton_POS` (Flutter Mobile POS) |
| **Purpose** | Multi-tenant restaurant & retail POS, live table billing, inventory/batch tracking, UPI payment verification, and offline-first mobile POS with cloud sync. |
| **Status** | **Active / Release-Ready** (`Auton_POS` v1.7.71+81; `Auton_DineOS` latest commit 2026-12-07). |
| **Architecture** | Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Infrastructure.Sqlite`, `Retail`, `Payments`, `Mobile`). |
| **Backend** | .NET 8 (`net8.0`), EF Core 8, `AWSSDK.S3` (R2 sync), `SkiaSharp`, `ClosedXML`, `QRCoder`, `BCrypt.Net-Next`, `Jwt`. |
| **Frontend / Mobile** | Flutter (`Dart 3.13.3`), `flutter_riverpod`, `go_router`, `dio`, `drift` + `sqlite3_flutter_libs`, `flutter_secure_storage`, `connectivity_plus`; Web UI in HTML/CSS/JS/TS. |
| **Database** | PostgreSQL (`Npgsql.EntityFrameworkCore.PostgreSQL` with RLS migrations) + SQLite (`Infrastructure.Sqlite` & Flutter `Drift`). |
| **Security** | JWT auth, BCrypt password hashing, PostgreSQL RLS policies (`20260829155007_Reconcile_Rls_Policies_And_Supplier_Seed.cs`), offline license verification, device limits, `flutter_secure_storage`. |
| **DevOps** | 6 GitHub Actions workflows in `Auton_DineOS` (`ci.yml`, `dev-ci.yml`, `feature-ci.yml`, `production-ci.yml`, `deploy-dev.yml`, `release.yml`), `Dockerfile`; `ci.yml` + `release.yml` in `Auton_POS`. |
| **Evidence** | `src/Auton_DineOS.Infrastructure/Auton_DineOS.Infrastructure.csproj`, `src/Auton_DineOS.Infrastructure.Sqlite/`, `pubspec.yaml`, `.github/workflows/*.yml`. |
| **Limitations** | Private repos; live hosting endpoints not verified externally. |

---

## 2. `Auton_QaAssist_Backend` & `Auton_QaAssist_UI` (AI-Native QA & API Discovery Platform)
| Field | Verified Finding |
|---|---|
| **Projects** | `DayanandD/Auton_QaAssist_Backend`, `DayanandD/Auton_QaAssist_UI`, `DayanandD/Auton_QaAssist` (plus earlier `qasist-*` repos) |
| **Purpose** | Multi-tenant QA management, automated target/route/API/DOM discovery engine, and real-time observability. |
| **Status** | **Active Development** (latest commit 2026-09-04). |
| **Architecture** | Microservices + API Gateway (`QAsist.ApiGateway`, `QAsist.Discovery.Api`, `QAsist.Identity.Api`, `BuildingBlocks`, `Contracts`). |
| **Backend** | C# / .NET, Dapper (`MatchNamesWithUnderscores = true`), Swagger/OpenAPI, PowerShell local orchestration (`scripts/README.md`). |
| **Frontend** | React + Vite + TypeScript, MUI, Redux Toolkit, TanStack React Query, `@microsoft/signalr`, Recharts, React Hook Form + Zod, Express server. |
| **Database** | PostgreSQL (`PL/pgSQL`) with full schema organization (`01-platform`, `03-workspace`, `08-functions`, `09-triggers`, `10-indexes`, `11-rls/tenant_rls_policies.sql`, `migrations/01..12`). |
| **Security** | PostgreSQL Row-Level Security (`01-current_tenant_id.sql`, `02-is_system_context.sql`), RBAC (`roles`, `permissions`, `user_tenants`, `user_sessions`), audit logs. |
| **DevOps** | Local orchestration scripts; `qasist-backend` includes `Dockerfile` & `.github/`. |
| **Limitations** | `Auton_QaAssist_Backend` lacks `.github/workflows` directly (present in `qasist-backend`). |

---

## 3. `ChangeGuard` & `ChangeGuard-Codebase` (Software Change Impact Intelligence)
| Field | Verified Finding |
|---|---|
| **Projects** | `DayanandD/ChangeGuard`, `DayanandD/ChangeGuard-Codebase`, `DayanandD/ChangeGuard-Docs` |
| **Purpose** | Analyzes software change blast radius and dependency impact, surfacing insights in CLI, Web Dashboard, and VS Code Extension. |
| **Status** | **Active / v0.2.1** (latest commit 2026-10-15). |
| **Architecture** | Clean/Layered .NET 9 Engine (`ChangeGuard.Domain`, `ChangeGuard.Core`, `ChangeGuard.Infrastructure`, `ChangeGuard.Cli`) + VS Code Extension + React Dashboard. |
| **Backend / Tooling** | .NET 9 (`net9.0`), CLI, Python utilities (`ChangeGuard/`). |
| **Frontend** | VS Code Extension (`editors/vscode/`, TypeScript) + React/Vite Dashboard (`web/dashboard/`). |
| **Database** | PostgreSQL (`database/tables/01_tables.sql`, `indexes`, `constraints`, `views`, `functions`, `seeds`). |
| **Testing** | 5 test suites: `ArchitectureTests`, `Core.Tests`, `Domain.Tests`, `Infrastructure.Tests`, `IntegrationTests`. |
| **DevOps** | `.github/workflows/ci.yml` in `ChangeGuard`. |

---

## 4. `Auton_HMS` (Multi-Tenant Hospital Management System)
| Field | Verified Finding |
|---|---|
| **Project** | `DayanandD/Auton_HMS` |
| **Purpose** | Multi-tenant hospital management, licensing API, and offline-capable mobile app with PDF/printing support. |
| **Status** | **Active / v1.0.6+7** (latest commit 2026-12-07). |
| **Architecture** | Clean Architecture + CQRS (`HMS.Domain`, `HMS.Application`, `HMS.Infrastructure`, `HMS.Infrastructure.Sqlite`, `HMS.Licensing.Api`). |
| **Backend** | .NET 8, `MediatR` (12.4.1), `FluentValidation` (11.11.0), `EF Core` + `SQLite`. |
| **Mobile** | Flutter (`hms_mobile` v1.0.6+7), `sqflite`, `flutter_riverpod`, `go_router`, `printing`, `pdf`. |
| **Testing** | `HMS.Domain.Tests`, `HMS.Application.Tests`, `HMS.Integration.Tests` (`xUnit`, `FluentAssertions`, `Moq`, `EF Core InMemory`). |
| **DevOps** | `.github/workflows/hms-ci.yml`, `.github/workflows/hms-release.yml`. |

---

## 5. `build-flow` / `build-flow-backend` / `build-flow-mobile` (Construction Costing & Site Management)
| Field | Verified Finding |
|---|---|
| **Projects** | `DayanandD/build-flow`, `build-flow-backend`, `build-flow-mobile` |
| **Purpose** | Construction site management, BOQ work tracking, and offline-first field mobile sync. |
| **Status** | **Active / v0.2.0-platinum** (latest commit 2026-11-14). |
| **Architecture** | Git submodule monorepo; .NET 9 Clean Architecture (`Api`, `Application`, `Domain`, `Infrastructure`, `Background`). |
| **Backend** | .NET 9 (`net9.0`), EF Core 9 + `Npgsql` (PostgreSQL), ASP.NET Identity, JWT Bearer. |
| **Mobile** | Flutter (`ss_construction_app`), `flutter_riverpod`, `go_router`, `drift` SQLite, `dio`, `flutter_secure_storage`. |
| **Testing** | 5 xUnit suites (`Api.Tests`, `Application.Tests`, `Domain.Tests`, `Integration.Tests`, `Sync.Tests`) with `coverlet` and `EF Core Sqlite`. |

---

## 6. `stackmatrix-backend` & `stackmatrix-frontend`
| Field | Verified Finding |
|---|---|
| **Projects** | `DayanandD/stackmatrix-backend`, `DayanandD/stackmatrix-frontend` |
| **Backend** | .NET 8, `MediatR`, `AutoMapper`, `FluentValidation`, `Dapper`, `Npgsql`, `Serilog` (Console/File), `SignalR`, `Asp.Versioning.Mvc`, `HealthChecks.NpgSql`, `ProblemDetails`, `BCrypt`, `JWT`. |
| **Frontend** | React + Vite + TypeScript, MUI, TanStack Query, Zustand, React Hook Form + Zod, `react-error-boundary`. |
| **Testing** | `StackMatrix.UnitTests` & `StackMatrix.IntegrationTests` (`xUnit`, `Moq`, `FluentAssertions`, `coverlet`). |

---

## 7. `.NetCleanArchDapper` (Public Reference Architecture)
| Field | Verified Finding |
|---|---|
| **Project** | [`DayanandD/.NetCleanArchDapper`](https://github.com/DayanandD/.NetCleanArchDapper) (**Public**) |
| **Backend** | .NET 10 (`net10.0`), `Dapper`, `Npgsql`, `EF Core PostgreSQL`, `Worker` service, `Serilog` (Console/File/PostgreSQL), `SendGrid`, `AutoMapper`, `JWT` (`8.15.0`), `Swagger`. |

---

## 8. `StudyPilot` & `JobPilot` & `Auton_AMS`
- **`StudyPilot`** (Private): .NET 8 + EF Core (PostgreSQL + SQLite) + `PdfPig` + `xUnit` (`WebApplicationFactory`) + React/TypeScript/Vite/Tailwind + `deploy/`.
- **`JobPilot`** ([Public](https://github.com/DayanandD/JobPilot)): React + TypeScript + Zustand + `pdfjs-dist` + `mammoth` + Python + `@anna-ai/app-runtime` (`jobpilot-ai`).
- **`Auton_AMS`** (Private): React + TypeScript + MUI + `Dexie` (IndexedDB offline-first) + `jsPDF` + `xlsx` + `Zod` + `@testing-library/react` + `.github/workflows/ci.yml`.
