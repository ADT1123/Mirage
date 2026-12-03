; Extra steps for the Windows installer (electron-builder picks this file up from package.json).

; Mirage's "Start with Windows" switch writes a Run entry for the current user.
; Remove it on uninstall so Windows doesn't keep looking for a program that is gone.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Mirage"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.mirage.app"
!macroend
