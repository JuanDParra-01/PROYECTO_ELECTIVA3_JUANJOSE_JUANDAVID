# Proyecto semestre — microservicios + serverless

Entrega académica: **5 microservicios dockerizados** (cada uno con **PostgreSQL** propio) y **1 función serverless** (AWS Lambda). La documentación está en la carpeta `DOCUMENTACION/`.

## Requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (o Docker Engine + Compose v2)

## Puesta en marcha

En la raíz del proyecto:

```powershell
docker compose up --build
```

Servicios HTTP (mapeados al host):

| Servicio        | Puerto | Base de datos     |
|-----------------|--------|-------------------|
| Auth            | 3001   | `auth_db`         |
| User            | 3002   | `user_db`         |
| Order           | 3003   | `order_db`        |
| Payment         | 3004   | `payment_db`      |
| Notification    | 3005   | `notification_db` |

Credenciales PostgreSQL (solo desarrollo): usuario `app`, contraseña `appsecret`.

## Auth: token y renovación

1. Registrar usuario:

```powershell
curl -X POST http://localhost:3001/register -H "Content-Type: application/json" -d "{\"username\":\"demo\",\"password\":\"secret123\"}"
```

2. Login (obtener `accessToken` y `refreshToken`):

```powershell
curl -X POST http://localhost:3001/login -H "Content-Type: application/json" -d "{\"username\":\"demo\",\"password\":\"secret123\"}"
```

3. Renovar access token (rotación de refresh):

```powershell
curl -X POST http://localhost:3001/refresh -H "Content-Type: application/json" -d "{\"refreshToken\":\"PEGAR_REFRESH_AQUI\"}"
```

4. Verificar JWT:

```powershell
curl http://localhost:3001/verify -H "Authorization: Bearer PEGAR_ACCESS_AQUI"
```

## Otros servicios (ejemplos)

- User: `POST http://localhost:3002/users` con `{"name":"Ana","email":"ana@example.com"}` — `GET http://localhost:3002/users`
- Order: `POST http://localhost:3003/orders` con `{"customer_id":"c1","items":[{"sku":"x","qty":1}]}` — `GET http://localhost:3003/orders`
- Payment: `POST http://localhost:3004/payments` con `{"order_id":"1","amount":19.99}` — `GET http://localhost:3004/payments`
- Notification: `POST http://localhost:3005/notifications` con `{"message":"Pedido listo","channel":"email"}` — `GET http://localhost:3005/notifications`

## Serverless (`ai-service`)

Ver `ai-service/README.md`. Resumen: con AWS SAM CLI, desde `ai-service`:

```powershell
sam local invoke AiFunction --event event.json
```

## Verificación de entregables (avance)

Con **Docker apagado** valida documentación, Dockerfiles, rutas de auth en código y el handler Lambda en Python. Con **Docker encendido** además levanta el stack, prueba HTTP en los puertos 3001–3005 (incluye rotación de refresh) y al final hace `docker compose down`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verificar-entregables.ps1
```

Prueba solo la Lambda:

```powershell
python .\scripts\test_lambda.py
```

## Notas

- La carpeta `gateway/` es código de ejemplo **no** incluido en `docker compose` (los servicios no requieren estar integrados en esta entrega).
- Para la sustentación, prepare demostración en vivo con `docker compose` y, si puede, una invocación local de la Lambda.

## Nueva funcionalidad: Asistente IA

Se agregó un asistente IA básico en el proyecto para responder preguntas relacionadas con:

- Usuarios
- Pedidos
- Pagos
- Notificaciones

### Endpoint disponible en el gateway

```powershell
curl -X POST http://localhost:3000/assistant -H "Content-Type: application/json" -d "{\"message\":\"Consultar pedido\"}"
```

Ejemplo de respuesta:

```json
{
  "question": "Consultar pedido",
  "assistant": "Puedes consultar pedidos desde el microservicio Order."
}
```
