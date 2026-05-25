const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://app:appsecret@localhost:5432/notification_db',
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      message TEXT NOT NULL,
      channel VARCHAR(32) NOT NULL DEFAULT 'generic',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

app.post('/notifications', async (req, res) => {
  try {
    const { message, channel } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'message requerido' });
    }
    const ch = channel || 'generic';
    const { rows } = await pool.query(
      `INSERT INTO notifications (message, channel) VALUES ($1, $2)
       RETURNING id, message, channel, created_at`,
      [message, ch]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  }
});

app.get('/notifications', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, message, channel, created_at FROM notifications ORDER BY id'
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'error interno' });
  }
});

const port = parseInt(process.env.PORT || '3005', 10);
initDb()
  .then(() => {
    app.listen(port, '0.0.0.0', () =>
      console.log(`Notification service escuchando en ${port}`)
    );
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
