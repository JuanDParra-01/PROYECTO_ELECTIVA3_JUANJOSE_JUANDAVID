# Requisitos funcionales

Los siguientes requisitos describen el comportamiento esperado de cada componente para fines de sustentación y demostración local.

## RF-01 — Registro e inicio de sesión (Auth)

- **RF-01.1**: El sistema debe permitir registrar un usuario con `username` y `password`.
- **RF-01.2**: El sistema debe autenticar credenciales y, si son válidas, devolver un **access token** (JWT) de corta duración y un **refresh token** de mayor duración.
- **RF-01.3**: El access token debe incluir claims mínimos (`sub`, `username`, `role`).

## RF-02 — Renovación de token (Auth)

- **RF-02.1**: El cliente debe poder enviar un refresh token válido a un endpoint dedicado para obtener un **nuevo access token**.
- **RF-02.2**: Tras una renovación exitosa, el refresh token anterior debe **invalidarse** (rotación), entregándose un nuevo refresh token.
- **RF-02.3**: Los refresh tokens revocados o expirados deben ser rechazados.

## RF-03 — Validación de access token (Auth)

- **RF-03.1**: Debe existir un endpoint de verificación que acepte `Authorization: Bearer <access_token>` y devuelva los datos del token si es válido.

## RF-04 — Gestión de perfiles de negocio (User Service)

- **RF-04.1**: Crear un registro de usuario de negocio (`name`, `email`).
- **RF-04.2**: Listar todos los registros almacenados en su base de datos.

## RF-05 — Pedidos (Order Service)

- **RF-05.1**: Crear un pedido con datos JSON arbitrarios persistidos en base de datos.
- **RF-05.2**: Listar pedidos almacenados.

## RF-06 — Pagos (Payment Service)

- **RF-06.1**: Registrar un pago mediante `POST /payments` con `order_id` y `amount` (y `currency` opcional).
- **RF-06.2**: Consultar el listado de pagos con `GET /payments`.

## RF-07 — Notificaciones (Notification Service)

- **RF-07.1**: Registrar una notificación con `POST /notifications` (`message` obligatorio, `channel` opcional).
- **RF-07.2**: Listar notificaciones con `GET /notifications`.

## RF-08 — Función serverless (AI Service)

- **RF-08.1**: Dado un evento con campo `message`, la función debe devolver una respuesta estructurada que indique que el mensaje fue procesado (simulación de capa de IA / transformación).

## No objetivos (esta entrega)

- Orquestación saga, gateway unificado, colas de mensajería o despliegue en producción.
- Conexión obligatoria entre todos los microservicios.
