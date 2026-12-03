import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketServer } from 'socket.io';
import RoomManager from './RoomManager.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(currentDir, '..');
const frontendDir = path.join(projectDir, 'frontend');
const sharedDir = path.join(projectDir, 'shared');
const dataFile = process.env.PONG_DATA_FILE || path.join(projectDir, 'data', 'pong_datos.json');
const port = process.env.PORT === undefined ? 3000 : Number(process.env.PORT);
const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FRIEND_CODE_PATTERN = /^PONG-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

function generateFriendCode(usedCodes) {
  let code;
  do {
    const randomPart = [...randomBytes(8)]
      .map((byte) => FRIEND_CODE_ALPHABET[byte % FRIEND_CODE_ALPHABET.length])
      .join('');
    code = `PONG-${randomPart.slice(0, 4)}-${randomPart.slice(4)}`;
  } while (usedCodes.has(code));
  return code;
}

function normalizeFriendCodes(statsDB) {
  const usedCodes = new Set();
  for (const profile of Object.values(statsDB)) {
    if (!profile || typeof profile !== 'object' || Array.isArray(profile)) continue;
    const code = typeof profile.friendCode === 'string' ? profile.friendCode.trim().toUpperCase() : '';
    if (!profile.friendCodeIssued || !FRIEND_CODE_PATTERN.test(code) || usedCodes.has(code)) {
      profile.friendCode = generateFriendCode(usedCodes);
      profile.friendCodeIssued = true;
    } else {
      profile.friendCode = code;
    }
    usedCodes.add(profile.friendCode);
  }
}

function isPrivateIPv4(address) {
  const octets = address.split('.').map(Number);
  return octets.length === 4 && (
    octets[0] === 10 ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 192 && octets[1] === 168)
  );
}

function getLanAddress() {
  const candidates = [];
  for (const [interfaceName, addresses] of Object.entries(os.networkInterfaces())) {
    for (const entry of addresses || []) {
      if (entry.family !== 'IPv4' || entry.internal || !isPrivateIPv4(entry.address)) continue;
      const wirelessPriority = /wi-?fi|wlan|wireless/i.test(interfaceName) ? 0 : 1;
      candidates.push({ address: entry.address, priority: wirelessPriority });
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  return candidates[0]?.address || '127.0.0.1';
}

function validateData(payload) {
  return payload && typeof payload === 'object' &&
    payload.settings && typeof payload.settings === 'object' && !Array.isArray(payload.settings) &&
    payload.statsDB && typeof payload.statsDB === 'object' &&
    !Array.isArray(payload.statsDB);
}

class JsonDataStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.queue = Promise.resolve();
  }

  async read() {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('El archivo de datos no contiene un objeto JSON.');
      return data;
    } catch (error) {
      if (error.code === 'ENOENT') return {};
      throw error;
    }
  }

  async write(data) {
    const temporaryFile = `${this.filePath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await fs.writeFile(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      await fs.rename(temporaryFile, this.filePath);
    } catch (error) {
      await fs.rm(temporaryFile, { force: true }).catch(() => {});
      throw error;
    }
  }

  serialize(operation) {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => {});
    return result;
  }

  update(mutator) {
    return this.serialize(async () => {
      const data = await this.read();
      const next = mutator(data) || data;
      await this.write(next);
      return next;
    });
  }

  replace(data) {
    return this.serialize(async () => {
      await this.write(data);
      return data;
    });
  }
}

const dataStore = new JsonDataStore(dataFile);
const app = express();
const httpServer = createServer(app);
const io = new SocketServer(httpServer);
const roomManager = new RoomManager(io, dataStore);

app.disable('x-powered-by');
app.use(express.json({ limit: '5mb', strict: true }));
app.use('/api/datos', async (request, response, next) => {
  try {
    if (request.method === 'GET') {
      response.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      response.json(await dataStore.read());
      return;
    }
    if (request.method === 'POST') {
      if (!validateData(request.body)) {
        response.status(400).json({ ok: false, error: 'El cuerpo debe contener settings y statsDB.' });
        return;
      }
      normalizeFriendCodes(request.body.statsDB);
      await dataStore.replace(request.body);
      response.json({ ok: true });
      return;
    }
    response.set('Allow', 'GET, POST').sendStatus(405);
  } catch (error) {
    next(error);
  }
});
app.post('/api/friend-code', async (request, response, next) => {
  try {
    const profileName = typeof request.body?.profileName === 'string'
      ? request.body.profileName.trim().toUpperCase().slice(0, 12)
      : '';
    if (!profileName) {
      response.status(400).json({ ok: false, error: 'El perfil es obligatorio.' });
      return;
    }
    let friendCode = '';
    await dataStore.update((data) => {
      const profiles = data.statsDB;
      if (!profiles || !Object.prototype.hasOwnProperty.call(profiles, profileName)) return data;
      const profile = profiles[profileName];
      if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return data;
      const usedCodes = new Set(Object.values(profiles)
        .filter((other) => other && other !== profile && FRIEND_CODE_PATTERN.test(other.friendCode || ''))
        .map((other) => other.friendCode));
      const current = typeof profile.friendCode === 'string' ? profile.friendCode.trim().toUpperCase() : '';
      if (profile.friendCodeIssued && FRIEND_CODE_PATTERN.test(current) && !usedCodes.has(current)) {
        friendCode = current;
      } else {
        friendCode = generateFriendCode(usedCodes);
      }
      profile.friendCode = friendCode;
      profile.friendCodeIssued = true;
      return data;
    });
    if (!friendCode) {
      response.status(404).json({ ok: false, error: 'No se encontró el perfil.' });
      return;
    }
    response.json({ ok: true, friendCode });
  } catch (error) {
    next(error);
  }
});
app.use('/shared', express.static(sharedDir, {
  etag: false,
  lastModified: false,
  setHeaders(response) {
    response.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  }
}));
app.use(express.static(frontendDir, {
  etag: false,
  lastModified: false,
  setHeaders(response) {
    response.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  }
}));
app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  const status = error instanceof SyntaxError && 'body' in error ? 400 : 500;
  console.error('Error HTTP:', error);
  response.status(status).json({ ok: false, error: status === 400 ? 'JSON no válido.' : 'Error interno del servidor.' });
});

io.on('connection', (socket) => roomManager.attach(socket));

httpServer.listen(port, '0.0.0.0', () => {
  const lanAddress = getLanAddress();
  const address = httpServer.address();
  const listeningPort = typeof address === 'object' && address ? address.port : port;
  console.log('==========================================================');
  console.log('  PONG ARCADE NEON - MULTIJUGADOR EN RED LOCAL');
  console.log(`  URL local: http://${lanAddress}:${listeningPort}`);
  console.log(`  URL del servidor: http://0.0.0.0:${listeningPort}`);
  console.log('  Abre la URL local desde ambos dispositivos conectados a la misma red local.');
  console.log('==========================================================');
});

export { app, httpServer, io, roomManager, dataStore };
