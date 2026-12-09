# Copia de seguridad del proyecto MODO 2
# Uso: npm run backup
# Genera MODO2_backup_YYYY-MM-DD_YYNNN.zip en E:\Claude Code\web\backups\
# Excluye: node_modules, dist y .git

$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$backupDir   = 'E:\Claude Code\web\backups'
$excluded    = @('node_modules', 'dist', '.git')

# 1. Carpeta de destino
if (-not (Test-Path -LiteralPath $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir | Out-Null
}

# 2. Calcular YYNNN (2 últimos dígitos del año + contador de 3 cifras)
$yy   = (Get-Date).ToString('yy')
$max  = 0
Get-ChildItem -LiteralPath $backupDir -Filter '*.zip' -File | ForEach-Object {
    if ($_.Name -match "_$yy(\d{3})\.zip$") {
        $n = [int]$Matches[1]
        if ($n -gt $max) { $max = $n }
    }
}
$next     = $max + 1
$code     = '{0}{1:D3}' -f $yy, $next
$fileName = 'MODO2_backup_{0}_{1}.zip' -f (Get-Date).ToString('yyyy-MM-dd'), $code
$zipPath  = Join-Path $backupDir $fileName

if (Test-Path -LiteralPath $zipPath) {
    throw "Ya existe $fileName; abortando para no sobrescribir."
}

# 3. Comprimir (con exclusiones; Compress-Archive no las soporta)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$rootPrefix = $projectRoot.TrimEnd('\') + '\'
$files = Get-ChildItem -LiteralPath $projectRoot -Recurse -File -Force | Where-Object {
    $rel   = $_.FullName.Substring($rootPrefix.Length)
    $parts = $rel.Split('\')
    -not ($parts | Select-Object -SkipLast 1 | Where-Object { $excluded -contains $_ })
}

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($f in $files) {
        $entryName = $f.FullName.Substring($rootPrefix.Length).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, $f.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
}
finally {
    $zip.Dispose()
}

# 4. Resumen
$sizeMB = [math]::Round((Get-Item -LiteralPath $zipPath).Length / 1MB, 2)
Write-Host ''
Write-Host "Backup creado: $fileName"
Write-Host "Tamaño:        $sizeMB MB ($($files.Count) archivos)"
Write-Host "Ruta:          $zipPath"
