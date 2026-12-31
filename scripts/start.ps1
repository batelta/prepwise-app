# Starts the local PrepWise server and opens the app in the "PrepWise" virtual phone.
$root = Split-Path $PSScriptRoot -Parent
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$adb = "$sdk\platform-tools\adb.exe"
$expoGo = "$env:USERPROFILE\.expo\android-apk-cache\Exponent-2.32.19.apk"

function Test-Url($url) { try { (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 } catch { $false } }
function Test-Server { Test-Url "http://127.0.0.1:5062/api/Mentors/companies" }
function Test-App { Test-Url "http://127.0.0.1:8081/status" }
function Test-Phone { "$(& $adb -s emulator-5554 shell getprop sys.boot_completed 2>$null)".Trim() -eq "1" }
function Wait-Until($seconds, $check) {
    $end = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $end) { if (& $check) { return $true }; Start-Sleep 2 }
    return $false
}

if (-not (Test-Path "$root\app-bundle\app.bundle")) {
    Write-Host "Packing the app code (first time only)..."
    node "$root\scripts\build-app.js"
    if ($LASTEXITCODE -ne 0) { exit 1 }
}
if (-not (Test-Server)) {
    Write-Host "Starting the server..."
    $env:ASPNETCORE_ENVIRONMENT = "Development"
    $env:ASPNETCORE_URLS = "http://0.0.0.0:5062"
    Start-Process dotnet -ArgumentList "run", "--no-launch-profile" -WorkingDirectory "$root\prepWiseServer" -WindowStyle Minimized
    if (-not (Wait-Until 120 { Test-Server })) {
        Write-Host "The server did not start. Check that the SQL Server (MSSQLSERVER) service is running."
        exit 1
    }
}
if (-not (Test-App)) {
    Start-Process node -ArgumentList "scripts/serve-app.js" -WorkingDirectory $root -WindowStyle Minimized
    if (-not (Wait-Until 20 { Test-App })) { Write-Host "Port 8081 is not available."; exit 1 }
}
if (-not (Test-Phone)) {
    Write-Host "Starting the virtual phone (1-3 minutes)..."
    Start-Process "$sdk\emulator\emulator.exe" -ArgumentList "-avd", "PrepWise", "-no-boot-anim", "-timezone", "Asia/Jerusalem" -WindowStyle Hidden
    if (-not (Wait-Until 300 { Test-Phone })) { Write-Host "The virtual phone did not start."; exit 1 }
}
if (-not (& $adb -s emulator-5554 shell pm path host.exp.exponent)) {
    Write-Host "Installing Expo Go (first time only)..."
    & $adb -s emulator-5554 install -r $expoGo
    if ($LASTEXITCODE -ne 0) { exit 1 }
}
# right after the phone wakes up Expo Go sometimes stays closed, so check that the app is in front and try again
function Test-Opened { "$(& $adb -s emulator-5554 shell dumpsys window)" -match "mCurrentFocus=\S+ \S+ host\.exp\.exponent/\S*ExperienceActivity" }
$opened = $false
for ($i = 1; $i -le 4 -and -not $opened; $i++) {
    & $adb -s emulator-5554 shell am force-stop host.exp.exponent
    & $adb -s emulator-5554 shell am start -a android.intent.action.VIEW -d exp://10.0.2.2:8081 host.exp.exponent | Out-Null
    Start-Sleep 4
    $opened = Wait-Until 25 { Test-Opened }
}
if (-not $opened) { Write-Host "The app did not open. Run this file again."; exit 1 }
Write-Host "PrepWise is open in the virtual phone."
$ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1).IPv4Address.IPAddress
if ($ip -and (Test-Path "$root\web-app\index.html")) { Write-Host "On an iPhone in the same Wi-Fi, open in Safari: http://${ip}:5062"; Start-Sleep 20 }
