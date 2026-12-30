# Setup for development

You need Node.js 20.9 or newer. Nothing else has to be installed: a private PostgreSQL for development comes with the npm packages.

```bash
npm install          # also copies Monaco and Pyodide to public/ and generates the Prisma client
npm run setup        # creates .env with a random session secret (does nothing if .env exists)
npm run db:start     # starts PostgreSQL on port 5455; keep this terminal open
```

In a second terminal:

```bash
npm run db:migrate   # creates the tables
npm run db:seed      # adds the course, missions, templates, achievements and demo accounts
npm run dev          # http://localhost:3000
```

To use your own PostgreSQL, change `DATABASE_URL` in `.env` and skip `db:start`.

## Demo accounts

Created only while `SEED_DEMO="true"`. The seed refuses to create them when `NODE_ENV=production`.

| Role | Email | Password |
| --- | --- | --- |
| Student | student@codeflow.test | codeflow-demo |
| Teacher | teacher@codeflow.test | codeflow-demo |
| Admin | admin@codeflow.test | codeflow-demo |

Students can join the demo class with the code `DEMO01`.

## Checks

| Command | What it does | Needs |
| --- | --- | --- |
| `npm run typecheck` | Strict TypeScript check | |
| `npm run lint` | ESLint | |
| `npm test` | Unit tests of the engine and the rules | |
| `npm run test:integration` | Services against PostgreSQL | `db:start` |
| `npm run test:e2e` | Builds the app and tests it in Google Chrome on port 3100 | `db:start`, Chrome |

Integration tests use the database `codeflow_test` and browser tests use `codeflow_e2e`. Both refuse to run on a database without `test` or `e2e` in its name, so your own data is safe. Set `TEST_DATABASE_URL` or `E2E_DATABASE_URL` to use another server.

## Common problems

- **"SESSION_SECRET must contain at least 32 characters"**: run `npm run setup`, or fill in the value in an existing `.env`.
- **"Can't reach database server"**: `npm run db:start` is not running, or `DATABASE_URL` has another port.
- **The code editor or Python does not load**: run `npm run assets`.
