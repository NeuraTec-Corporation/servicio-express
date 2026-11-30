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
$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$script+'"')
$triggers=@((New-ScheduledTaskTrigger -AtLogOn -User $taskUser),(New-ScheduledTaskTrigger -Daily -At '21:00'))
$principal=New-ScheduledTaskPrincipal -UserId $taskUser -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName 'NeuraTec Servicio Express Backup' -Action $action -Trigger $triggers -Principal $principal -Settings $settings -Description 'Copia cifrada diaria por cliente. Recupera ejecuciones omitidas y reintenta cada minuto al volver Windows, red o Drive. Sin borrar copias.' -Force|Out-Null
Start-ScheduledTask -TaskName 'NeuraTec Servicio Express Backup'
@{installed=$true;task='NeuraTec Servicio Express Backup';daily='21:00 hora Windows';at_logon=$true;start_when_available=$true;retry_seconds=60;installed_at=[DateTime]::UtcNow.ToString('o')}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $private 'backup-installation.json') -Encoding UTF8
Write-Host 'Respaldo diario ACTIVADO. Inicio al entrar en Windows y a las 21:00; reintento cada minuto. No hace falta abrir Codex. No se cambian permisos ni politicas de Windows.'
Write-Host 'Drive corporativo debe estar conectado en esta sesion. Custodia RECOVERY-KEY.txt fuera de esta computadora y fuera de la carpeta de respaldos.'
