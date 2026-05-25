# AI Service (serverless)

Función compatible con **AWS Lambda** (Python 3.12). No usa base de datos: recibe un evento JSON y devuelve una respuesta estructurada.

## Prerrequisitos

- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)

## Probar en local

Desde esta carpeta (`ai-service`):

```bash
sam local invoke AiFunction --event event.json
```

Crea `event.json` con un contenido similar a:

```json
{
  "message": "Hola desde la sustentación"
}
```

## Desplegar (opcional)

```bash
sam build
sam deploy --guided
```
