$ErrorActionPreference = 'Stop'
$shots = Join-Path $PSScriptRoot 'capturas'
New-Item -ItemType Directory -Force $shots | Out-Null

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Desk {
  public struct Rect { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect rect);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags, uint x, uint y, uint data, UIntPtr extra);
  public static void Click(int x, int y) {
    SetCursorPos(x, y);
    mouse_event(2, 0, 0, 0, UIntPtr.Zero);
    mouse_event(4, 0, 0, 0, UIntPtr.Zero);
  }
  [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
  public static uint Owner() { uint id; GetWindowThreadProcessId(GetForegroundWindow(), out id); return id; }
  public static int Width() { Rect r; GetWindowRect(GetForegroundWindow(), out r); return r.Right - r.Left; }
  public static void Press(params byte[] keys) {
    foreach (var key in keys) keybd_event(key, 0, 0, UIntPtr.Zero);
    Array.Reverse(keys);
    foreach (var key in keys) keybd_event(key, 0, 2, UIntPtr.Zero);
  }
}
'@

function Save-Shot($name) {
  $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $image = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  [System.Drawing.Graphics]::FromImage($image).CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $image.Save((Join-Path $shots "$name.png"))
}

function Wait-Until($what, $check, $seconds = 20) {
  $limit = (Get-Date).AddSeconds($seconds)
  while (-not (& $check)) {
    if ((Get-Date) -gt $limit) {
      Save-Shot 'falla'
      Write-Host "Al frente: $((Get-Process -Id ([Desk]::Owner())).ProcessName), $([Desk]::Width()) px de ancho"
      throw "No pasó: $what"
    }
    Start-Sleep -Milliseconds 250
  }
  Write-Host "ok: $what"
}

function Invoke-Cashier($path, $body = '{}') {
  Invoke-RestMethod "http://localhost:4100/api$path" -Method Post -ContentType 'application/json' -Body $body
}

function Test-Locked {
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Width
  ([Desk]::Owner() -eq $puesto.Id) -and ([Desk]::Width() -ge $screen)
}

foreach ($installer in 'Ciber-Caja-instalador.exe', 'Ciber-Puesto-instalador.exe') {
  $run = Start-Process (Join-Path 'instaladores' $installer) '/S' -PassThru -Wait
  if ($run.ExitCode) { throw "$installer terminó con $($run.ExitCode)" }
}

Start-Process ([Environment]::GetFolderPath('Desktop') + '\Ciber Caja.lnk')
Wait-Until 'la caja abre desde el acceso directo' { try { (Invoke-WebRequest 'http://localhost:4100').StatusCode -eq 200 } catch { $false } } 40

node pruebas/vincular.mjs "$env:LOCALAPPDATA\com.lirmu.ciber.puesto\puesto.json"
if ($LASTEXITCODE) { throw 'No se pudo vincular' }

$program = "$env:LOCALAPPDATA\Ciber Puesto\ciber-puesto.exe"
$puesto = Start-Process $program -PassThru
Wait-Until 'la PC arranca bloqueada' { Test-Locked } 40
Start-Sleep 3
Save-Shot '1-bloqueada'

$notepad = Start-Process notepad -PassThru
Start-Sleep 3
Wait-Until 'el bloqueo vuelve al frente si se abre otro programa' { Test-Locked }

$windows, $alt, $tab, $escape, $control, $f4 = 0x5B, 0x12, 0x09, 0x1B, 0x11, 0x73
[Desk]::Press($windows); Start-Sleep -Milliseconds 700
Wait-Until 'la tecla Windows no abre el menú' { Test-Locked } 1
[Desk]::Press($alt, $tab); Start-Sleep -Milliseconds 700
Wait-Until 'Alt+Tab no cambia de ventana' { Test-Locked } 1
[Desk]::Press($control, $escape); Start-Sleep -Milliseconds 700
Wait-Until 'Ctrl+Esc no abre el menú' { Test-Locked } 1
[Desk]::Press($alt, $f4); Start-Sleep -Milliseconds 700
Wait-Until 'Alt+F4 no cierra el bloqueo' { (-not $puesto.HasExited) -and (Test-Locked) } 1

Invoke-Cashier '/stations/1/prepaid' '{"minutes":1,"method":"cash"}' | Out-Null
Wait-Until 'la PC se desbloquea al cobrar' { -not (Test-Locked) }
Start-Sleep 2
Save-Shot '2-abierta'
Wait-Until 'la PC se bloquea sola al terminar el tiempo' { Test-Locked } 75
Start-Sleep 1
Save-Shot '3-terminada'

$area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$margin = [int]([Math]::Min($area.Width, $area.Height) * 0.05)
[Desk]::Click($area.Width - $margin - 57, $margin + 20)
Start-Sleep 1
Save-Shot '4-administrador'
foreach ($digit in '246810'.ToCharArray()) { [Desk]::Press([byte][char]$digit) }
[Desk]::Press(0x0D)
Wait-Until 'el PIN de administrador cierra el programa' { $puesto.HasExited }

if (-not $notepad.HasExited) { Stop-Process $notepad }
Write-Host 'Todo bien'
