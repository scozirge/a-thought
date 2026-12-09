param([string]$Unity = $env:UNITY_EDITOR)
$ErrorActionPreference = 'Stop'
if (!$Unity) { $Unity = 'E:/Program Files/Unity/Hub/Editor/6000.3.11f1/Editor/Unity.exe' }
if (!(Test-Path -LiteralPath $Unity)) { throw "Set UNITY_EDITOR to the Unity 6000.3.11f1 Editor executable." }
$root = Split-Path -Parent $PSScriptRoot
& node (Join-Path $PSScriptRoot 'setup.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Unity setup failed.' }
$project = Join-Path $root 'unity-game'
$log = Join-Path $root 'artifacts/build.log'
New-Item -ItemType Directory -Force (Split-Path -Parent $log) | Out-Null
$argsForEditor = @('-batchmode','-nographics','-quit','-buildTarget','WebGL','-projectPath',('"' + $project + '"'),'-executeMethod','FriendLens.Editor.WebBuild.Build','-logFile',('"' + $log + '"'))
$editor = Start-Process -FilePath $Unity -ArgumentList $argsForEditor -PassThru -WindowStyle Hidden
$editor.WaitForExit()
if ($editor.ExitCode -ne 0) { throw "Unity build failed. See $log" }
& node (Join-Path $PSScriptRoot 'package.cjs')
if ($LASTEXITCODE -ne 0) { throw 'WebGL packaging failed.' }
& (Join-Path $PSScriptRoot 'share.ps1')
