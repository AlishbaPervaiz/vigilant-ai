# Database folder - Vigilant AI

Purpose of this folder: **documentation and SQL reference only**. The executable TypeORM
entities and migrations live in `backend/src/...` and `backend/src/database/migrations/`
(`synchronize` is always `false`).

Contents:

- `schema/database-design.md` - table-by-table design, keys, constraints, indexes, normalization notes.
- `seeds/initial-roles.sql` - SQL mirror of the role seed (the executable seed is `backend/src/database/seed.ts`, run with `npm run seed`).
- `migrations/README.md` - how migrations are generated/run/reverted.

## Create the database (one time, PostgreSQL 14+)

```powershell
psql -U postgres -h localhost
# CREATE USER vigilant_user WITH PASSWORD 'ChooseAStrongPassword123';
# CREATE DATABASE vigilant_ai OWNER vigilant_user;
# \c vigilant_ai
# CREATE EXTENSION IF NOT EXISTS pgcrypto;
# \q
```

Then apply the schema and seed from the backend folder:

```powershell
cd backend
npm run migration:run
npm run seed
```
