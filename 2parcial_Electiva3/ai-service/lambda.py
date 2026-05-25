"""Handler AWS Lambda (serverless) — asistente IA básico."""


def generate_response(message: str) -> str:
    text = message.lower()

    if "pedido" in text or "orden" in text:
        return "Puedo ayudarte a consultar pedidos, pagos y notificaciones del sistema."
    if "pago" in text:
        return "El microservicio de pagos procesa pagos y registra el estado de las transacciones."
    if "usuario" in text:
        return "El servicio de usuarios permite registrar, listar y gestionar usuarios."
    if "hola" in text:
        return "Hola, soy el asistente IA del proyecto de microservicios."

    return (
        "Soy un asistente IA integrado al proyecto. "
        "Puedes preguntarme sobre usuarios, pedidos, pagos o notificaciones."
    )



def handler(event, context):
    if not isinstance(event, dict):
        event = {}

    message = event.get("message", "")

    return {
        "statusCode": 200,
        "body": {
            "ok": True,
            "question": message,
            "assistant": generate_response(message),
        },
    }
