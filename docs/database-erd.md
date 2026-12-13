# Database ERD - Vigilant AI

Entity-relationship diagram (Mermaid). Mirrors `database/schema/database-design.md` and the
TypeORM entities/migrations in `backend/`.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "1 role -> many users"
    USERS ||--o{ UPLOAD_BATCHES : "uploads"
    UPLOAD_BATCHES ||--o{ NETWORK_EVENTS : "contains"
    NETWORK_EVENTS ||--o{ PREDICTIONS : "classified over time"
    INCIDENTS }o--|| NETWORK_EVENTS : "may reference"
    INCIDENTS }o--|| PREDICTIONS : "may reference"
    USERS ||--o{ INCIDENTS : "creates"
    INCIDENTS ||--o{ INCIDENT_ASSIGNMENTS : "history"
    USERS ||--o{ INCIDENT_ASSIGNMENTS : "assignee / assigner"
    INCIDENTS ||--o{ INCIDENT_COMMENTS : "has"
    USERS ||--o{ INCIDENT_COMMENTS : "authors"
    USERS ||--o{ NOTIFICATIONS : "receives"
    INCIDENTS ||--o| NOTIFICATIONS : "about"
    USERS ||--o{ AUDIT_LOGS : "actor (nullable)"

    ROLES {
        int id PK
        string name UK
        string description
        timestamp created_at
    }
    USERS {
        uuid id PK
        string email UK
        string full_name
        string password_hash
        int role_id FK
        boolean is_active
        timestamp created_at
        timestamp updated_at
        timestamp last_login_at
    }
    UPLOAD_BATCHES {
        uuid id PK
        string file_name
        uuid uploaded_by FK
        int total_rows
        int valid_rows
        int rejected_rows
        jsonb rejection_summary
        string analysis_status
        string analysis_error
        timestamp uploaded_at
        timestamp analysis_started_at
        timestamp analysis_completed_at
    }
    NETWORK_EVENTS {
        uuid id PK
        uuid batch_id FK
        int row_number
        string source_ip
        string destination_ip
        int source_port
        int destination_port
        string protocol
        timestamp event_timestamp
        string original_label
        jsonb features
        timestamp created_at
    }
    PREDICTIONS {
        uuid id PK
        uuid event_id FK
        string predicted_label
        decimal confidence
        string model_name
        string model_version
        timestamp created_at
    }
    INCIDENTS {
        uuid id PK
        string title
        string description
        string severity
        string status
        uuid event_id FK
        uuid prediction_id FK
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
        timestamp resolved_at
    }
    INCIDENT_ASSIGNMENTS {
        uuid id PK
        uuid incident_id FK
        uuid assignee_id FK
        uuid assigned_by FK
        string note
        timestamp assigned_at
    }
    INCIDENT_COMMENTS {
        uuid id PK
        uuid incident_id FK
        uuid author_id FK
        string body
        timestamp created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        uuid incident_id FK
        string type
        string message
        boolean is_read
        timestamp created_at
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action
        string entity_type
        string entity_id
        jsonb metadata
        string ip_address
        timestamp created_at
    }
```

Notes:

- Every primary key is a UUID except `roles.id` (integer identity), per the fixed design decisions.
- `network_events` is UNIQUE on (`batch_id`, `row_number`); indexes exist on batch, timestamp and destination port.
- The current incident assignee is the newest `incident_assignments` row for that incident.
- Delete behavior: CASCADE batch->events->predictions and incident->assignments/comments/notifications(user);
  SET NULL incident->event/prediction and audit actor; RESTRICT user role and incident creator.
