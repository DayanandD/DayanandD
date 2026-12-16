# Evidence & Verification Log — `DayanandD`

## 1. Investigation Methodology
1. **Repository Discovery:** Queried `GET /user/repos?per_page=100&affiliation=owner,collaborator,organization_member` using authenticated `gh` CLI (`DayanandD`). Discovered **85** repositories.
2. **Structural & Metadata Inspection:** Fetched languages, branches, recent commits, and recursive file trees for all 85 repositories (`repos_inspected.json`).
3. **Deep Source & Dependency Audit:** Fetched and parsed `README.md`, `*.csproj`, `package.json`, `pubspec.yaml`, `pom.xml`, `requirements.txt`, `Dockerfile`, `docker-compose.yml`, `.github/workflows/*.yml`, and `Program.cs` across **35** significant repositories (**167** files inspected).
4. **Authorship Verification:** Checked commit authors on collaborator and forked repositories to prevent misattribution.

---

## 2. Exclusions & Attribution Controls
- **Forked Repositories (Excluded from Original Work):**
  - `DayanandD/content`
  - `DayanandD/DigitalERP`
  - `DayanandD/MatrubhashaAI`
- **Collaborator Repositories with External Primary Authors (Excluded from Core Claims):**
  - `Parshchakurkar/MatrubhashaAI` (Terraform/AKS/Helm commits by Prashant Chakurkar)
  - `Sidd444/Quiz-Whizz` (commits by Sidd444)
  - `Anchal789/patient-history-tracker` (commits by Anchal Deshmukh)
- **Empty / Placeholder Repositories:**
  - `DayanandD/angular_assignment_temp` (0 files)
  - `Hyperlink-Tech/E-com` (0 files)
  - `DayanandD/Tasks`, `DayanandD/testing`, `DayanandD/react-challenge`, `DayanandD/LibSys`, `DayanandD/endlessrealty` (1–2 files)

---

## 3. Security & Privacy Verification
- Zero secrets, tokens, passwords, or connection strings were printed or stored in any documentation file.
- `appsettings*.json` and `.env*` files were explicitly skipped during content fetching.
- Private repository source code is summarized strictly at the architectural, dependency, and module-path level.

---

## 4. Investigation Gaps & Items Requiring User Confirmation
1. **Production Deployment URLs / Live Users:** Private SaaS repos (`Auton_DineOS`, `Auton_POS`, `Auton_HMS`) show active release workflows and APKs (`v1.7.71+81`, `v1.0.6+7`), but live production URLs/hosting providers (e.g., Cloudflare R2, VPS/Cloud) are not fully confirmed from public metadata alone.
2. **Private vs Public Showcase Preference:** Top 5 of the 7 strongest projects (`Auton_DineOS`, `Auton_POS`, `Auton_QaAssist`, `Auton_HMS`, `ChangeGuard`) are currently **Private** repositories. Confirm how you want them presented on the public Profile README (e.g., architectural case-study summaries without exposing private URLs/code, or making selected repos public).
3. **Personal Details for README:** Confirm preferred contact links (LinkedIn, Email, Portfolio URL, X/Twitter) and headline title.
