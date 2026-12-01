param([switch]$Once)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$private=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\private'))
$destination='G:\My Drive\Servicio Express — Respaldos cifrados'
$baseUrl='https://servicio-express-eta.vercel.app'
$statusFile=Join-Path $private 'backup-agent-status.json'
function Write-AgentStatus([string]$State,[string]$Code='',[string]$Job='') {
 $temp=$statusFile+'.'+$PID+'.tmp'
 [IO.File]::WriteAllText($temp,(@{state=$State;code=$Code;job=$Job;checked_at=[DateTime]::UtcNow.ToString('o')}|ConvertTo-Json))
 Move-Item -LiteralPath $temp -Destination $statusFile -Force
}
try {$lock=[IO.File]::Open((Join-Path $private 'backup-agent.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)} catch {exit 0}
try {
 $clear=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes((Join-Path $private 'backup-agent.dpapi')),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
 try {$config=[Text.Encoding]::UTF8.GetString($clear)|ConvertFrom-Json} finally {[Array]::Clear($clear,0,$clear.Length)}
 if($config.baseUrl -ne $baseUrl -or $config.token -notmatch '^[A-Za-z0-9_-]{43}$' -or $config.passphrase.Length -lt 24){throw 'Configuracion de respaldo no reconocida.'}
 $headers=@{Authorization=('Bearer '+$config.token)}
 $nextServerCheck=[DateTime]::MinValue
 $lastScheduledDay=''
 do {
  $clock=Get-Date
  if($clock.Hour -eq 21 -and $lastScheduledDay -ne $clock.ToString('yyyy-MM-dd')){$nextServerCheck=[DateTime]::MinValue;$lastScheduledDay=$clock.ToString('yyyy-MM-dd')}
  if(!$Once -and $clock -lt $nextServerCheck){Start-Sleep -Seconds 60;continue}
  $requestFailed=$false
  try {
   if(!(Test-Path -LiteralPath $destination -PathType Container)){throw 'DESTINATION_UNAVAILABLE'}
   # Lost acknowledgments are retried before requesting another capture.
   foreach($pending in Get-ChildItem -LiteralPath $private -Filter 'backup-receipt-*.json' -File){
    $receipt=[IO.File]::ReadAllText($pending.FullName)|ConvertFrom-Json
    if($receipt.id -notmatch '^[a-f0-9-]{36}$' -or $receipt.sha256 -notmatch '^[a-f0-9]{64}$'){throw 'INVALID_RECEIPT'}
    $file=Join-Path $destination ('servicio-express-'+$receipt.id+'.sebackup')
    if(!(Test-Path -LiteralPath $file) -or (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() -ne $receipt.sha256){throw 'RECEIPT_FILE_MISMATCH'}
    $result=Invoke-RestMethod -Uri ($baseUrl+'/api/backups/agent') -Method Post -Headers $headers -ContentType 'application/json' -Body (@{action='copied';id=$receipt.id;sha256=$receipt.sha256}|ConvertTo-Json) -TimeoutSec 30 -MaximumRedirection 0
    if(!$result.ok){throw 'RECEIPT_NOT_ACCEPTED'}
    Remove-Item -LiteralPath $pending.FullName
   }
   $verification=Invoke-RestMethod -Uri ($baseUrl+'/api/backups/agent') -Method Post -Headers $headers -ContentType 'application/json' -Body (@{action='verify'}|ConvertTo-Json) -TimeoutSec 60 -MaximumRedirection 0
   $response=Invoke-WebRequest -Uri ($baseUrl+'/api/backups/agent') -Method Post -Headers $headers -ContentType 'application/json' -Body (@{action='capture';passphrase=$config.passphrase}|ConvertTo-Json) -UseBasicParsing -TimeoutSec 180 -MaximumRedirection 0
   if($response.StatusCode -eq 200){
    $job=[string]$response.Headers['X-Backup-Id'];$digest=[string]$response.Headers['X-Backup-Sha256']
    if($job -notmatch '^[a-f0-9-]{36}$' -or $digest -notmatch '^[a-f0-9]{64}$'){throw 'INVALID_CAPTURE'}
    $filename='servicio-express-'+$job+'.sebackup';$temp=Join-Path $destination ($filename+'.partial');$final=Join-Path $destination $filename
    $stream=$response.RawContentStream;$stream.Position=0;$bytes=$stream.ToArray()
    [IO.File]::WriteAllBytes($temp,$bytes)
    $actual=(Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash.ToLowerInvariant()
    if($actual -ne $digest){throw 'CHECKSUM_MISMATCH'}
    if(Test-Path -LiteralPath $final){if((Get-FileHash -LiteralPath $final -Algorithm SHA256).Hash.ToLowerInvariant() -ne $digest){throw 'EXISTING_FILE_MISMATCH'};Remove-Item -LiteralPath $temp}else{Move-Item -LiteralPath $temp -Destination $final}
    [IO.File]::WriteAllText((Join-Path $private ('backup-receipt-'+$job+'.json')),(@{id=$job;sha256=$actual}|ConvertTo-Json))
    $ack=Invoke-RestMethod -Uri ($baseUrl+'/api/backups/agent') -Method Post -Headers $headers -ContentType 'application/json' -Body (@{action='copied';id=$job;sha256=$actual}|ConvertTo-Json) -TimeoutSec 30 -MaximumRedirection 0
    if(!$ack.ok){throw 'RECEIPT_NOT_ACCEPTED'}
    Remove-Item -LiteralPath (Join-Path $private ('backup-receipt-'+$job+'.json'))
    # The service verifies authenticated Google Drive bytes independently of the local copy.
    $verification=Invoke-RestMethod -Uri ($baseUrl+'/api/backups/agent') -Method Post -Headers $headers -ContentType 'application/json' -Body (@{action='verify'}|ConvertTo-Json) -TimeoutSec 60 -MaximumRedirection 0
    Write-AgentStatus 'copied_waiting_drive' '' $job
    # A local checksum never proves remote Google Drive upload.
   }elseif($response.StatusCode -eq 204){Write-AgentStatus 'up_to_date';$nextServerCheck=(Get-Date).AddHours(1)}else{throw 'CAPTURE_NOT_COMPLETED'}
  } catch {$requestFailed=$true;$failureCode=if($_.Exception.Message -in @('DESTINATION_UNAVAILABLE','INVALID_RECEIPT','RECEIPT_FILE_MISMATCH','CHECKSUM_MISMATCH','EXISTING_FILE_MISMATCH','RECEIPT_NOT_ACCEPTED','INVALID_CAPTURE','CAPTURE_NOT_COMPLETED')){$_.Exception.Message}else{'NETWORK_DRIVE_OR_SERVICE_UNAVAILABLE'};Write-AgentStatus 'retrying' $failureCode;$nextServerCheck=[DateTime]::MinValue}
  if($Once -and $requestFailed){exit 1}
  if(!$Once){Start-Sleep -Seconds 60}
 } while(!$Once)
} finally {if($lock){$lock.Dispose()}}
