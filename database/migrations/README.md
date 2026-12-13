# database/migrations - documentation pointer

The real TypeORM migrations live in **`backend/src/database/migrations/`** (next to
`data-source.ts`, which the migration CLI uses). This root `database/` folder holds
documentation, the ERD/design notes and the SQL seed reference, as required by the spec.

Commands (from `backend/`):

```powershell
npm run migration:generate   # generate a new migration from entity changes
npm run migration:run        # apply all pending migrations
npm run migration:revert     # roll back the last migration
```
