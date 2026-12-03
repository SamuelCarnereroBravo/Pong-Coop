export function bindMultiplayerMenuEntry(onOpen) {
  const button = document.getElementById('btnMultiplayerLobby');
  if (!button) throw new Error('No se encontró la opción Multijugador.');
  button.addEventListener('click', onOpen);
}
