# Diagrama de microservicios

Vista lógica: cada microservicio tiene su propia base de datos. No hay comunicación obligatoria entre servicios en esta fase.

```mermaid
flowchart TB
  subgraph clients["Clientes / Postman"]
    C[Cliente HTTP]
  end

  subgraph docker["Docker Compose - red interna"]
    AUTH[Auth Service :3001]
    DBA[(PostgreSQL auth_db)]

    USR[User Service :3002]
    DBU[(PostgreSQL user_db)]

    ORD[Order Service :3003]
    DBO[(PostgreSQL order_db)]

    PAY[Payment Service :3004]
    DBP[(PostgreSQL payment_db)]

    NOT[Notification Service :3005]
    DBN[(PostgreSQL notification_db)]
  end

  subgraph serverless["Serverless - AWS Lambda"]
    AI[AI Function]
  end

  C --> AUTH
  C --> USR
  C --> ORD
  C --> PAY
  C --> NOT

  AUTH --- DBA
  USR --- DBU
  ORD --- DBO
  PAY --- DBP
  NOT --- DBN

  C -. "invocación aparte SAM / consola AWS" .-> AI
```

## Descripción de la vista

- **Auth**: emisión y renovación de tokens; persistencia de usuarios de autenticación y refresh tokens.
- **User, Order, Payment, Notification**: dominios de negocio aislados con persistencia propia.
- **AI (Lambda)**: función stateless invocada por evento; sin base de datos en el ejemplo (procesamiento puro).
