const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://app:appsecret@localhost:5432/user_db',
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

app.post('/users', async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'name y email requeridos' });
    }
    const { rows } = await pool.query(
      `INSERT INTO business_users (name, email) VALUES ($1, $2)
       RETURNING id, name, email, created_at`,
      [name, email]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') {
      return res.status(409).json({ error: 'email ya registrado' });
    }
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  }
});

app.get('/users', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, created_at FROM business_users ORDER BY id'
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  }
});

const port = parseInt(process.env.PORT || '3002', 10);
initDb()
  .then(() => {
    app.listen(port, '0.0.0.0', () =>
      console.log(`User service escuchando en ${port}`)
    );
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
