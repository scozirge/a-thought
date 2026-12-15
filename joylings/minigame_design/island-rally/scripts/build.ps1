param([string]$Unity = $env:UNITY_EDITOR, [switch]$Windows)
$ErrorActionPreference = 'Stop'
if (!$Unity) { $Unity = 'E:/Program Files/Unity/Hub/Editor/6000.3.11f1/Editor/Unity.exe' }
if (!(Test-Path -LiteralPath $Unity)) { throw 'Set UNITY_EDITOR to Unity 6000.3.11f1.' }
$root = Split-Path -Parent $PSScriptRoot
& node (Join-Path $PSScriptRoot 'setup.cjs')
if ($LASTEXITCODE) { throw 'Unity setup failed.' }
$target = if ($Windows) { 'Win64' } else { 'WebGL' }
$project = Join-Path $root 'unity-game'
$log = Join-Path $root "artifacts/$target.log"
New-Item -ItemType Directory -Force (Split-Path -Parent $log) | Out-Null
$options = @('-batchmode','-nographics','-quit','-buildTarget',$target,'-projectPath',('"{0}"' -f $project),'-executeMethod','Island.Editor.BuildGame.Build','-logFile',('"{0}"' -f $log))
$started = Get-Date
$job = Start-Process -FilePath $Unity -ArgumentList $options -WindowStyle Hidden -PassThru -Wait
# Some Unity plugins can exit abnormally after the editor reports successful shutdown.
if (!(Test-Path -LiteralPath $log) -or (Get-Item -LiteralPath $log).LastWriteTime -lt $started -or
    !(Select-String -LiteralPath $log -Pattern 'Build Finished, Result: Success\.' -Quiet) -or
    !(Select-String -LiteralPath $log -Pattern 'Application will terminate with return code 0' -Quiet)) {
  throw "Unity build failed ($($job.ExitCode)). See $log"
}
if ($job.ExitCode) { Write-Warning "Unity returned $($job.ExitCode) after reporting a completed build and shutdown. See $log" }
& node (Join-Path $PSScriptRoot 'package.cjs') $target
if ($LASTEXITCODE) { throw 'Packaging failed.' }
$folder = if ($Windows) { 'Windows' } else { 'UnityWeb' }
$files = Get-ChildItem -LiteralPath (Join-Path $root "Builds/$folder") | Where-Object Name -NotMatch 'DoNotShip|BurstDebug'
Compress-Archive -LiteralPath $files.FullName -DestinationPath (Join-Path $root "Builds/IslandRally-$target.zip") -Force
