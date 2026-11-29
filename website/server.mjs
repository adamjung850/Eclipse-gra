import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4174);

const DB_PATH = path.join(
  process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming'),
  'com.delveria.game',
  'delveria_db.json'
);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.exe': 'application/octet-stream',
};

function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) return {};
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function writeDb(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db), 'utf8');
}

function hashPassword(password, salt) {
  return crypto.createHash('sha256').update(`${salt}::${password}::delveria`).digest('hex');
}

function getUserExtras(db, normKey) {
  let profile = null;
  let worlds = [];
  try {
    const pRaw = db[`delveria_profile_v1_${normKey}`];
    if (pRaw) profile = JSON.parse(pRaw);
  } catch {}
  try {
    const wRaw = db[`delveria_worlds_v1_${normKey}`];
    if (wRaw) worlds = JSON.parse(wRaw);
  } catch {}
  return { profile, worlds };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const p = url.pathname;

  if (req.method === 'POST' && p === '/api/login') {
    try {
      const { username, password } = await readJsonBody(req);
      const uname = String(username || '').trim();
      const key = uname.toLowerCase();
      const db = readDb();
      const accounts = JSON.parse(db.delveria_accounts_v1 || '{}');
      const rec = accounts[key];
      if (!rec) return sendJson(res, 404, { ok: false, error: 'Nie znaleziono konta o tym loginie.' });
      if (hashPassword(String(password || ''), key) !== rec.passwordHash) {
        return sendJson(res, 401, { ok: false, error: 'Nieprawidłowe hasło.' });
      }
      const extras = getUserExtras(db, key);
      return sendJson(res, 200, { ok: true, username: rec.username, ...extras });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Błąd logowania.' });
    }
  }

  if (req.method === 'POST' && p === '/api/register') {
    try {
      const { username, password } = await readJsonBody(req);
      const uname = String(username || '').trim();
      const pass = String(password || '');
      const key = uname.toLowerCase();
      if (uname.length < 4) return sendJson(res, 400, { ok: false, error: 'Login musi mieć co najmniej 4 znaki.' });
      if (pass.length < 5 || !/\d/.test(pass)) {
        return sendJson(res, 400, { ok: false, error: 'Hasło musi mieć min. 5 znaków i zawierać cyfrę.' });
      }
      const db = readDb();
      const accounts = JSON.parse(db.delveria_accounts_v1 || '{}');
      if (accounts[key]) return sendJson(res, 409, { ok: false, error: 'Konto o takim loginie już istnieje.' });
      accounts[key] = { username: uname, passwordHash: hashPassword(pass, key), createdAt: Date.now() };
      db.delveria_accounts_v1 = JSON.stringify(accounts);
      db.delveria_current_user = uname;
      writeDb(db);
      return sendJson(res, 200, { ok: true, username: uname, profile: null, worlds: [] });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Błąd rejestracji.' });
    }
  }

  if (req.method === 'GET' && p === '/api/user') {
    const uname = String(url.searchParams.get('username') || '').trim();
    const key = uname.toLowerCase();
    const db = readDb();
    return sendJson(res, 200, getUserExtras(db, key));
  }

  // Static files
  let filePath;
  if (p === '/Delveria.exe') {
    filePath = path.join(ROOT_DIR, 'Delveria.exe');
  } else if (p === '/Delveria-Installer.exe') {
    filePath = path.join(ROOT_DIR, 'Delveria-Installer.exe');
  } else {
    const rel = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
    filePath = path.resolve(__dirname, rel);
    if (!filePath.startsWith(__dirname)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Strona Delverii działa pod adresem: http://localhost:${PORT}`);
  console.log(`Połączona z bazą gry: ${DB_PATH}`);
});
