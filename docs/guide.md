# ScrimHub user and architecture guide

This guide covers how to run a tournament in ScrimHub and how the frontend, Java backend, PostgreSQL database, and JSP admin console fit together.

## Running a tournament

The **Tournaments** list shows each event's status, registered teams, matches played, next scheduled match, and next step. Use the status filters or search to find an event. A tournament page shows its stage (Registration → Seeding → Bracket & matches → Champion), a **Next step** panel for your role, and tabs for Registration, Seeding, Bracket, Schedule, and (for the organizer or an admin) Settings. Tabs can be linked directly, for example `/tournaments/2#schedule`. Seeding and team registration ask for confirmation first because neither can be undone from the app.

1. **Create the event.** From **Tournaments**, create an event with its team capacity, BO1/BO3/BO5 format, and optional grand-final reset.
2. **Register teams.** Team captains can register their own existing team while registration is open. An admin can instead open **Administration → Tournament management → Manage & add teams** and select existing teams from the database. Admin enrollment does not create placeholder teams or accounts. The admin tournament-management page also has **Set roster to Champions 2026**. It syncs the 16 participants in the [2026 event](https://www.vlr.gg/event/2766/valorant-champions-2026): LOUD, Team Vitality, 100 Thieves, G2 Esports, NRG, T1, Nongshim RedForce, Paper Rex, FUT Esports, Global Esports, Team Liquid, Karmine Corp, JD Gaming, EDward Gaming, TYLOO, and Xi Lai Gaming. Existing team IDs, captains, memberships, stats, scrims, and match history remain intact while names/tags are updated; missing teams are added with disabled demo captains. No teams are deleted, and the sync stops if the database already contains more than 16 teams.
3. **Configure the event.** The organizer and admins can edit the tournament name, capacity, series format, and reset rule before seeding. The capacity cannot be reduced below the number of registered teams. Once seeded, only the name can be changed; the other settings are locked to avoid contradicting the generated bracket or scheduled match formats.
4. **Seed the bracket.** Register at least two teams, then choose random seeding or arrange the entrants with the manual up/down controls. Seeding closes registration. Byes are assigned automatically if the entrant count is not a power of two.
5. **Read or download the visual bracket.** The **Bracket** tab has one view each for the winners bracket, losers bracket, and finals; use the round buttons to jump to a round (on phones, swipe sideways). A match card shows the seeds, teams, status (Needs a time, Scheduled, In progress, Final, Bye, Waiting for teams), winner, start time, and `Winner →`/`Loser →` routes naming the destination match and its top or bottom slot. Select a route to jump to that match. An empty slot says which match will fill it. The winners bracket sends a first loss to the losers bracket; a second loss eliminates the team. A bye advances its team without a played match. The reset final only activates if the losers-bracket finalist wins the first grand final. Use **Download PNG**/**Download SVG** to save a shareable image of the whole bracket.
6. **Schedule matches.** An organizer or admin can schedule a match once both teams are known and reschedule it while unfinished, from its bracket card or from the **Schedule** tab, which groups matches into Needs a time, Upcoming, Waiting for teams, and Completed. Enter a date and start time in your local time zone; it is sent to the server as a UTC timestamp and shown to everyone in their own zone. Scheduling creates an accepted scrim linked to the bracket match.
7. **Play and report the series.** Open a match room from its bracket card or schedule row; a tournament match room links back to its tournament. Captains use its veto room and submit each map score and player stats. A series is finalized at the format's required map wins; only then does the bracket advance the winner and route the loser. The grand-final outcome either completes the tournament or activates the configured reset.

## How a request moves through the app

```text
Browser (Next.js page and components)
  -> /api/* request (Next.js rewrite)
  -> Tomcat filters (session, role, origin, CSRF, headers)
  -> Java HttpServlet
  -> service / engine / DAO code
  -> JDBC connection pool
  -> PostgreSQL
```

The browser UI is primarily Next.js/React; it does not render tournament pages with JSP. `frontend/lib/api.ts` sends same-origin API requests with the session cookie and CSRF token for mutations. `frontend/next.config.ts` rewrites `/api/*` to `BACKEND_URL`, which points at the Tomcat context. Tomcat's servlet filters run before the mapped servlet: `AuthFilter` checks API sessions, `RoleFilter` protects admin and `/admin/*` paths, `OriginCheckFilter` and `CsrfFilter` guard API mutations, `RateLimitFilter` limits authentication requests, and `SecurityHeadersFilter` adds browser security headers.

## Where the main code lives

### Frontend

- `frontend/app/` contains the Next.js routes and page-level UI. The tournament list and creation form are in `tournaments/page.tsx`; the tournament page (stages, tabs, registration, seeding, schedule, settings) is in `tournaments/[id]/page.tsx`; the admin tournament directory is in `admin/tournaments/page.tsx`.
- `frontend/components/tournament/` holds the bracket view (`BracketView.tsx`), the schedule and confirmation dialogs (`Dialogs.tsx`), and the keyboard-accessible tab list (`TabList.tsx`).
- `frontend/lib/tournament.ts` holds the pure tournament helpers (route labels, match states, schedule grouping, stage, local date/time conversion), unit-tested by `lib/tournament.test.mts` via `npm test`. `frontend/lib/bracketExport.ts` builds the PNG/SVG download.
- `frontend/components/Shell.tsx` provides the shared navigation and admin links.
- `frontend/components/TeamLogo.tsx` and `frontend/lib/teamLogos.ts` show team crests. The 16 Champions 2026 logos are bundled in `frontend/public/logos/` (from vlr.gg's image CDN; team trademarks, for local demo use) and matched by team name, or by tag when no name is available. Other teams get a generated monogram. The design tokens and shared component classes (`panel`, `hero`, `btn-*`, `chip`, `team-crest`) live in `frontend/app/globals.css`.
- `frontend/lib/api.ts` handles API requests, cookies, CSRF tokens, and API errors.
- `frontend/next.config.ts` contains the backend API and admin-console rewrites.

### Java servlets and services

Servlets are the HTTP controllers: they parse requests, call services, and serialize JSON responses. Their `@WebServlet` annotations define the routes.

| Servlet | Route | Main responsibility |
| --- | --- | --- |
| `AuthServlet` | `/api/auth/*` | Registration, login, logout, current user, and CSRF token |
| `TeamServlet` | `/api/teams/*` | Team creation, listing, membership, and team details |
| `ScrimServlet` | `/api/scrims/*` | Scrim proposals, match rooms, veto, and results |
| `TournamentServlet` | `/api/tournaments/*` | Tournament creation, captain registration, settings, seeding, and scheduling |
| `AdminServlet` | `/api/admin/*` | Admin users, audit log, tournament directory, adding existing teams, and seeding example teams |
| `StatsServlet` | `/api/leaderboard/*`, `/api/stats/*` | Leaderboards and statistics |
| `LookupServlet` | `/api/maps`, `/api/agents` | Game reference data |
| `HealthServlet` | `/api/health` | Deployment health check |

Business rules live in `backend/src/main/java/com/scrimhub/service/`. For tournaments, `TournamentService` validates registration, permissions, capacity, settings, and scheduling; `BracketEngine` creates the double-elimination graph and bye routes; `SeriesRules` determines when a series is complete. `ScrimService` finalizes the series and advances tournament matches using the stored bracket routes. `VetoService` and `VetoEngine` implement the persisted, turn-based map veto.

When seeding, `TournamentService` stores each match and its winner/loser destination match and slot in `tournament_matches`. The detail API returns those links; the React tournament page groups the matches into bracket and round columns and resolves each link into the route labels shown on the match cards. The bracket's PNG and SVG downloads are generated in the browser from the same match data and routes; no image service or third-party upload is involved. Advancing a finalized series updates the destination slots in the same database transaction as the result.

DAO classes in `backend/src/main/java/com/scrimhub/dao/` provide reusable database operations. `backend/src/main/java/com/scrimhub/util/Db.java` initializes the HikariCP JDBC connection pool from `DB_URL`, `DB_USER`, and `DB_PASSWORD`. Database schema lives in `db/schema.sql`; the additive tournament, veto, and series tables are in `db/migrations/001_competitive_modes.sql`.

### JSP and the Tomcat admin console

The JSP is a separate, legacy server-rendered diagnostic page—not the React admin tournament manager. `backend/src/main/webapp/admin/console.jsp` checks the current session and admin role, queries basic database counts, and demonstrates JSP implicit objects. `frontend/next.config.ts` rewrites the friendly frontend path `/admin-console` to Tomcat's `/admin/console.jsp`. Tomcat's JSP engine (Jasper) compiles and executes the JSP. `RoleFilter` also protects the `/admin/*` path. The current primary admin workflows are the Next.js pages under `frontend/app/admin/`.

`backend/src/main/webapp/WEB-INF/web.xml` configures the HTTP session; the API servlet routes are declared with annotations rather than listed in `web.xml`.

## Local development and checks

- Frontend: `cd frontend; npm run dev` and open `http://localhost:3000`.
- Backend tests/package: `mvn -f backend/pom.xml test package`.
- Frontend production build/type-check: `cd frontend; npm run build`.
- Frontend unit tests (Node 22.18+ built-in test runner, no extra dependencies): `cd frontend; npm test`.
- Tomcat health: `http://localhost:8080/scrimhub/api/health`.
- Local database setup and environment variables are documented in the root [README](../README.md).
