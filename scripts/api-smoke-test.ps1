# Vigilant AI - API smoke test (PowerShell 5.1 and 7)
param(
    [string]$BaseUrl = 'http://localhost:3000/api/v1',
    [string]$AdminEmail = 'admin@gmail.com',
    [string]$CsvPath = '',
    [string]$IncidentStatus = 'Investigating'
)

$ErrorActionPreference = 'Continue'
$script:pass = 0
$script:fail = 0
$script:failed = @()

if (-not $CsvPath) {
    $root = Split-Path -Parent $PSScriptRoot
    $CsvPath = Join-Path $root 'sample-data\sample-network-events.csv'
}

function Check {
    param([string]$Name, [bool]$Ok, [string]$Detail = '')
    if ($Ok) {
        $script:pass++
        Write-Host ("[PASS] " + $Name) -ForegroundColor Green
    } else {
        $script:fail++
        $script:failed += $Name
        Write-Host ("[FAIL] " + $Name) -ForegroundColor Red
        if ($Detail) {
            $d = $Detail
            if ($d.Length -gt 400) { $d = $d.Substring(0, 400) + '...' }
            Write-Host ("       " + $d) -ForegroundColor Yellow
        }
    }
}

function Invoke-Api {
    param([string]$Method, [string]$Path, [string]$Token = '', $Body = $null)
    $headers = @{}
    if ($Token) { $headers['Authorization'] = "Bearer $Token" }
    $p = @{
        Uri             = "$BaseUrl$Path"
        Method          = $Method
        Headers         = $headers
        UseBasicParsing = $true
        ErrorAction     = 'Stop'
    }
    if ($null -ne $Body) {
        $p['Body'] = ($Body | ConvertTo-Json -Depth 5 -Compress)
        $p['ContentType'] = 'application/json'
    }
    $status = 0
    $content = ''
    try {
        $r = Invoke-WebRequest @p
        $status = [int]$r.StatusCode
        $content = [string]$r.Content
    } catch {
        $err = $_
        if ($err.Exception.Response) {
            $status = [int]$err.Exception.Response.StatusCode
            if ($err.ErrorDetails -and $err.ErrorDetails.Message) {
                $content = $err.ErrorDetails.Message
            } else {
                try {
                    $sr = New-Object System.IO.StreamReader($err.Exception.Response.GetResponseStream())
                    $content = $sr.ReadToEnd()
                } catch { }
            }
        } else {
            $content = $err.Exception.Message
        }
    }
    $json = $null
    if ($content) { try { $json = $content | ConvertFrom-Json } catch { } }
    [pscustomobject]@{ Status = $status; Content = $content; Json = $json }
}

function Invoke-Upload {
    param([string]$Path, [string]$Token, [string]$FilePath, [string]$MimeType = 'text/csv')
    $out = & curl.exe -s -w '\n%{http_code}' -H "Authorization: Bearer $Token" -F "file=@$FilePath;type=$MimeType" "$BaseUrl$Path" 2>&1
    $text = ($out | Out-String).TrimEnd()
    $idx = $text.LastIndexOf("`n")
    $status = 0
    $content = $text
    if ($idx -ge 0) {
        $content = $text.Substring(0, $idx)
        [int]::TryParse($text.Substring($idx + 1).Trim(), [ref]$status) | Out-Null
    }
    $json = $null
    if ($content) { try { $json = $content | ConvertFrom-Json } catch { } }
    [pscustomobject]@{ Status = $status; Content = $content; Json = $json }
}

function Get-Id {
    param($Obj)
    if ($null -eq $Obj) { return $null }
    foreach ($c in @($Obj.id, $Obj.batchId, $Obj.data.id, $Obj.batch.id, $Obj.incident.id)) {
        if ($c) { return $c }
    }
    return $null
}

Write-Host ''
Write-Host '=== Vigilant AI API smoke test ===' -ForegroundColor Cyan
$secure = Read-Host "Admin password for $AdminEmail" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$AdminPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

$sfx = Get-Date -Format 'yyyyMMddHHmmss'
$TestPass = 'TestPass123'
$viewerEmail = "smoke.viewer.$sfx@example.com"
$analystEmail = "smoke.analyst.$sfx@example.com"

Write-Host ''
Write-Host '--- 1. Health ---' -ForegroundColor Cyan
$r = Invoke-Api GET '/health'
Check 'GET /health returns 200' ($r.Status -eq 200) "status=$($r.Status) $($r.Content)"

Write-Host ''
Write-Host '--- 2. Auth ---' -ForegroundColor Cyan
$r = Invoke-Api POST '/auth/login' '' @{ email = $AdminEmail; password = $AdminPassword }
$adminToken = $r.Json.accessToken
Check 'Admin login returns accessToken' ([bool]$adminToken) "status=$($r.Status) $($r.Content)"
if (-not $adminToken) {
    Write-Host 'Cannot continue without admin token. Check email/password and that the backend is running.' -ForegroundColor Red
    exit 1
}

$r = Invoke-Api POST '/auth/login' '' @{ email = $AdminEmail; password = 'definitely-wrong-password' }
Check 'Wrong password -> 401' ($r.Status -eq 401) "status=$($r.Status)"

$r = Invoke-Api GET '/users/me'
Check 'No token -> 401 on /users/me' ($r.Status -eq 401) "status=$($r.Status)"

$r = Invoke-Api GET '/users/me' $adminToken
$adminId = Get-Id $r.Json
Check 'GET /users/me with token -> 200' ($r.Status -eq 200) "status=$($r.Status) $($r.Content)"

$r = Invoke-Api POST '/auth/register' '' @{ email = "smoke.evil.$sfx@example.com"; fullName = 'Evil Admin'; password = $TestPass; roleId = 1 }
Check 'Register with extra roleId field -> 400' ($r.Status -eq 400) "status=$($r.Status) $($r.Content)"

$r = Invoke-Api POST '/auth/register' '' @{ email = $viewerEmail; fullName = 'Smoke Viewer'; password = $TestPass }
Check 'Register viewer -> 201' ($r.Status -eq 201 -or $r.Status -eq 200) "status=$($r.Status) $($r.Content)"

$r = Invoke-Api POST '/auth/register' '' @{ email = $analystEmail; fullName = 'Smoke Analyst'; password = $TestPass }
Check 'Register analyst candidate -> 201' ($r.Status -eq 201 -or $r.Status -eq 200) "status=$($r.Status) $($r.Content)"
$analystId = Get-Id $r.Json
if (-not $analystId) { $analystId = Get-Id $r.Json.user }

$r = Invoke-Api POST '/auth/register' '' @{ email = $viewerEmail; fullName = 'Dup'; password = $TestPass }
Check 'Duplicate email register -> 409/400' ($r.Status -eq 409 -or $r.Status -eq 400) "status=$($r.Status)"

Start-Sleep -Seconds 1
$r = Invoke-Api POST '/auth/login' '' @{ email = $viewerEmail; password = $TestPass }
$viewerToken = $r.Json.accessToken
Check 'Viewer login' ([bool]$viewerToken) "status=$($r.Status) $($r.Content)"

Write-Host ''
Write-Host '--- 3. Role change ---' -ForegroundColor Cyan
if (-not $analystId) {
    $r = Invoke-Api GET '/users?limit=100' $adminToken
    foreach ($u in @($r.Json.data)) { if ($u.email -eq $analystEmail) { $analystId = $u.id } }
}
Check 'Found analyst candidate user id' ([bool]$analystId) 'could not read user id'
$analystToken = $null
if ($analystId) {
    $r = Invoke-Api PATCH "/users/$analystId/role" $adminToken @{ roleName = 'Security Analyst' }
    Check 'PATCH role -> Security Analyst returns 200' ($r.Status -eq 200) "status=$($r.Status) $($r.Content)"

    Start-Sleep -Seconds 1
    $r = Invoke-Api POST '/auth/login' '' @{ email = $analystEmail; password = $TestPass }
    $analystToken = $r.Json.accessToken
    Check 'Analyst login' ([bool]$analystToken) "status=$($r.Status) $($r.Content)"

    if ($analystToken) {
        $r = Invoke-Api GET '/users/me' $analystToken
        Check 'Role change PERSISTED (me shows Security Analyst)' ($r.Content -match 'Security Analyst') $r.Content
    }
}

Write-Host ''
Write-Host '--- 4. Viewer restrictions ---' -ForegroundColor Cyan
if ($viewerToken) {
    $r = Invoke-Api GET '/audit-logs' $viewerToken
    Check 'Viewer GET /audit-logs -> 403' ($r.Status -eq 403) "status=$($r.Status)"
    $r = Invoke-Api GET '/users' $viewerToken
    Check 'Viewer GET /users -> 403' ($r.Status -eq 403) "status=$($r.Status)"
    $r = Invoke-Api POST '/incidents' $viewerToken @{ title = 'viewer should not'; description = 'x'; severity = 'high' }
    Check 'Viewer POST /incidents -> 403' ($r.Status -eq 403) "status=$($r.Status)"
    $r = Invoke-Api POST '/analysis/00000000-0000-0000-0000-000000000000' $viewerToken @{}
    Check 'Viewer POST /analysis/:id -> 403' ($r.Status -eq 403) "status=$($r.Status)"
}

Write-Host ''
Write-Host '--- 5. CSV upload and AI analysis ---' -ForegroundColor Cyan
$batchId = $null
if (-not (Test-Path $CsvPath)) {
    Write-Host "[SKIP] CSV not found at $CsvPath (use -CsvPath to point to a sample CSV)" -ForegroundColor Yellow
} else {
    if ($viewerToken) {
        $r = Invoke-Upload '/network-events/upload' $viewerToken $CsvPath
        Check 'Viewer upload -> 403' ($r.Status -eq 403) "status=$($r.Status) $($r.Content)"
    }

    $txt = Join-Path $env:TEMP "smoke-not-a-csv-$sfx.txt"
    Set-Content -Path $txt -Value 'this is not a csv' -Encoding ASCII
    $r = Invoke-Upload '/network-events/upload' $adminToken $txt 'text/plain'
    Check 'Non-CSV upload rejected (4xx)' ($r.Status -ge 400 -and $r.Status -lt 500) "status=$($r.Status) $($r.Content)"
    Remove-Item $txt -ErrorAction SilentlyContinue

    $r = Invoke-Upload '/network-events/upload' $adminToken $CsvPath
    Check 'Admin CSV upload -> 2xx' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status) $($r.Content)"
    $batchId = Get-Id $r.Json
    Check 'Upload response contains batch id' ([bool]$batchId) $r.Content

    if ($batchId) {
        $r = Invoke-Api POST "/analysis/$batchId" $adminToken @{}
        Check 'POST /analysis/:batchId -> 2xx' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status) $($r.Content)"

        $done = $false
        $last = ''
        for ($i = 0; $i -lt 30; $i++) {
            $r = Invoke-Api GET "/network-events/batches/$batchId" $adminToken
            $last = $r.Content
            if ($r.Content -match 'Completed') { $done = $true; break }
            if ($r.Content -match 'Failed') { break }
            Start-Sleep -Seconds 2
        }
        Check 'Batch reaches Completed' $done $last

        $r = Invoke-Api GET '/predictions?limit=5' $adminToken
        $n = @($r.Json.data).Count
        Check 'GET /predictions returns rows' ($r.Status -eq 200 -and $n -gt 0) "status=$($r.Status) rows=$n"

        $r = Invoke-Api GET '/network-events?limit=5' $adminToken
        Check 'GET /network-events returns rows' ($r.Status -eq 200 -and @($r.Json.data).Count -gt 0) "status=$($r.Status)"
    }
}

Write-Host ''
Write-Host '--- 6. Incidents ---' -ForegroundColor Cyan
$r = Invoke-Api POST '/incidents' $adminToken @{ title = "Smoke test incident $sfx"; description = 'Created by api-smoke-test.ps1'; severity = 'high' }
Check 'Create incident -> 2xx' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status) $($r.Content)"
$incId = Get-Id $r.Json
Check 'Incident id returned' ([bool]$incId) $r.Content

if ($incId) {
    $r = Invoke-Api GET "/incidents/$incId" $adminToken
    Check 'GET incident by id -> 200' ($r.Status -eq 200) "status=$($r.Status)"

    $target = $adminId
    if ($analystId) { $target = $analystId }
    if ($target) {
        $r = Invoke-Api POST "/incidents/$incId/assignments" $adminToken @{ assigneeId = $target; note = 'smoke test assignment' }
        Check 'Assign incident -> 2xx' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status) $($r.Content)"
    }

    $r = Invoke-Api POST "/incidents/$incId/comments" $adminToken @{ body = 'smoke test comment' }
    Check 'Add comment -> 2xx' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status) $($r.Content)"

    $r = Invoke-Api PATCH "/incidents/$incId" $adminToken @{ status = $IncidentStatus; severity = 'critical' }
    Check "Update incident status to '$IncidentStatus' -> 200" ($r.Status -eq 200) "status=$($r.Status) $($r.Content)"

    $r = Invoke-Api GET "/incidents/$incId" $adminToken
    Check 'Incident detail shows the comment' ($r.Content -match 'smoke test comment') $r.Content
    Check 'Incident detail shows the new status' ($r.Content -match $IncidentStatus) $r.Content

    if ($analystToken) {
        $r = Invoke-Api POST '/incidents' $analystToken @{ title = "Analyst incident $sfx"; description = 'by analyst'; severity = 'medium' }
        Check 'Analyst can create incident' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status) $($r.Content)"
        $r = Invoke-Api GET '/audit-logs' $analystToken
        Check 'Analyst GET /audit-logs -> 403' ($r.Status -eq 403) "status=$($r.Status)"
    }
}

Write-Host ''
Write-Host '--- 7. Notifications, reports, audit logs ---' -ForegroundColor Cyan
$r = Invoke-Api GET '/notifications' $adminToken
Check 'GET /notifications -> 200' ($r.Status -eq 200) "status=$($r.Status)"
$r = Invoke-Api PATCH '/notifications/read-all' $adminToken
Check 'PATCH /notifications/read-all -> 2xx' ($r.Status -ge 200 -and $r.Status -lt 300) "status=$($r.Status)"

$r = Invoke-Api GET '/reports/summary' $adminToken
Check 'GET /reports/summary -> 200' ($r.Status -eq 200) "status=$($r.Status) $($r.Content)"

$r = Invoke-Api GET '/audit-logs?limit=50' $adminToken
Check 'Admin GET /audit-logs -> 200' ($r.Status -eq 200) "status=$($r.Status)"
Check 'Audit logs have entries' (@($r.Json.data).Count -gt 0) $r.Content
Check 'Audit logs do not contain the admin password' (-not $r.Content.Contains($AdminPassword)) 'password found in audit log output'
Check 'Audit logs do not contain a JWT' (-not ($r.Content -match 'eyJ[A-Za-z0-9_-]{10,}\.')) 'JWT-like string found in audit log output'
Check 'Audit logs do not contain test password' (-not $r.Content.Contains($TestPass)) 'test password found in audit log output'

Write-Host ''
Write-Host '=== SUMMARY ===' -ForegroundColor Cyan
Write-Host ("PASS: " + $script:pass) -ForegroundColor Green
if ($script:fail -gt 0) {
    Write-Host ("FAIL: " + $script:fail) -ForegroundColor Red
    foreach ($f in $script:failed) { Write-Host ("  - " + $f) -ForegroundColor Red }
} else {
    Write-Host 'FAIL: 0' -ForegroundColor Green
}
Write-Host ''
Write-Host 'Test users created (deactivate from User Management if you like):'
Write-Host "  $viewerEmail"
Write-Host "  $analystEmail"