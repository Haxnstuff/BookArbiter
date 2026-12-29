param([switch]$Offline)
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    if (!$env:ANDROID_HOME) { $env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk" }
    if (!$env:JAVA_HOME -and (Test-Path 'C:\Program Files\Android\Android Studio\jbr')) {
        $env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
    }
    if (!(Test-Path 'node_modules\pdfjs-dist')) {
        & npm.cmd ci --ignore-scripts --no-fund --no-audit
        if ($LASTEXITCODE) { throw 'Could not install the reader libraries.' }
    }
    node tools/vendor.cjs
    if ($LASTEXITCODE) { throw 'Could not prepare assets.' }
    $homeDir=Join-Path $env:USERPROFILE '.android\BookArbiter'
    $legacy=Join-Path $env:USERPROFILE '.android\Folio'
    if (!(Test-Path $homeDir) -and (Test-Path (Join-Path $legacy 'release.p12'))) {
        $homeDir=$legacy
    }
    New-Item -ItemType Directory -Force -Path $homeDir | Out-Null
    $env:FOLIO_STORE=Join-Path $homeDir 'release.p12'
    $secret=Join-Path $homeDir 'signing.xml'
    if (!(Test-Path $env:FOLIO_STORE) -and !(Test-Path $secret)) {
        $raw=New-Object byte[] 32
        $random=[System.Security.Cryptography.RandomNumberGenerator]::Create()
        $random.GetBytes($raw)
        $random.Dispose()
        ConvertTo-SecureString ([Convert]::ToBase64String($raw)) -AsPlainText -Force | Export-Clixml -LiteralPath $secret
    }
    $key=Import-Clixml -LiteralPath $secret
    $env:FOLIO_KEY=[Net.NetworkCredential]::new('',$key).Password
    if (!(Test-Path $env:FOLIO_STORE)) {
        & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $env:FOLIO_STORE -alias folio -storetype PKCS12 -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=BookArbiter Android' -storepass:env FOLIO_KEY -keypass:env FOLIO_KEY
        if ($LASTEXITCODE) { throw 'Could not create the release key.' }
    }
    $flags=@(':app:assembleRelease','--console=plain')
    if ($Offline) { $flags+='--offline' }
    & .\gradlew.bat @flags
    if ($LASTEXITCODE) { throw 'Release build failed.' }
    $signer=Get-ChildItem -Path "$env:ANDROID_HOME\build-tools\*\apksigner.bat" | Sort-Object FullName -Descending | Select-Object -First 1
    $apk='app\build\outputs\apk\release\app-release.apk'
    & $signer.FullName verify --verbose $apk
    if ($LASTEXITCODE) { throw 'APK signature verification failed.' }
    Copy-Item -LiteralPath $apk -Destination '.\BookArbiter.apk' -Force
} finally {
    Remove-Item Env:FOLIO_KEY -ErrorAction SilentlyContinue
    Remove-Item Env:FOLIO_STORE -ErrorAction SilentlyContinue
    Pop-Location
}
