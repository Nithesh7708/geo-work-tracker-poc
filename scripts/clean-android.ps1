$ErrorActionPreference = 'SilentlyContinue'

# Kill Gradle daemons + ninja/clang that commonly lock generated .d files on Windows.
Get-CimInstance Win32_Process -Filter "Name='java.exe'" |
  Where-Object { $_.CommandLine -like '*GradleDaemon*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

Get-Process ninja, clang, clang++, java -ErrorAction SilentlyContinue | Stop-Process -Force

Push-Location (Split-Path $PSScriptRoot -Parent)

function Remove-DirForce($path) {
  if (-not (Test-Path $path)) { return }
  # Clear read-only attributes (some AV/indexers can leave files read-only)
  cmd /c "attrib -R /S /D `"$path\\*`"" | Out-Null
  try {
    Remove-Item -LiteralPath $path -Recurse -Force -ErrorAction Stop
  } catch {
    # Retry with rmdir as a fallback
    cmd /c "rmdir /s /q `"$path`"" | Out-Null
  }
}

Remove-DirForce "android\\.gradle"
Remove-DirForce "android\\app\\.cxx"
Remove-DirForce "node_modules\\react-native-reanimated\\android\\.cxx"
Remove-DirForce "node_modules\\react-native-screens\\android\\.cxx"

Pop-Location

Write-Host "Android native caches cleaned."
