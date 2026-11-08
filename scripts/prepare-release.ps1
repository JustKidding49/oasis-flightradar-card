param([string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$package = Get-Content -LiteralPath (Join-Path $projectRoot 'package.json') -Raw | ConvertFrom-Json
$releaseVersion = $package.version
if (-not $OutputDirectory) {
  $OutputDirectory = Join-Path (Split-Path $projectRoot -Parent) "Releases/oasis-flightradar-card-v$releaseVersion"
}
$releaseRoot = [IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $releaseRoot) { throw "Le dossier existe déjà : $releaseRoot. Utiliser un nouveau dossier de sortie." }

# Liste explicite : aucune configuration privée, copie HA de test ou capture réelle.
$files = @(
  'package.json', 'hacs.json', 'LICENSE', 'NOTICE.md', 'README.md', 'README.fr.md', 'CHANGELOG.md', '.gitignore',
  '.github/workflows/test.yml', '.github/workflows/validate.yml',
  'examples/demo.html', 'scripts/build.cjs', 'scripts/screenshots.cjs',
  'scripts/measure-boards.cjs', 'scripts/preview-editor.cjs', 'scripts/preview-i18n.cjs',
  'scripts/mobile-preview.cjs', 'scripts/fetch-airport-locales.cjs', 'scripts/prepare-release.ps1',
  'docs/desktop.png', 'docs/mobile.png', 'docs/tablet.png',
  'docs/editor-desktop.png', 'docs/editor-mobile.png', 'docs/configuration-editor.md',
  "docs/release-v$releaseVersion.md", 'dist/oasis-flightradar-card.js'
)
$sourceFiles = @($files)
foreach ($folder in @('src', 'tests')) {
  $sourceFiles += Get-ChildItem -LiteralPath (Join-Path $projectRoot $folder) -File -Recurse | ForEach-Object {
    [IO.Path]::GetRelativePath($projectRoot, $_.FullName)
  }
}
foreach ($relative in $sourceFiles) {
  if (-not (Test-Path -LiteralPath (Join-Path $projectRoot $relative) -PathType Leaf)) { throw "Fichier requis absent : $relative" }
}
$sourceRoot = Join-Path $releaseRoot 'source'
New-Item -ItemType Directory -Path $sourceRoot -Force | Out-Null
foreach ($relative in $sourceFiles) {
  $target = Join-Path $sourceRoot $relative
  New-Item -ItemType Directory -Path (Split-Path $target -Parent) -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $projectRoot $relative) -Destination $target
}
$asset = Join-Path $releaseRoot 'oasis-flightradar-card.js'
Copy-Item -LiteralPath (Join-Path $sourceRoot 'dist/oasis-flightradar-card.js') -Destination $asset
$archive = Join-Path $releaseRoot "oasis-flightradar-card-v$releaseVersion-source.zip"
# Énumération explicite incluant .github et .gitignore dans l'archive.
$archiveFiles = Get-ChildItem -LiteralPath $sourceRoot -Force | Select-Object -ExpandProperty FullName
Compress-Archive -LiteralPath $archiveFiles -DestinationPath $archive -CompressionLevel Optimal
Copy-Item -LiteralPath (Join-Path $projectRoot "docs/release-v$releaseVersion.md") -Destination (Join-Path $releaseRoot 'RELEASE-NOTES.md')
$hashes = @($asset, $archive) | ForEach-Object {
  "{0}  {1}" -f (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash.ToLowerInvariant(), (Split-Path $_ -Leaf)
}
[IO.File]::WriteAllText((Join-Path $releaseRoot 'SHA256SUMS.txt'), ($hashes -join "`n") + "`n", [Text.UTF8Encoding]::new($false))
Write-Output "Release candidate préparée : $releaseRoot"
Write-Output 'Aucune publication GitHub et aucun déploiement Home Assistant effectués.'
