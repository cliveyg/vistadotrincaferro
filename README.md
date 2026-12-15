# vistadotrincaferro
Guesthouse website

## Database

Postgres runs in the `db` container. On an empty volume it runs `db/*.sql` once, in name order. On an existing database, apply only the numbered files you have not run yet. `011_external_bookings.sql` is the newest.

Apply a migration to the live database:

```
docker compose up -d db
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < db/011_external_bookings.sql
```

Each migration uses `IF NOT EXISTS`, so re-running it is safe.

## Tests

Tests use the `db` container on `127.0.0.1:5432`. Before each run, `tests/support/test-database.ts` creates a `vista_test` database, applies every `db/*.sql` file, and drops it afterwards. Set `POSTGRES_USER` and `POSTGRES_PASSWORD` in `.env`.

```
docker compose up -d db
npm test
```

## Build and deploy

```
npm test
docker compose build app
docker compose up -d app
```

Run the database migrations first, then deploy.
