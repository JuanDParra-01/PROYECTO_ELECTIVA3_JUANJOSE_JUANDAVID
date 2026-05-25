# Modelo relacional por microservicio

Cada esquema pertenece exclusivamente a su microservicio (patrón *database per service*).

---

## Base de datos: `auth_db` (Auth Service)

### Tabla `auth_users`

| Columna        | Tipo        | Restricciones        |
|----------------|-------------|----------------------|
| id             | SERIAL      | PK                   |
| username       | VARCHAR(128)| UNIQUE, NOT NULL     |
| password_hash  | TEXT        | NOT NULL             |
| created_at     | TIMESTAMPTZ | NOT NULL, DEFAULT now() |

### Tabla `refresh_tokens`

| Columna        | Tipo        | Restricciones                          |
|----------------|-------------|------------------------------------------|
| id             | SERIAL      | PK                                       |
| user_id        | INTEGER     | NOT NULL, FK → auth_users(id) ON DELETE CASCADE |
| token_hash     | CHAR(64)    | NOT NULL (SHA-256 hex del refresh)     |
| expires_at     | TIMESTAMPTZ | NOT NULL                                 |
| revoked        | BOOLEAN     | NOT NULL, DEFAULT FALSE                  |
| created_at     | TIMESTAMPTZ | NOT NULL, DEFAULT now()                 |

**Relación**: `auth_users` 1 — N `refresh_tokens`.

---

## Base de datos: `user_db` (User Service)

### Tabla `business_users`

| Columna    | Tipo         | Restricciones    |
|------------|--------------|------------------|
| id         | SERIAL       | PK               |
| name       | VARCHAR(255) | NOT NULL         |
| email      | VARCHAR(255) | UNIQUE, NOT NULL |
| created_at | TIMESTAMPTZ  | NOT NULL, DEFAULT now() |

---

## Base de datos: `order_db` (Order Service)

### Tabla `orders`

| Columna     | Tipo         | Restricciones    |
|-------------|--------------|------------------|
| id          | SERIAL       | PK               |
| customer_id | VARCHAR(64)  | NOT NULL         |
| items_json  | JSONB        | NOT NULL         |
| status      | VARCHAR(32)  | NOT NULL, DEFAULT 'pending' |
| created_at  | TIMESTAMPTZ  | NOT NULL, DEFAULT now() |

---

## Base de datos: `payment_db` (Payment Service)

### Tabla `payments`

| Columna    | Tipo           | Restricciones    |
|------------|----------------|------------------|
| id         | SERIAL         | PK               |
| order_id   | VARCHAR(64)    | NOT NULL         |
| amount     | NUMERIC(12,2)  | NOT NULL         |
| currency   | VARCHAR(3)     | NOT NULL, DEFAULT 'USD' |
| status     | VARCHAR(32)    | NOT NULL, DEFAULT 'completed' |
| created_at | TIMESTAMPTZ    | NOT NULL, DEFAULT now() |

---

## Base de datos: `notification_db` (Notification Service)

### Tabla `notifications`

| Columna    | Tipo         | Restricciones    |
|------------|--------------|------------------|
| id         | SERIAL       | PK               |
| message    | TEXT         | NOT NULL         |
| channel    | VARCHAR(32)  | NOT NULL, DEFAULT 'generic' |
| created_at | TIMESTAMPTZ  | NOT NULL, DEFAULT now() |

---

## AI Service (serverless)

Sin tabla asociada en esta entrega: la función transforma el payload del evento y retorna un objeto JSON.
