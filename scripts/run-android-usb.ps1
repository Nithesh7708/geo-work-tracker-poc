$ErrorActionPreference = 'Stop'

Push-Location (Split-Path $PSScriptRoot -Parent)

$env:JAVA_HOME = "C:\\Program Files\\Eclipse Adoptium\\jdk-17.0.12"
$env:Path = "$env:JAVA_HOME\\bin;" + $env:Path
$env:GRADLE_USER_HOME = "D:\\timer_app\\.gradle-home"
$env:TEMP = "D:\\timer_app\\.tmp"
$env:TMP = $env:TEMP

New-Item -ItemType Directory -Force -Path $env:GRADLE_USER_HOME, $env:TEMP | Out-Null

& "$PSScriptRoot\\clean-android.ps1"

$devices = (adb devices) -join "`n"
if ($devices -notmatch "\tdevice") {
  throw "No Android device detected via ADB. Check USB cable, enable USB debugging, and accept the authorization prompt on the phone."
}

# Ensure the physical device can reach Metro.
adb reverse tcp:8081 tcp:8081 | Out-Null

# Start Metro if it's not already listening.
$metroListening = Get-NetTCPConnection -LocalPort 8081 -State Listen -ErrorAction SilentlyContinue
if (-not $metroListening) {
  Start-Process -WindowStyle Minimized powershell -ArgumentList @(
    '-NoProfile','-ExecutionPolicy','Bypass','-Command',
    'cd D:\\timer_app; npx react-native start --port 8081'
  ) | Out-Null
  Start-Sleep -Seconds 2
}

npx react-native run-android --no-packager

Pop-Location
