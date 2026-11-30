export function renderLobbyPlayers(container, players, localSlot) {
  container.replaceChildren();
  players.forEach((player) => {
    const row = document.createElement('div');
    row.className = 'wifi-player';
    const color = document.createElement('span');
    color.className = 'wifi-player-color';
    color.style.backgroundColor = player.color;
    const name = document.createElement('span');
    name.textContent = `${player.name}${player.slot === localSlot ? ' (tu)' : ''}`;
    const status = document.createElement('span');
    status.className = `wifi-player-ready${player.ready ? ' is-ready' : ''}`;
    status.textContent = player.ready ? 'LISTO' : 'ESPERANDO';
    row.append(color, name, status);
    container.append(row);
  });
}
