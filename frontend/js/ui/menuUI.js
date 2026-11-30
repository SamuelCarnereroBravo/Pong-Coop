export function bindWifiMenuEntry(onOpen) {
  const button = document.getElementById('btnWifiLobby');
  if (!button) throw new Error('No se encontró la opción Multijugador Wi-Fi.');
  button.addEventListener('click', onOpen);
}
