# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Build route-level React components that use the shared `src/api/client.ts` fetch helper, keep their API data separate from presentation, and render accessible loading, empty, success, and error states.
- Logic tier decision: Keep Express routes as thin `/api/*` handlers and put validation and application behavior in explicit service functions. Convert invalid input and missing resources into deliberate 4xx responses rather than Mongoose cast errors or 500 responses.
- Data tier decision: Enforce required and linked fields in Mongoose schemas, preserve unrelated data during seeding, and upsert stable demo users, teams, activities, and workouts while reconciling previous demo-team memberships.
- Activity tracking approach: Validate `userId` and `teamId` as existing ObjectIds and existing records, enforce the submitted activity fields, compute positive points from activity minutes or type, set `occurredAt`, and return the created/listed activity with stringified references.
- Team management approach: Require a team name and mascot through both schema validation and API validation, default members to an empty array, support adding existing users in the POST request, and expose team members through GET responses.
- Leaderboard approach: Aggregate `Activity.points` by team, sum totals, sort teams from highest to lowest, and assign a 1-based rank to each returned entry.
- Workout suggestions approach: Resolve the seeded user by email, compare recent activity types and `fitnessGoal`, select matching workout focuses, include an explanatory reason, and return 404 for an unknown email.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Run first to verify Mongoose schema validation and idempotent seed behavior.
  - A failure here means required fields or data relationships are not yet modeled or the seed is not preserving/reconciliating data correctly.
  - Final result: 5 of 5 tests pass.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Run after the data tier passes to verify route/service behavior, validation, aggregation, and workout selection.
  - A `501`, unexpected `4xx/5xx`, empty leaderboard, or wrong workout means service behavior is incomplete or validation is not deliberate.
  - Final result: 4 of 4 tests pass.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Run after API behavior passes to verify routing, API rendering, fetch targets, and loading/empty/error states.
  - A failure here means a route is still a placeholder or does not use the shared API client and accessible UI state contract.
  - Final result: 15 of 15 tests pass.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Run after API tests pass to catch TypeScript and service/signature errors.
  - This command may pass independently while contract tests still fail, so it does not replace the tier-specific tests.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Run after frontend tests pass to verify TypeScript compilation and the Vite production bundle.
  - This command may pass independently while contract tests still fail, so it does not replace the frontend test suite.

### Implementation order

1. Complete data schemas and seed behavior, then run the data contract tests.
2. Implement activity/team services and the leaderboard/workout services, then run the API contract tests.
3. Implement the React capability components through the shared API client, then run the frontend contract tests.
4. Run both build commands and preserve the relative `/api` browser routing and port boundaries.
