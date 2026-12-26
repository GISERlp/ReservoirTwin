# 启动 ReservoirTwin FastAPI 后端服务（127.0.0.1:8090）
param(
    [switch]$Reload,
    [int]$Workers = 1,
    [string]$ForwardedAllowIps = '127.0.0.1'
)

$ErrorActionPreference = 'Stop'
$backendDir = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $backendDir

# 1. 确保独立 PostgreSQL 16（5433）处于运行状态
& (Join-Path $PSScriptRoot 'start_pg16.ps1')

# 2. 启动 Uvicorn（开启 --proxy-headers 信任本地 Nginx/反代传递的 X-Forwarded-* 请求头）
$uvicornArgs = @(
    'run', 'uvicorn', 'app.main:app',
    '--host', '127.0.0.1',
    '--port', '8090',
    '--proxy-headers',
    '--forwarded-allow-ips', $ForwardedAllowIps
)
if ($Reload) {
    $uvicornArgs += '--reload'
} elseif ($Workers -gt 1) {
    $uvicornArgs += @('--workers', "$Workers")
}
Write-Host "[API] 启动 ReservoirTwin Backend -> http://127.0.0.1:8090 (反代探活: /api/v1/health)"
& uv @uvicornArgs
