"""Carga ai-service/lambda.py sin importar el módulo 'lambda' (palabra reservada)."""
import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
mod_path = ROOT / "ai-service" / "lambda.py"
spec = importlib.util.spec_from_file_location("ai_lambda_handler", mod_path)
mod = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(mod)

result = mod.handler({"message": "prueba sustentación"}, None)
assert result.get("statusCode") == 200
body = result.get("body")
assert isinstance(body, dict)
assert body.get("ok") is True
print("LAMBDA_OK", body.get("summary", "")[:80])
