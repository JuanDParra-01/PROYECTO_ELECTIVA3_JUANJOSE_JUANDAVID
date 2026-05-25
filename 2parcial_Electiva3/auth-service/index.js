const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const ACCESS_TTL = process.env.ACCESS_TTL || '15m';
const REFRESH_DAYS = parseInt(process.env.REFRESH_DAYS || '7', 10);

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://app:appsecret@localhost:5432/auth_db',
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(128) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      token_hash CHAR(64) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      revoked BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_refresh_token_active ON refresh_tokens(token_hash)
      WHERE NOT revoked;
  `);
}

function hashRefresh(raw) {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function randomRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

function issueAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      username: user.username,
      role: 'user',
    },
    SECRET,
    { expiresIn: ACCESS_TTL }
  );
}

async function storeRefreshToken(client, userId, rawToken) {
  const tokenHash = hashRefresh(rawToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_DAYS);
  await client.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );
  return expiresAt;
}

app.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'username y password requeridos' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO auth_users (username, password_hash)
       VALUES ($1, $2) RETURNING id, username`,
      [username, passwordHash]
    );
    res.status(201).json({ id: rows[0].id, username: rows[0].username });
  } catch (e) {
    if (e.code === '23505') {
      return res.status(409).json({ error: 'usuario ya existe' });
    }
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  }
});

app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'username y password requeridos' });
    }
    const { rows } = await pool.query(
      'SELECT id, username, password_hash FROM auth_users WHERE username = $1',
      [username]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'credenciales inválidas' });
    }
    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'credenciales inválidas' });

    const accessToken = issueAccessToken(user);
    const refreshToken = randomRefreshToken();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await storeRefreshToken(client, user.id, refreshToken);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    res.json({
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TTL,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  }
});

app.post('/refresh', async (req, res) => {
  const refreshToken = req.body.refreshToken;
  if (!refreshToken) {
    return res.status(400).json({ error: 'refreshToken requerido' });
  }
  const tokenHash = hashRefresh(refreshToken);
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      `SELECT rt.id, rt.user_id, u.username
       FROM refresh_tokens rt
       JOIN auth_users u ON u.id = rt.user_id
       WHERE rt.token_hash = $1 AND NOT rt.revoked AND rt.expires_at > NOW()`,
      [tokenHash]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'refresh token inválido o expirado' });
    }
    const row = rows[0];
    const newRefresh = randomRefreshToken();
    await client.query('BEGIN');
    await client.query('UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1', [
      row.id,
    ]);
    await storeRefreshToken(client, row.user_id, newRefresh);
    await client.query('COMMIT');

    const accessToken = issueAccessToken({
      id: row.user_id,
      username: row.username,
    });
    res.json({
      accessToken,
      refreshToken: newRefresh,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TTL,
    });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  } finally {
    client.release();
  }
});

app.get('/verify', (req, res) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization Bearer requerido' });
  }
  try {
    const decoded = jwt.verify(auth.slice(7), SECRET);
    res.json({ valid: true, claims: decoded });
  } catch {
    res.status(401).json({ valid: false, error: 'token inválido o expirado' });
  }
});

const port = parseInt(process.env.PORT || '3001', 10);
initDb()
  .then(() => {
    app.listen(port, '0.0.0.0', () => console.log(`Auth escuchando en ${port}`));
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
