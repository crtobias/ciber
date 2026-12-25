Unicode true
!include "MUI2.nsh"

!define APP "Ciber Caja"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\CiberCaja"
!ifndef VERSION
  !define VERSION "0.0.0"
!endif

Name "${APP}"
OutFile "Ciber-Caja-instalador.exe"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_ICON "caja.ico"
!define MUI_UNICON "caja.ico"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Abrir la caja ahora"
!define MUI_FINISHPAGE_RUN_FUNCTION OpenCashier

!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function OpenCashier
  ExecShell "open" "$DESKTOP\${APP}.lnk"
FunctionEnd

Section
  SetOutPath "$INSTDIR"
  retry:
  ClearErrors
  Delete "$INSTDIR\node.exe"
  IfErrors 0 closed
  MessageBox MB_RETRYCANCEL "La caja está abierta. Cerrá su ventana negra y tocá Reintentar." /SD IDCANCEL IDRETRY retry
  Abort
  closed:
  RMDir /r "$INSTDIR\servidor"
  RMDir /r "$INSTDIR\web"
  File /r "..\paquete\*.*"
  File "Abrir caja.cmd"
  File "caja.ico"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\Abrir caja.cmd" "" "$INSTDIR\caja.ico"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\Abrir caja.cmd" "" "$INSTDIR\caja.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\caja.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "Ciber"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd

Section "Uninstall"
  RMDir /r "$INSTDIR\servidor"
  RMDir /r "$INSTDIR\web"
  Delete "$INSTDIR\node.exe"
  Delete "$INSTDIR\LICENCIA-NODE.txt"
  Delete "$INSTDIR\Abrir caja.cmd"
  Delete "$INSTDIR\caja.ico"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
SectionEnd
