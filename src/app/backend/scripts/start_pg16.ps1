# ReservoirTwin 本地独立 PostgreSQL 16（端口 5433）启动脚本
# 仅读写本项目 runtime/pgdata-16，严格隔离 EcoTwin（5432），不修改任何外部项目文件。
param(
    [int]$Port = 5433,
    [string]$PgBin = 'D:\a_lp\GH\tools\postgresql-16\bin',
    [string]$DataDir = 'D:\a_lp\ReservoirTwin\runtime\pgdata-16',
    [string]$LogFile = 'D:\a_lp\ReservoirTwin\runtime\logs\pg16-5433.log',
    [string]$DbUser = 'reservoir_twin',
    [string]$DbName = 'reservoir_twin'
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath (Join-Path $PgBin 'pg_ctl.exe'))) {
    throw "未找到 PostgreSQL 16 可执行文件：$PgBin"
}

$initdb = Join-Path $PgBin 'initdb.exe'
$pgCtl = Join-Path $PgBin 'pg_ctl.exe'
$psql = Join-Path $PgBin 'psql.exe'
$pgIsReady = Join-Path $PgBin 'pg_isready.exe'

$logDir = Split-Path -Parent $LogFile
if (-not (Test-Path -LiteralPath $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

# 1. 首次运行：初始化独立数据目录（UTF-8 + 本地 127.0.0.1 trust 认证，避免明文密码落盘）
if (-not (Test-Path -LiteralPath (Join-Path $DataDir 'PG_VERSION'))) {
    Write-Host "[PG16] 初始化 ReservoirTwin 独立数据库目录：$DataDir"
    if (-not (Test-Path -LiteralPath $DataDir)) {
        New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
    }
    & $initdb -D $DataDir -U $DbUser -E UTF8 --locale=C -A trust
    if ($LASTEXITCODE -ne 0) { throw "initdb 失败（exit=$LASTEXITCODE）" }

    $confPath = Join-Path $DataDir 'postgresql.conf'
    Add-Content -LiteralPath $confPath -Value @"

# --- ReservoirTwin 独立隔离配置 ---
listen_addresses = '127.0.0.1'
port = $Port
max_connections = 64
shared_buffers = 128MB
log_timezone = 'Asia/Shanghai'
timezone = 'Asia/Shanghai'
"@
}

# 2. 检查是否已在运行
& $pgIsReady -h 127.0.0.1 -p $Port -U $DbUser -q
if ($LASTEXITCODE -eq 0) {
    Write-Host "[PG16] PostgreSQL 16 已在 127.0.0.1:$Port 运行中。"
} else {
    Write-Host "[PG16] 正在启动 PostgreSQL 16（127.0.0.1:$Port）..."
    & $pgCtl -D $DataDir -l $LogFile -o "-p $Port -h 127.0.0.1" start
    if ($LASTEXITCODE -ne 0) { throw "pg_ctl start 失败（exit=$LASTEXITCODE），请检查日志：$LogFile" }
}

# 3. 确保业务数据库与测试数据库均已存在
foreach ($targetDb in @($DbName, "${DbName}_test")) {
    $exists = & $psql -h 127.0.0.1 -p $Port -U $DbUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$targetDb';"
    if ($LASTEXITCODE -ne 0) { throw "查询数据库列表失败（exit=$LASTEXITCODE）" }
    if (("$exists").Trim() -ne '1') {
        Write-Host "[PG16] 创建数据库：$targetDb"
        & $psql -h 127.0.0.1 -p $Port -U $DbUser -d postgres -c "CREATE DATABASE $targetDb OWNER $DbUser;"
        if ($LASTEXITCODE -ne 0) { throw "创建数据库 $targetDb 失败" }
    }
}

Write-Host "[PG16] 就绪：postgresql://${DbUser}@127.0.0.1:${Port}/${DbName}"
