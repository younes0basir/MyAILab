@echo off
setlocal
cd /d "%~dp0"

if /I "%~1"=="--help" goto :help
if /I "%~1"=="-h" goto :help
if /I "%~1"=="/?" goto :help

if not exist "frontend\package.json" goto :notroot
if not exist "backend\package.json" goto :notroot

set "SETUP_ARG=%~1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:SETUP_BAT='%~f0'; $raw = Get-Content -LiteralPath $env:SETUP_BAT -Raw; $mark = '###MYAILAB_PS' + '1###'; $i = $raw.IndexOf($mark); if ($i -lt 0) { throw 'missing script' }; $i = $raw.IndexOf([char]10, $i) + 1; $j = $raw.LastIndexOf($mark); if ($j -le $i) { throw 'missing script end' }; Invoke-Expression $raw.Substring($i, $j - $i)"
exit /b

:notroot
echo.
echo   setup-env: put this file in the MyAILab root, next to frontend and backend.
echo   Then run:
echo.
echo     setup-env.bat
echo.
exit /b 1

:help
echo.
echo   MyAILab  setup-env
echo.
echo   Writes the frontend and backend env files stored in this batch.
echo   Run it in a terminal from the repository root.
echo.
echo     setup-env.bat
echo     setup-env.bat --dry-run
echo.
echo   The shared API address is saved in this file:
echo     https://desktop-d4s3nko.tail7f42f1.ts.net
echo   It stays the same on any Wi-Fi. Do not replace it with a trycloudflare address.
echo.
echo   Existing env files in frontend and backend are replaced.
echo   Values are not printed.
echo.
exit /b 0

###MYAILAB_PS1###
$ErrorActionPreference = 'Stop'

function Take([string]$name) {
  $token = "___${name}___"
  $start = $raw.IndexOf($token)
  if ($start -lt 0) { throw "This batch is missing the $name block." }
  $start = $raw.IndexOf([char]10, $start) + 1
  $end = $raw.IndexOf($token, $start)
  if ($end -lt 0) { throw "This batch is missing the end of the $name block." }
  return $raw.Substring($start, $end - $start).Trim([char]13, [char]10)
}

function Say([string]$label, [string]$text, [string]$color) {
  Write-Host ('  {0,-10} {1}' -f $label, $text) -ForegroundColor $color
}

function HasKey([string]$text, [string]$key) {
  return [regex]::IsMatch($text, ('(?m)^' + [regex]::Escape($key) + '=\S'))
}

try {
  $root = (Get-Location).Path
  $arg = [string]$env:SETUP_ARG
  $dry = $arg -eq '--dry-run'
  if ($dry) { $arg = '' }
  if ($arg -and $arg -notlike 'http*') {
    throw "Unknown argument: $arg`nRun setup-env.bat --help"
  }

  $savedFront = Take 'FRONT'
  $back = Take 'BACK'
  $savedApi = ''
  foreach ($line in ($savedFront -split "`n")) {
    $line = $line.TrimEnd("`r")
    if ($line -like 'VITE_DEV_API_ORIGIN=*') {
      $savedApi = $line.Substring(20).Trim().TrimEnd('/')
    }
  }
  if (-not $savedApi) { throw 'The saved frontend block has no VITE_DEV_API_ORIGIN.' }

  $api = $savedApi
  $source = 'saved in this file'
  if ($arg) {
    $api = $arg.Trim().TrimEnd('/')
    $source = 'argument'
  } elseif ($savedApi -like '*.ts.net') {
    $api = $savedApi
    $source = 'stable tailscale address'
  } else {
    $docker = Get-Command docker -ErrorAction SilentlyContinue
    if ($docker) {
      $previous = $ErrorActionPreference
      $ErrorActionPreference = 'Continue'
      try {
        $logs = & docker logs myailab-tunnel 2>&1 | Out-String
        $found = [regex]::Matches([string]$logs, 'https://[a-z0-9-]+\.trycloudflare\.com')
        if ($found.Count -gt 0) {
          $api = $found[$found.Count - 1].Value
          $source = 'running tunnel'
        }
      } catch {
        $source = 'saved in this file'
      } finally {
        $ErrorActionPreference = $previous
      }
    }
  }

  $frontLines = New-Object System.Collections.Generic.List[string]
  foreach ($line in ($savedFront -split "`n")) {
    $line = $line.TrimEnd("`r")
    if ($line -like 'VITE_DEV_API_ORIGIN=*') {
      $frontLines.Add("VITE_DEV_API_ORIGIN=$api")
    } else {
      $frontLines.Add($line)
    }
  }
  $frontOut = ($frontLines -join "`n").Trim() + "`n"
  $backOut = $back.Trim() + "`n"

  Write-Host ''
  Write-Host '  MyAILab  setup-env' -ForegroundColor Cyan
  Write-Host ''
  Say 'root' $root 'Gray'
  Say 'api' $api 'White'
  Say 'source' $source 'DarkGray'
  Write-Host ''

  $files = @(
    @{ Rel = 'frontend\.env.local'; Body = $frontOut },
    @{ Rel = 'frontend\.env.development.local'; Body = $frontOut },
    @{ Rel = 'backend\.env.local'; Body = $backOut }
  )

  $utf8 = New-Object System.Text.UTF8Encoding $false
  foreach ($file in $files) {
    $full = Join-Path $root $file.Rel
    if ($dry) {
      $verb = $(if (Test-Path -LiteralPath $full) { 'would replace' } else { 'would create' })
    } elseif (Test-Path -LiteralPath $full) {
      $verb = 'replaced'
      [System.IO.File]::WriteAllText($full, $file.Body, $utf8)
    } else {
      $verb = 'created'
      [System.IO.File]::WriteAllText($full, $file.Body, $utf8)
    }
    Say $verb $file.Rel 'Green'
  }

  Write-Host ''
  if ($dry) {
    Say 'dry-run' 'no files were changed' 'Yellow'
    Write-Host ''
    [Environment]::Exit(0)
  }

  $problems = New-Object System.Collections.Generic.List[string]
  if (-not (HasKey $frontOut 'VITE_DEV_API_ORIGIN')) { $problems.Add('frontend is missing VITE_DEV_API_ORIGIN') }
  foreach ($key in @('DATABASE_URL', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET')) {
    if (-not (HasKey $backOut $key)) { $problems.Add("backend is missing $key") }
  }
  if (-not $env:agnes -and -not $env:AGNES_API_KEY -and -not $env:Agnes_API_KEY) {
    $problems.Add('backend is missing an Agnes environment secret')
  }
  $hasNvidia = (HasKey $backOut 'Nvidia_API_KEY') -or (HasKey $backOut 'Nvidia_API_base')
  if (-not $hasNvidia) { $problems.Add('backend is missing Nvidia_API_KEY') }

  if ($problems.Count -gt 0) {
    foreach ($problem in $problems) { Say 'check' $problem 'Red' }
    Write-Host ''
    [Environment]::Exit(1)
  }

  Say 'check' 'frontend and backend keys are present' 'Green'
  Write-Host ''
  Write-Host '  Next' -ForegroundColor Cyan
  Write-Host '    cd frontend'
  Write-Host '    npm run dev'
  Write-Host ''
  [Environment]::Exit(0)
} catch {
  Write-Host ''
  Say 'error' $_.Exception.Message 'Red'
  Write-Host ''
  [Environment]::Exit(1)
}
###MYAILAB_PS1###

___FRONT___
VITE_API_URL=
VITE_DEV_API_ORIGIN=https://desktop-d4s3nko.tail7f42f1.ts.net
___FRONT___

___BACK___
PORT=3000
CLIENT_URL=http://localhost:5173

DATABASE_URL=postgresql://neondb_owner:npg_aA6EmrWN5UMO@ep-bold-resonance-b2ulscqx-pooler.c-6.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
DATABASE_URL_UNPOOLED=postgresql://neondb_owner:npg_aA6EmrWN5UMO@ep-bold-resonance-b2ulscqx.c-6.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
NEON_BRANCH=production

CLOUDINARY_CLOUD_NAME=dpjvc7hhu
CLOUDINARY_API_KEY=162526828669255
CLOUDINARY_KEY_NAME=ailab
CLOUDINARY_API_SECRET=KsM8q985vKItNK6yMVNCH167bS8

# NVIDIA NIM — direct key (FLUX, Qwen, OpenAI-style /v1/images/edits tools)
Nvidia_API_KEY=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

# NVIDIA orchestrator — integrate chat (Chat mode, Describe image tool)
Nvidia_API_base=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
# Unused while Nvidia_API_base is set (env.js reads Nvidia_API_base first):
# NVIDIA_ORCHESTRATOR_API_KEY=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

# Qwen Image Edit: NOT on ai.api.nvidia.com — only via a running NIM (GPU ~24GB+; 2GB MX570 cannot run it).
# On a capable machine: docker run … -p 8000:8000 nvcr.io/nim/qwen/qwen-image-edit:latest
# Then uncomment (or point at a remote/tunneled NIM):
# NVIDIA_QWEN_IMAGE_EDIT_INFER_URL=http://localhost:8000/v1/infer

# Tools — uncomment if defaults fail (check build.nvidia.com / your catalog)
# NVIDIA_OPENAI_IMAGE_EDIT_PATH=/v1/images/edits
# NVIDIA_TOOL_VISION_MODEL=meta/llama-3.2-90b-vision-instruct
# NVIDIA_REQUEST_TIMEOUT_MS=180000

# Optional NIM agent role overrides (must exist in GET /v1/models for orchestrator key)
# NVIDIA_AGENT_ROUTER_MODEL=
# NVIDIA_AGENT_CHAT_MODEL=

# BYOK encryption for user API keys in Postgres
# CREDENTIALS_ENCRYPTION_KEY=

___BACK___
