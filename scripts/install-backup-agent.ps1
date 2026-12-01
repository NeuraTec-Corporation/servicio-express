param([switch]$Prepared)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$private=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\private'))
[IO.Directory]::CreateDirectory($private)|Out-Null
$configFile=Join-Path $private 'backup-agent.dpapi'
if($Prepared -and !(Test-Path -LiteralPath $configFile)){throw 'Falta la configuracion privada preparada por IT.'}
if(!(Test-Path -LiteralPath $configFile)){
 $tokenSecure=Read-Host 'Token limitado emitido por IT > Copia externa' -AsSecureString
 $token=[Net.NetworkCredential]::new('', $tokenSecure).Password
 if($token -notmatch '^[A-Za-z0-9_-]{43}$'){throw 'Token no valido'}
 $random=New-Object byte[] 32;$generator=[Security.Cryptography.RandomNumberGenerator]::Create();try{$generator.GetBytes($random)}finally{$generator.Dispose()}
 $passphrase=[Convert]::ToBase64String($random)
 $config=@{baseUrl='https://servicio-express-eta.vercel.app';token=$token;passphrase=$passphrase}|ConvertTo-Json
 $clear=[Text.Encoding]::UTF8.GetBytes($config)
 try{$encrypted=[Security.Cryptography.ProtectedData]::Protect($clear,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);[IO.File]::WriteAllBytes($configFile,$encrypted)}finally{[Array]::Clear($clear,0,$clear.Length)}
 [IO.File]::WriteAllText((Join-Path $private 'RECOVERY-KEY.txt'),$passphrase)
}
$clear=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($configFile),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
try{$config=[Text.Encoding]::UTF8.GetString($clear)|ConvertFrom-Json;if($config.baseUrl -ne 'https://servicio-express-eta.vercel.app' -or $config.token -notmatch '^[A-Za-z0-9_-]{43}$'){throw 'Configuracion no valida'}}finally{[Array]::Clear($clear,0,$clear.Length)}
$script=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'backup-agent.ps1'))
$taskUser=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$script+'" -Once')
$triggers=@((New-ScheduledTaskTrigger -AtLogOn -User $taskUser),(New-ScheduledTaskTrigger -Daily -At '21:00'),(New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)))
$principal=New-ScheduledTaskPrincipal -UserId $taskUser -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 4) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName 'NeuraTec Servicio Express Backup' -Action $action -Trigger $triggers -Principal $principal -Settings $settings -Description 'Captura cifrada diaria por cliente y solicitudes manuales. Comprobacion cada cinco minutos, al iniciar sesion y a las 21:00; ejecuciones acotadas. Sin borrar copias.' -Force|Out-Null
$installedTask=Get-ScheduledTask -TaskName 'NeuraTec Servicio Express Backup' -ErrorAction Stop
if(!$installedTask.Settings.StartWhenAvailable -or !($installedTask.Actions.Arguments -like ('*'+$script+'*'))){throw 'La tarea registrada no coincide con la configuracion esperada.'}
$startedAt=[DateTime]::UtcNow
Start-ScheduledTask -TaskName 'NeuraTec Servicio Express Backup' -ErrorAction Stop
$agentConfirmed=$false
$agentState='sin_confirmar'
for($attempt=0;$attempt -lt 15;$attempt++){
 Start-Sleep -Seconds 1
 $installedTask=Get-ScheduledTask -TaskName 'NeuraTec Servicio Express Backup' -ErrorAction Stop
 $statusPath=Join-Path $private 'backup-agent-status.json'
 if(Test-Path -LiteralPath $statusPath){
  try {
   $agentStatus=[IO.File]::ReadAllText($statusPath)|ConvertFrom-Json
   if([DateTime]::Parse($agentStatus.checked_at).ToUniversalTime() -ge $startedAt.AddSeconds(-2)){
    $agentState=[string]$agentStatus.state
    if($agentState -in @('up_to_date','copied_waiting_drive')){$agentConfirmed=$true;break}
   }
  } catch {}
 }
}
if($installedTask.State -ne 'Running' -and !$agentConfirmed){throw 'La tarea existe, pero no se confirmo un agente en ejecucion. No se considera activada.'}
@{installed=$true;agent_confirmed=$agentConfirmed;agent_state=$agentState;task='NeuraTec Servicio Express Backup';daily='21:00 hora Windows';at_logon=$true;start_when_available=$true;retry_seconds=300;bounded_run=$true;installed_at=[DateTime]::UtcNow.ToString('o')}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $private 'backup-installation.json') -Encoding UTF8
if($agentConfirmed){Write-Host 'Respaldo diario ACTIVADO y agente comunicado correctamente.'}else{Write-Host 'Tarea registrada y en ejecucion. Falta confirmar disponibilidad de Drive o del servicio; el agente reintentara automaticamente.'}
Write-Host 'Comprobacion cada cinco minutos, al entrar en Windows y a las 21:00. No hace falta abrir Codex.'
Write-Host 'Custodia RECOVERY-KEY.txt fuera de esta computadora y fuera de la carpeta de respaldos.'
