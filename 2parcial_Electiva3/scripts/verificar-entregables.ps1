# Verificación de entregables del proyecto (documentación + APIs + serverless).
# Uso: desde la raíz del repo, con Docker Desktop ENCENDIDO:
#   powershell -ExecutionPolicy Bypass -File .\scripts\verificar-entregables.ps1
# Sin Docker: solo valida documentación y la función Lambda en Python.

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

$fallos = @()
$ok = @()

function Paso($nombre, $condicion, $detalle) {
  if ($condicion) {
    $script:ok += "[OK] $nombre"
    if ($detalle) { Write-Host "[OK] $nombre - $detalle" -ForegroundColor Green }
    else { Write-Host "[OK] $nombre" -ForegroundColor Green }
  }
  else {
    $script:fallos += "[FALLO] $nombre"
    Write-Host "[FALLO] $nombre" -ForegroundColor Red
  }
}

Write-Host "`n=== 1. Documentación ===" -ForegroundColor Cyan
$docs = @(
  "DOCUMENTACION\01-descripcion-general.md",
  "DOCUMENTACION\02-requisitos-funcionales.md",
  "DOCUMENTACION\03-diagrama-microservicios.md",
  "DOCUMENTACION\04-modelos-relacionales.md"
)
foreach ($d in $docs) {
  Paso "Existe $d" (Test-Path (Join-Path $Root $d)) ""
}

foreach ($d in $docs) {
  $full = Join-Path $Root $d
  if (Test-Path $full) {
    $t = Get-Content $full -Raw -Encoding UTF8
    if ($d -match "03-diagrama") {
      Paso "Diagrama contiene mermaid" ($t -match "mermaid") $d
    }
    if ($d -match "04-modelo") {
      Paso "Modelo menciona tablas por BD" ($t -match "auth_db|user_db|order_db") $d
    }
  }
}

Write-Host "`n=== 2. Artefactos Docker por microservicio (mínimo 4 + auth) ===" -ForegroundColor Cyan
$dockerServicios = @(
  "auth-service\Dockerfile",
  "user-service\Dockerfile",
  "order-service\Dockerfile",
  "payment-service\Dockerfile",
  "notification-service\Dockerfile"
)
foreach ($f in $dockerServicios) {
  Paso "Existe $f" (Test-Path (Join-Path $Root $f)) ""
}
Paso "docker-compose.yml define auth y user-db" ((Test-Path (Join-Path $Root "docker-compose.yml")) -and ((Get-Content (Join-Path $Root "docker-compose.yml") -Raw) -match "auth-db") -and ((Get-Content (Join-Path $Root "docker-compose.yml") -Raw) -match "notification:")) ""

Write-Host "`n=== 3. Auth: token + renovación (código) ===" -ForegroundColor Cyan
$authJs = Join-Path $Root "auth-service\index.js"
if (Test-Path $authJs) {
  $a = Get-Content $authJs -Raw -Encoding UTF8
  Paso "POST /login emite tokens" ($a -match "/login" -and $a -match "accessToken|jwt\.sign") ""
  Paso "POST /refresh con rotación" ($a -match "/refresh" -and $a -match "revoked|REVOK") ""
  Paso "GET /verify o validación Bearer" ($a -match "/verify" -and $a -match "Bearer|authorization") ""
}

Write-Host "`n=== 4. Serverless (Python) ===" -ForegroundColor Cyan
$lambdaPath = Join-Path $Root "ai-service\lambda.py"
Paso "Existe ai-service\lambda.py" (Test-Path $lambdaPath) ""
Paso "Existe ai-service\template.yaml (SAM)" (Test-Path (Join-Path $Root "ai-service\template.yaml")) ""

$testLambda = Join-Path $Root "scripts\test_lambda.py"
if (Test-Path $testLambda) {
  $out = & python $testLambda 2>&1
  Paso "Lambda handler ejecuta y responde" ($LASTEXITCODE -eq 0 -and "$out" -match "LAMBDA_OK") "$out"
}
else {
  Paso "Lambda handler ejecuta y responde" $false "falta scripts\test_lambda.py"
}

Write-Host "`n=== 5. Pruebas HTTP con Docker (opcional) ===" -ForegroundColor Cyan
$prevEap = $ErrorActionPreference
$ErrorActionPreference = 'SilentlyContinue'
$null = docker info 2>&1
$dockerUp = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = $prevEap

if (-not $dockerUp) {
  Write-Host "Docker no responde: inicie Docker Desktop y vuelva a ejecutar este script para probar los puertos 3001-3005." -ForegroundColor Yellow
  Write-Host "[SKIP] Pruebas HTTP E2E (requieren Docker en ejecucion)" -ForegroundColor Yellow
}
else {
  # Docker escribe progreso de build en stderr; con $ErrorActionPreference Stop PowerShell lo trata como error fatal.
  $eapE2e = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  Write-Host "[OK] Docker disponible - ejecutando pruebas E2E" -ForegroundColor Green
  Write-Host "Levantando stack (puede tardar varios minutos la primera vez)..." -ForegroundColor Gray
  $composeFile = Join-Path $Root "docker-compose.yml"
  $composeUpOut = & docker compose -f $composeFile up --build -d 2>&1
  $upExit = $LASTEXITCODE
  $composeUpOut | ForEach-Object { Write-Host $_ }
  if ($upExit -ne 0) {
    Write-Host "[FALLO] docker compose up salio con codigo $upExit" -ForegroundColor Red
    $ErrorActionPreference = $eapE2e
    $fallos += "[FALLO] docker compose up"
  }
  else {
  Start-Sleep -Seconds 15

  function Try-Http($method, $url, $bodyObj = $null, $headers = @{}) {
    try {
      $params = @{ Uri = $url; Method = $method; TimeoutSec = 60 }
      if ($null -ne $bodyObj) {
        $params.Body = ($bodyObj | ConvertTo-Json -Compress)
        if (-not $headers.ContainsKey('Content-Type')) { $headers = $headers + @{ 'Content-Type' = 'application/json' } }
      }
      if ($headers.Count) { $params.Headers = $headers }
      return Invoke-RestMethod @params
    }
    catch {
      return $null
    }
  }

  $user = "verif_$([guid]::NewGuid().ToString('N').Substring(0,8))"
  $reg = Try-Http POST "http://127.0.0.1:3001/register" @{ username = $user; password = 'Secret123!' }
  Paso "Auth POST /register" ($null -ne $reg) ""

  $login = Try-Http POST "http://127.0.0.1:3001/login" @{ username = $user; password = 'Secret123!' }
  $access = $login.accessToken
  $refresh = $login.refreshToken
  Paso "Auth POST /login devuelve accessToken y refreshToken" ($access -and $refresh) ""

  $v = Try-Http GET "http://127.0.0.1:3001/verify" $null @{ Authorization = "Bearer $access" }
  Paso "Auth GET /verify con Bearer" ($null -ne $v -and $v.valid -eq $true) ""

  $ref2 = Try-Http POST "http://127.0.0.1:3001/refresh" @{ refreshToken = $refresh }
  $access2 = $ref2.accessToken
  $refresh2 = $ref2.refreshToken
  Paso "Auth POST /refresh devuelve nuevos tokens" ($access2 -and $refresh2 -and $refresh2 -ne $refresh) ""

  $refOld = Try-Http POST "http://127.0.0.1:3001/refresh" @{ refreshToken = $refresh }
  Paso "Refresh antiguo rechazado tras rotacion" ($null -eq $refOld) ""

  $u = Try-Http POST "http://127.0.0.1:3002/users" @{ name = 'Test'; email = "$user@t.test" }
  $ul = Try-Http GET "http://127.0.0.1:3002/users"
  Paso "User POST/GET persiste" ($null -ne $u -and (@($ul).Count -ge 1)) ""

  $o = Try-Http POST "http://127.0.0.1:3003/orders" @{ customer_id = 'c1'; items = @(@{ sku = 'a'; qty = 1 }) }
  $ol = Try-Http GET "http://127.0.0.1:3003/orders"
  Paso "Order POST/GET persiste" ($null -ne $o -and (@($ol).Count -ge 1)) ""

  $p = Try-Http POST "http://127.0.0.1:3004/payments" @{ order_id = '1'; amount = 10.5 }
  $pl = Try-Http GET "http://127.0.0.1:3004/payments"
  Paso "Payment POST/GET persiste" ($null -ne $p -and (@($pl).Count -ge 1)) ""

  $n = Try-Http POST "http://127.0.0.1:3005/notifications" @{ message = 'Hola'; channel = 'email' }
  $nl = Try-Http GET "http://127.0.0.1:3005/notifications"
  Paso "Notification POST/GET persiste" ($null -ne $n -and (@($nl).Count -ge 1)) ""

  Write-Host "Deteniendo contenedores..." -ForegroundColor Gray
  & docker compose -f $composeFile down 2>&1 | Out-Null
  }
  $ErrorActionPreference = $eapE2e
}

Write-Host "`n=== Resumen ===" -ForegroundColor Cyan
Write-Host "Aprobados: $($ok.Count)" -ForegroundColor Green
Write-Host "Fallos: $($fallos.Count)" -ForegroundColor $(if ($fallos.Count -eq 0) { 'Green' } else { 'Red' })
if ($fallos.Count -gt 0) {
  $fallos | ForEach-Object { Write-Host $_ -ForegroundColor Red }
  exit 1
}
exit 0
