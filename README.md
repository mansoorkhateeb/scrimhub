<div align="center">

# 🎯 ScrimHub

### The all-in-one VALORANT scrim & tournament manager

Build teams, book scrims, run map vetoes, report map-by-map results and run full **double-elimination tournaments** with live brackets, from registration to the grand final.

<br/>

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
<br/>
![Java](https://img.shields.io/badge/Java-11+-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Tomcat](https://img.shields.io/badge/Tomcat-9-F8DC75?style=for-the-badge&logo=apachetomcat&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)

[Features](#-features) •
[Architecture](#-architecture) •
[Quick start](#-quick-start) •
[Tournaments](#-running-a-tournament) •
[Testing](#-testing) •
[Guide](docs/guide.md)

</div>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🛡️ Teams & players
- Create teams, invite members, captain-based ownership
- Player profiles with per-map stats (K/D/A, agents)
- Team standings and global leaderboards
- Auto-matched crests for pro teams, monograms for everyone else

</td>
<td width="50%" valign="top">

### ⚔️ Scrims
- Propose **BO1 / BO3 / BO5** series to other teams
- Turn-based **map veto room** with coin toss, bans, picks, sides and decider
- Private VALORANT party code visible only to the two teams
- Map-by-map result submission with full player stats

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🏆 Tournaments
- **Double-elimination** brackets with automatic byes
- Manual or random seeding, optional grand-final reset
- Scheduling in local time, stored as UTC
- Winners / losers / finals views with match routing
- One-click **PNG / SVG bracket export**

</td>
<td width="50%" valign="top">

### 🔐 Admin & security
- Role-based access (Player, Captain, Admin) and a JSP admin console
- PBKDF2 password hashing, CSRF tokens and origin checks
- Rate limiting on auth plus hardened security headers
- Full **audit log** of tournament actions
- Transactional results with `SELECT … FOR UPDATE` and rollback

</td>
</tr>
</table>

---

## 🧱 Architecture

```mermaid
flowchart LR
    A[🖥️ Browser<br/>Next.js + React] -->|/api/* rewrite| B[🧰 Tomcat filters<br/>Auth · Role · Origin · CSRF · RateLimit · Headers]
    B --> C[☕ Java Servlets]
    C --> D[⚙️ Services & Engines<br/>Bracket · Veto · SeriesRules]
    D --> E[(🐘 PostgreSQL<br/>via HikariCP + JDBC)]
```

| Layer | Tech | Lives in |
|---|---|---|
| Frontend | Next.js 16, React 19, Tailwind 4, TypeScript | `frontend/` |
| API | Java 11 Servlets on Tomcat 9 | `backend/src/main/java/com/scrimhub/servlet` |
| Domain logic | Bracket, veto and series engines | `backend/src/main/java/com/scrimhub/service` |
| Data access | JDBC DAOs + HikariCP pool | `backend/src/main/java/com/scrimhub/dao` |
| Database | PostgreSQL (local, Docker or Supabase) | `db/` |

<details>
<summary><b>📁 Project structure</b></summary>

```text
.
├── backend/              # Java 11 servlet API (Maven → ROOT.war)
│   └── src/main/java/com/scrimhub/
│       ├── servlet/      # HTTP controllers
│       ├── service/      # Business rules, BracketEngine, VetoEngine
│       ├── dao/          # JDBC data access
│       ├── filter/       # Auth, role, CSRF, origin, rate limit, headers
│       └── util/         # DB pool, JSON, hashing, validation
├── frontend/             # Next.js app router UI
│   ├── app/              # Pages (teams, scrims, tournaments, admin…)
│   ├── components/       # Shell, bracket view, dialogs
│   └── lib/              # API client, tournament helpers, bracket export
├── db/                   # schema.sql, seed.sql, migrations/
├── docs/guide.md         # In-depth user & architecture guide
├── docker-compose.yml    # Local PostgreSQL
└── run.bat               # One-click Windows launcher
```

</details>

---

## 🚀 Quick start

### Prerequisites

- **Java 11+** and **Maven 3.9+**
- **Node.js 20+**
- **Apache Tomcat 9**
- **PostgreSQL**, either local, via Docker, or Supabase

### 1. Database

```bash
# Local Postgres via Docker
docker compose up -d postgres
```

Apply the schema, seed data and migrations (`POSTGRES_URL` is a normal `postgresql://user:pass@host:5432/db` URI):

```bash
psql $POSTGRES_URL -v ON_ERROR_STOP=1 -f db/schema.sql
psql $POSTGRES_URL -v ON_ERROR_STOP=1 -f db/seed.sql
psql $POSTGRES_URL -v ON_ERROR_STOP=1 -f db/migrations/001_competitive_modes.sql
```

<details>
<summary>Using Supabase instead?</summary>

1. Create a project and copy the direct PostgreSQL connection string.
2. Set `DB_URL=jdbc:postgresql://HOST:5432/postgres?sslmode=require`, plus `DB_USER` and `DB_PASSWORD`.
3. Run `db/schema.sql`, `db/seed.sql` and the migration in the Supabase SQL editor.

</details>

### 2. Environment

```bash
cp .env.example .env
```

| Variable | Purpose |
|---|---|
| `DB_URL` / `DB_USER` / `DB_PASSWORD` | JDBC connection to PostgreSQL |
| `DB_POOL_MAX` | HikariCP max pool size |
| `ALLOWED_ORIGIN` | Frontend origin allowed to call the API |
| `COOKIE_SECURE` | Set `true` behind HTTPS |
| `PBKDF2_ITERATIONS` | Password hashing cost |
| `STRICT_SCORE_VALIDATION` | Enforce valid VALORANT map scores |
| `DEMO_MODE` | Enables the rollback demonstration |
| `BACKEND_URL` | Where Next.js proxies `/api/*` |

### 3. Backend

```bash
mvn -f backend/pom.xml package
```

Deploy `backend/target/ROOT.war` to Tomcat's `webapps/` as `scrimhub.war`, then check
`http://localhost:8080/scrimhub/api/health`.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** 🎉

> [!TIP]
> **On Windows?** Double-click `run.bat`. It checks PostgreSQL, loads `.env`, starts Tomcat and Next.js in their own windows, waits for the health check and opens the app. Edit the Java/Tomcat paths at the top of the script if yours differ.

---

## 🏆 Running a tournament

```mermaid
flowchart LR
    R[📝 Registration] --> S[🎲 Seeding] --> B[🗓️ Bracket & matches] --> C[👑 Champion]
```

1. **Create** an event with team capacity, series format (BO1/BO3/BO5) and an optional grand-final reset.
2. **Register** teams. Captains register their own team, or admins add existing teams from the database.
3. **Seed** randomly or by hand. Byes are assigned automatically for non power-of-two fields.
4. **Schedule** each match once both teams are known. Scheduling creates a linked scrim room.
5. **Play**: captains run the veto and report each map. The bracket advances only when a series is final.
6. **Export** the bracket as PNG or SVG and share it.

> [!NOTE]
> Admins can sync the database to the **16 VALORANT Champions 2026** teams via
> *Administration → Tournament management → Set roster to Champions 2026*. This keeps existing IDs, stats and history and never deletes teams.

See the full **[ScrimHub guide](docs/guide.md)** for the bracket walkthrough and architecture deep dive.

---

## 🧪 Testing

```bash
# Backend unit tests (bracket, veto, series rules, validation, hashing)
mvn -f backend/pom.xml test

# Frontend helpers + production build
cd frontend
npm test
npm run build
```

### Rollback demo

Set `DEMO_MODE=true` and `STRICT_SCORE_VALIDATION=true`, then submit a result as a captain with `simulateFailure=true`. The transaction rolls back cleanly and no match or aggregate data is left behind.

---

## ⚖️ Disclaimer

ScrimHub is a fan-made project and is not affiliated with or endorsed by Riot Games. VALORANT and all related marks are trademarks of Riot Games, Inc. Team logos belong to their respective owners and are included for local demo use only.

<div align="center">

<br/>

**GG WP** 🎮 · Built for teams who take their scrims seriously.

</div>
