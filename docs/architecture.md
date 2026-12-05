# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Code flowchart

This flowchart shows the application entities and the relationships that carry requests and data through the three tiers.

```mermaid
flowchart TB
    subgraph Presentation["Presentation tier"]
        App["App"]
        Card["CapabilityCard"]
        Activities["Activities"]
        Teams["Teams"]
        Leaderboard["Leaderboard"]
        Workouts["Workouts"]
        Client["api/client"]

        App --> Activities
        App --> Teams
        App --> Leaderboard
        App --> Workouts
        Activities --> Card
        Teams --> Card
        Leaderboard --> Card
        Workouts --> Card
        Activities --> Client
        Teams --> Client
        Leaderboard --> Client
        Workouts --> Client
    end

    subgraph Logic["Logic tier"]
        Router["apiRouter"]
        Service["octofitService"]

        Router -->|"list/create activities"| Service
        Router -->|"list/create teams"| Service
        Router -->|"aggregate points"| Service
        Router -->|"suggest workouts"| Service
    end

    subgraph Data["Data tier"]
        User["User"]
        TeamModel["Team"]
        ActivityModel["Activity"]
        WorkoutModel["Workout"]
        Seed["seed"]
        Mongo[(MongoDB)]

        User -.->|"team"| TeamModel
        TeamModel -.->|"members"| User
        ActivityModel -->|"user"| User
        ActivityModel -->|"team"| TeamModel
        Seed --> User
        Seed --> TeamModel
        Seed --> ActivityModel
        Seed --> WorkoutModel
        User --> Mongo
        TeamModel --> Mongo
        ActivityModel --> Mongo
        WorkoutModel --> Mongo
    end

    Client -->|"/api requests"| Router
    Service --> User
    Service --> TeamModel
    Service --> ActivityModel
    Service --> WorkoutModel

    classDef frontend fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef backend fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef database fill:#fef3c7,stroke:#d97706,color:#78350f

    class App,Card,Activities,Teams,Leaderboard,Workouts,Client frontend
    class Router,Service backend
    class User,TeamModel,ActivityModel,WorkoutModel,Seed,Mongo database
```

## UML class structure

This diagram shows the core application structures and their attributes and relationships.

```mermaid
classDiagram
    direction LR

    namespace Presentation {
        class App {
            +Routes routes
        }
        class CapabilityCard {
            +string title
            +string description
            +boolean loading
            +string error
            +string emptyText
            +boolean isEmpty
            +ReactNode children
        }
        class Activities {
            +Activity[] activities
            +boolean loading
            +string error
        }
        class Teams {
            +Team[] teams
            +boolean loading
            +string error
        }
        class Leaderboard {
            +Ranking[] leaderboard
            +boolean loading
            +string error
        }
        class Workouts {
            +Suggestion[] suggestions
            +boolean loading
            +string error
        }
        class ApiClient {
            +getJson(path) Promise~T~
        }
    }

    namespace Logic {
        class ApiRouter {
            +GET activities
            +POST activities
            +GET teams
            +POST teams
            +GET leaderboard
            +GET workouts/suggestions
        }
        class OctofitService {
            +listActivities() Promise
            +createActivity(input) Promise~Activity~
            +listTeams() Promise
            +createTeam(input) Promise~Team~
            +getLeaderboard() Promise~Ranking[]~
            +suggestWorkouts(email) Promise~Suggestion[]~
        }
    }

    namespace Data {
        class User {
            +ObjectId _id
            +string name
            +string email
            +ObjectId team
            +string fitnessGoal
        }
        class Team {
            +ObjectId _id
            +string name
            +string mascot
            +ObjectId[] members
        }
        class Activity {
            +ObjectId _id
            +ObjectId user
            +ObjectId team
            +string type
            +number minutes
            +number points
            +Date occurredAt
        }
        class Workout {
            +ObjectId _id
            +string title
            +string focus
            +number minutes
            +string difficulty
        }
    }

    App --> Activities
    App --> Teams
    App --> Leaderboard
    App --> Workouts
    Activities --> CapabilityCard
    Teams --> CapabilityCard
    Leaderboard --> CapabilityCard
    Workouts --> CapabilityCard
    Activities --> ApiClient
    Teams --> ApiClient
    Leaderboard --> ApiClient
    Workouts --> ApiClient

    ApiClient ..> ApiRouter : HTTP JSON
    ApiRouter --> OctofitService
    OctofitService --> User
    OctofitService --> Team
    OctofitService --> Activity
    OctofitService --> Workout

    User "1" --> "0..1" Team : team
    Team "1" o-- "0..*" User : members
    Activity "*" --> "1" User : user
    Activity "*" --> "1" Team : team
```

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
