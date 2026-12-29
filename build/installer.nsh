; Right-click a video or a song in Windows: "Deschide cu Lyra". Only for this user, and removed on uninstall.
!macro LyraMenu KIND
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${KIND}\shell\Lyra" "" "Deschide cu Lyra"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${KIND}\shell\Lyra" "Icon" "$INSTDIR\Lyra.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${KIND}\shell\Lyra" "MultiSelectModel" "Player"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${KIND}\shell\Lyra\command" "" '"$INSTDIR\Lyra.exe" "%1"'
!macroend
!macro customInstall
  !insertmacro LyraMenu "video"
  !insertmacro LyraMenu "audio"
!macroend
!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\video\shell\Lyra"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\audio\shell\Lyra"
!macroend
