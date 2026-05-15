# MongoDB schema

Database name: `expense_tracker`

Three collections, each indexed on the fields that support live search, user-scoped queries, and admin audit filtering.

## `users`

| Field            | Type     | Notes                                                            |
| ---------------- | -------- | ---------------------------------------------------------------- |
| `_id`            | ObjectId | Primary key                                                      |
| `username`       | string   | Unique, 3 to 30 characters, letters, numbers, hyphen, underscore |
| `email`          | string   | Unique when present, sparse index                                |
| `password_hash`  | string   | bcrypt hash of `password + pepper`                               |
| `role`           | string   | `"admin"` or `"user"`                                            |
| `created_at`     | string   | ISO 8601 UTC timestamp when the account was created              |
| `last_login_at`  | string   | ISO 8601 UTC timestamp of the most recent successful login, or `null` if the account has never signed in |

Indexes: `username` unique, `email` unique sparse.

## `expenses`

| Field         | Type     | Notes                                                |
| ------------- | -------- | ---------------------------------------------------- |
| `_id`         | ObjectId | Primary key                                          |
| `user_id`     | string   | Foreign key to `users._id`, stored as hex string     |
| `title`       | string   | Short label for the expense                          |
| `category`    | string   | Category name, used for grouping                     |
| `amount`      | number   | Positive decimal                                     |
| `date`        | string   | `YYYY-MM-DD`                                         |
| `description` | string   | Optional free text                                   |
| `created_at`  | string   | ISO 8601 UTC timestamp                               |
| `updated_at`  | string   | ISO 8601 UTC timestamp                               |

Indexes: compound `(user_id asc, date desc)`, compound `(user_id asc, category asc)`.

## `user_activities`

| Field        | Type     | Notes                                                                                     |
| ------------ | -------- | ----------------------------------------------------------------------------------------- |
| `_id`        | ObjectId | Primary key                                                                               |
| `user_id`    | string   | Actor's id as hex string                                                                  |
| `username`   | string   | Denormalised for cheap display                                                            |
| `action`     | string   | `login`, `logout`, `register`, `create_expense`, `update_expense`, `delete_expense`, `create_user`, `update_user`, `delete_user` |
| `entity`     | string   | Affected entity type, e.g. `user` or `expense`                                            |
| `entity_id`  | string   | Affected entity's id                                                                      |
| `details`    | string   | Freeform context, e.g. the expense title                                                  |
| `timestamp`  | string   | ISO 8601 UTC                                                                              |
| `ip`         | string   | Caller IP address                                                                         |

Indexes: compound `(user_id asc, timestamp desc)`, single `(timestamp desc)`.
