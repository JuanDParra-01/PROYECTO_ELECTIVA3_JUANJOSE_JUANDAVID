# Descripción general del proyecto

## Nombre del sistema

**Plataforma de comercio modular (demostración académica)** — conjunto de microservicios independientes que modelan dominios típicos de un e-commerce: identidad, catálogo de usuarios del negocio, pedidos, pagos y notificaciones, más una función serverless para procesamiento ligero tipo “IA asistida”.

## Propósito

El objetivo es demostrar arquitectura basada en microservicios con **una base de datos por servicio**, contenedores **Docker** y un componente **serverless** desacoplado, alineado con buenas prácticas de límites de dominio y despliegue independiente (sin requerir integración completa entre servicios en esta fase).

## Alcance actual

- Cada microservicio expone una API REST mínima **funcional** y persiste datos en **PostgreSQL** dedicado.
- El microservicio de **autenticación** emite **tokens de acceso (JWT)** y gestiona **renovación mediante refresh token** (con rotación).
- Los servicios **no están obligatoriamente integrados** entre sí ni desplegados en nube; pueden probarse de forma aislada vía `docker compose`.
- Un **microservicio serverless** (`ai-service`) implementa un handler compatible con AWS Lambda y puede ejecutarse localmente con AWS SAM CLI.

## Tecnologías

| Componente        | Tecnología                          |
|------------------|--------------------------------------|
| Auth             | Node.js (Express), JWT, PostgreSQL   |
| Usuarios negocio | Node.js (Express), PostgreSQL        |
| Pedidos          | Python (FastAPI), PostgreSQL         |
| Pagos            | Go (stdlib + driver pgx), PostgreSQL |
| Notificaciones   | Node.js (Express), PostgreSQL        |
| Serverless       | Python 3.12, AWS Lambda (handler)    |
| Orquestación local | Docker Compose                     |

## Cómo ejecutar (resumen)

Desde la raíz del repositorio:

```bash
docker compose up --build
```

Detalle de puertos y pruebas: ver `README.md` en la raíz del proyecto.
