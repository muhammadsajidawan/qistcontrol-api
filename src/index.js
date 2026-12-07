const express = require('express');
const cors = require('cors');
const { Pool } = require('pg'); // Vercel خودکار طور پر شامل کرے گا، آپ کو مقامی طور پر انسٹال کرنے کی ضرورت نہیں

const app = express();

// 1. CORS اور ڈیٹا پارسنگ
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 2. ڈیٹا بیس کنکشن پول (Vercel خودکار طور پر POSTGRES_URL ماحولیاتی متغیر شامل کرے گا)
const pool = new Pool({
  connectionString: process.env.POSTGRES_URL,
  ssl: { rejectUnauthorized: false }
});

// 3. ڈیٹا بیس ٹیبل خودکار طور پر بنائیں (پہلی بار چلنے پر)
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shop_sync (
      tenant_id VARCHAR(255) PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
}
initDb().catch(console.error);

// 4. تصدیق کا middleware
const authenticate = (req, res, next) => {
  const apiKey = req.headers['authorization'];
  const tenantId = req.headers['x-tenant-id'];
  if (!apiKey || !tenantId) {
    return res.status(401).json({ success: false, message: 'API Key یا Tenant ID غائب ہے' });
  }
  next();
};

// 5. API راستے
app.get('/api/v1/ping', (req, res) => {
  res.json({ status: 'ok', message: 'QistControl Premium API is alive' });
});

// ڈیٹا محفوظ کریں (Push)
app.post('/api/v1/sync/push', authenticate, async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'];
    const data = req.body;
    
    await pool.query(
      `INSERT INTO shop_sync (tenant_id, data, updated_at) 
       VALUES ($1, $2, NOW()) 
       ON CONFLICT (tenant_id) DO UPDATE SET data = $2, updated_at = NOW()`,
      [tenantId, JSON.stringify(data)]
    );
    
    res.json({ success: true, message: 'ڈیٹا کامیابی سے ڈیٹا بیس میں محفوظ ہو گیا' });
  } catch (error) {
    console.error('Push error:', error);
    res.status(500).json({ success: false, message: 'ڈیٹا محفوظ کرنے میں خرابی' });
  }
});

// ڈیٹا حاصل کریں (Pull)
app.get('/api/v1/sync/pull', authenticate, async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'];
    
    const result = await pool.query(
      'SELECT data FROM shop_sync WHERE tenant_id = $1',
      [tenantId]
    );
    
    if (result.rows.length > 0) {
      res.json({ success: true, data: result.rows[0].data });
    } else {
      res.json({ success: true, data: null, message: 'اس دکان کا کوئی ڈیٹا موجود نہیں' });
    }
  } catch (error) {
    console.error('Pull error:', error);
    res.status(500).json({ success: false, message: 'ڈیٹا حاصل کرنے میں خرابی' });
  }
});

// 6. fallback راستہ
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'یہ API راستہ موجود نہیں ہے' });
});

// 7. اہم: لازمی طور پر app ایکسپورٹ کریں (Vercel کی ضرورت)
module.exports = app;
