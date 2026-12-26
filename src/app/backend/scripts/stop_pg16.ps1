# 停止 ReservoirTwin 独立 PostgreSQL 16（端口 5433）
param(
    [string]$PgBin = 'D:\a_lp\GH\tools\postgresql-16\bin',
    [string]$DataDir = 'D:\a_lp\ReservoirTwin\runtime\pgdata-16'
)

$ErrorActionPreference = 'Stop'
$pgCtl = Join-Path $PgBin 'pg_ctl.exe'
if (-not (Test-Path -LiteralPath (Join-Path $DataDir 'postmaster.pid'))) {
    Write-Host "[PG16] 未检测到运行中的 ReservoirTwin PostgreSQL 实例。"
    exit 0
}
& $pgCtl -D $DataDir stop -m fast
if ($LASTEXITCODE -ne 0) { throw "pg_ctl stop 失败（exit=$LASTEXITCODE）" }
Write-Host "[PG16] 已安全停止。"
