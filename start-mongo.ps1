# Starts a project-local MongoDB 8.2 single-node replica set (rs0) on port 27017
# Does NOT touch your system MongoDB config or service.

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $ProjectRoot ".mongo-data"
$LogFile = Join-Path $DataDir "mongod.log"
$MongodExe = "C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe"

if (-not (Test-Path $MongodExe)) {
  Write-Error "mongod.exe not found at $MongodExe. Update the path or use MongoDB Atlas."
  exit 1
}

New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

Write-Host "Starting local MongoDB replica set (rs0) on 127.0.0.1:27018..." -ForegroundColor Cyan
Write-Host "Data directory: $DataDir"
Write-Host "On first run, initiate the replica set once using backend/scripts/init-rs.js:"
Write-Host "  node backend/scripts/init-rs.js" -ForegroundColor Yellow

& $MongodExe --dbpath $DataDir --logpath $LogFile --port 27018 --bind_ip 127.0.0.1 --replSet rs0
