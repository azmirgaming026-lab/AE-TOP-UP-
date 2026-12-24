const express = require('express');
const helmet = require('helmet');
const { Pool } = require('pg');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.DATABASE_URL || !process.env.ADMIN_PASSWORD) {
  console.error('DATABASE_URL and ADMIN_PASSWORD are required');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false'
    ? false
    : { rejectUnauthorized: false }
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '4mb' }));
app.use(express.static(__dirname));

/* Existing products */
const seedProducts = [
  {id:'ff-100',game:'Free Fire',name:'100 Diamonds',price:85,category:'Diamonds',popular:false},
  {id:'ff-210',game:'Free Fire',name:'210 Diamonds',price:165,category:'Diamonds',popular:true},
  {id:'ff-530',game:'Free Fire',name:'530 Diamonds',price:410,category:'Diamonds',popular:false},
  {id:'ff-1080',game:'Free Fire',name:'1080 Diamonds',price:820,category:'Diamonds',popular:false},
  {id:'ff-weekly',game:'Free Fire',name:'Weekly Membership',price:165,category:'Membership',popular:true},
  {id:'ff-monthly',game:'Free Fire',name:'Monthly Membership',price:820,category:'Membership',popular:false},
  {id:'pubg-60',game:'PUBG Mobile',name:'60 UC',price:125,category:'UC',popular:false},
  {id:'pubg-325',game:'PUBG Mobile',name:'325 UC',price:610,category:'UC',popular:true},
  {id:'pubg-660',game:'PUBG Mobile',name:'660 UC',price:1190,category:'UC',popular:false},
  {id:'bs-100',game:'Blood Strike',name:'100 Gold',price:95,category:'Gold',popular:false}
];

/* New 25 category packages */
const categoryProducts = [
  // DIAMOND
  {id:'cat-dia-25',game:'Free Fire',name:'25 Diamonds',price:23,category:'Diamond',popular:false},
  {id:'cat-dia-50',game:'Free Fire',name:'50 Diamonds',price:39,category:'Diamond',popular:false},
  {id:'cat-dia-115',game:'Free Fire',name:'115 Diamonds',price:79,category:'Diamond',popular:false},
  {id:'cat-dia-240',game:'Free Fire',name:'240 Diamonds',price:158,category:'Diamond',popular:false},
  {id:'cat-dia-355',game:'Free Fire',name:'355 Diamonds',price:237,category:'Diamond',popular:false},
  {id:'cat-dia-505',game:'Free Fire',name:'505 Diamonds',price:339,category:'Diamond',popular:false},
  {id:'cat-dia-1090',game:'Free Fire',name:'1090 Diamonds',price:716,category:'Diamond',popular:false},
  {id:'cat-dia-2090',game:'Free Fire',name:'2090 Diamonds',price:1358,category:'Diamond',popular:false},
  {id:'cat-dia-2530',game:'Free Fire',name:'2530 Diamonds',price:1600,category:'Diamond',popular:false},
  {id:'cat-dia-5060',game:'Free Fire',name:'5060 Diamonds',price:3200,category:'Diamond',popular:false},

  // LIKES
  {id:'cat-like-200',game:'Free Fire',name:'200 Likes - 1 Day',price:7,category:'Likes',popular:false},
  {id:'cat-like-440',game:'Free Fire',name:'440 Likes - 2 Day',price:14,category:'Likes',popular:false},
  {id:'cat-like-660',game:'Free Fire',name:'660 Likes - 3 Day',price:21,category:'Likes',popular:false},
  {id:'cat-like-1540',game:'Free Fire',name:'1540 Likes - 7 Day',price:49,category:'Likes',popular:false},
  {id:'cat-like-3300',game:'Free Fire',name:'3300 Likes - 15 Day',price:105,category:'Likes',popular:false},
  {id:'cat-like-6600',game:'Free Fire',name:'6600 Likes - 30 Day',price:210,category:'Likes',popular:false},

  // LEVEL UP PASS
  {id:'cat-level-6',game:'Free Fire',name:'6 Level',price:42,category:'Level Up Pass',popular:false},
  {id:'cat-level-10',game:'Free Fire',name:'10 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-15',game:'Free Fire',name:'15 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-20',game:'Free Fire',name:'20 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-25',game:'Free Fire',name:'25 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-30',game:'Free Fire',name:'30 Level',price:105,category:'Level Up Pass',popular:false},

  // WEEKLY / MONTHLY
  {id:'cat-weekly',game:'Free Fire',name:'Weekly',price:160,category:'Weekly / Monthly',popular:false},
  {id:'cat-monthly',game:'Free Fire',name:'Monthly',price:795,category:'Weekly / Monthly',popular:false},
  {id:'cat-weekly-lite',game:'Free Fire',name:'Weekly Lite',price:42,category:'Weekly / Monthly',popular:false}
];

/* Website settings */
const DEFAULT_SETTINGS = {
  siteName: 'AE TOP UP',
  logoData: '',
  bannerData: '',
  backgroundData: '',
  contactNumber: '01952130375',
  whatsapp: 'https://wa.me/8801952130375',
  telegram: 'https://t.me/Azmirofficial',
  notice: ''
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

const validWalletId = v =>
  /^[A-Za-z0-9_-]{6,64}$/.test(String(v || ''));

const hashKey = v =>
  crypto.createHash('sha256').update(String(v)).digest('hex');

/* Website Settings helpers */
async function getSettings() {
  const r = await pool.query(
    'SELECT key,value FROM site_settings'
  );

  const settings = { ...DEFAULT_SETTINGS };

  for (const row of r.rows) {
    if (SETTING_KEYS.includes(row.key)) {
      settings[row.key] = row.value;
    }
  }

  return settings;
}

function validImageData(value) {
  if (typeof value !== 'string') return false;
  if (value === '') return true;

  const match = value.match(
    /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/
  );

  if (!match) return false;

  const buffer = Buffer.from(match[2], 'base64');
  return buffer.length > 0 && buffer.length <= 700 * 1024;
}

function validSocialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

/* Database initialization */
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      game TEXT NOT NULL,
      name TEXT NOT NULL,
      price INT NOT NULL,
      category TEXT,
      popular BOOLEAN DEFAULT false
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      game TEXT,
      product TEXT,
      price INT,
      player_id TEXT,
      player_name TEXT,
      payment_method TEXT,
      sender_number TEXT,
      trx_id TEXT,
      status TEXT DEFAULT 'Pending',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS wallets (
      wallet_id TEXT PRIMARY KEY,
      balance BIGINT NOT NULL DEFAULT 0,
      key_hash TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE wallets ADD COLUMN IF NOT EXISTS key_hash TEXT;

    CREATE TABLE IF NOT EXISTS deposits (
      id TEXT PRIMARY KEY,
      wallet_id TEXT NOT NULL REFERENCES wallets(wallet_id),
      amount INT NOT NULL CHECK (amount >= 10 AND amount <= 50000),
      method TEXT NOT NULL,
      sender_number TEXT NOT NULL,
      trx_id TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'Pending',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  /* Default Website Settings */
  for (const [key,value] of Object.entries(DEFAULT_SETTINGS)) {
    await pool.query(
      `INSERT INTO site_settings(key,value)
       VALUES($1,$2)
       ON CONFLICT(key) DO NOTHING`,
      [key,value]
    );
  }

  /* Old default products */
  const count = await pool.query('SELECT COUNT(*) FROM products');

  if (Number(count.rows[0].count) === 0) {
    for (const p of seedProducts) {
      await pool.query(
        `INSERT INTO products(id,game,name,price,category,popular)
         VALUES($1,$2,$3,$4,$5,$6)
         ON CONFLICT(id) DO NOTHING`,
        [p.id,p.game,p.name,p.price,p.category,p.popular]
      );
    }
  }

  /* Add all 25 category products */
  for (const p of categoryProducts) {
    await pool.query(
      `INSERT INTO products(id,game,name,price,category,popular)
       VALUES($1,$2,$3,$4,$5,$6)
       ON CONFLICT(id) DO NOTHING`,
      [p.id,p.game,p.name,p.price,p.category,p.popular]
    );
  }
}

/* Admin authentication */
const admin = (req,res,next) => {
  const supplied = String(req.headers['x-admin-password'] || '');
  const expected = String(process.env.ADMIN_PASSWORD || '');
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);

  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) {
    return res.status(401).json({error:'Admin login failed'});
  }

  next();
};

/* Wallet authentication */
async function walletAuth(req,res,next) {
  const walletId = String(req.params.id || req.body.walletId || '').trim();
  const walletKey = String(req.headers['x-wallet-key'] || req.body.walletKey || '');

  if (!validWalletId(walletId) || walletKey.length < 32 || walletKey.length > 200) {
    return res.status(401).json({error:'Wallet authentication failed'});
  }

  try {
    const r = await pool.query(
      'SELECT wallet_id,key_hash FROM wallets WHERE wallet_id=$1',
      [walletId]
    );

    if (!r.rowCount || !r.rows[0].key_hash) {
      return res.status(401).json({error:'Wallet authentication failed'});
    }

    const expected = Buffer.from(r.rows[0].key_hash, 'hex');
    const actual = Buffer.from(hashKey(walletKey), 'hex');

    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected,actual)) {
      return res.status(401).json({error:'Wallet authentication failed'});
    }

    req.walletId = walletId;
    next();
  } catch(e) {
    console.error('Wallet authentication error:', e);
    res.status(500).json({error:'Wallet authentication failed'});
  }
}

/* Health */
app.get('/api/health', (req,res) =>
  res.json({ok:true,service:'AE TOP UP'})
);

/* Public Website Settings */
app.get('/api/site-settings', async (req,res) => {
  try {
    res.json(await getSettings());
  } catch(e) {
    console.error('Public settings error:', e);
    res.status(500).json({error:'Could not load website settings'});
  }
});

/* Admin Website Settings */
app.get('/api/admin/site-settings', admin, async (req,res) => {
  try {
    res.json(await getSettings());
  } catch(e) {
    console.error('Admin settings error:', e);
    res.status(500).json({error:'Could not load settings'});
  }
});

app.put('/api/admin/site-settings', admin, async (req,res) => {
  const body = req.body || {};
  const settings = {};

  for (const key of SETTING_KEYS) {
    if (typeof body[key] !== 'string') {
      return res.status(400).json({
        error:'সব Settings সঠিকভাবে পূরণ করুন।'
      });
    }
    settings[key] = body[key].trim();
  }

  if (!settings.siteName || settings.siteName.length > 60) {
    return res.status(400).json({
      error:'Website Name ১ থেকে ৬০ অক্ষরের মধ্যে দিন।'
    });
  }

  if (settings.contactNumber.length > 25) {
    return res.status(400).json({error:'Contact Number সঠিক নয়।'});
  }

  if (settings.notice.length > 500) {
    return res.status(400).json({error:'Notice সর্বোচ্চ ৫০০ অক্ষর হতে পারবে।'});
  }

  if (
    !validSocialUrl(settings.whatsapp) ||
    !validSocialUrl(settings.telegram)
  ) {
    return res.status(400).json({
      error:'WhatsApp ও Telegram-এর সঠিক HTTPS Link দিন।'
    });
  }

  for (const key of ['logoData','bannerData','backgroundData']) {
    if (!validImageData(settings[key])) {
      return res.status(400).json({
        error:'ছবি সঠিক নয় অথবা ৭০০ KB-এর বেশি।'
      });
    }
  }

  try {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      for (const [key,value] of Object.entries(settings)) {
        await client.query(
          `INSERT INTO site_settings(key,value,updated_at)
           VALUES($1,$2,NOW())
           ON CONFLICT(key) DO UPDATE SET
           value=EXCLUDED.value,updated_at=NOW()`,
          [key,value]
        );
      }

      await client.query('COMMIT');
    } catch(e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    res.json({ok:true,settings});
  } catch(e) {
    console.error('Settings save error:', e);
    res.status(500).json({error:'Settings save failed'});
  }
});

/* Config API */
app.get('/api/config', async (req,res) => {
  try {
    const s = await getSettings();

    res.json({
      telegram:s.telegram,
      whatsapp:s.whatsapp,
      contactNumber:s.contactNumber,
      bkash:'01952130375',
      nagad:'01909666245'
    });
  } catch(e) {
    console.error('Config error:', e);
    res.status(500).json({error:'Could not load config'});
  }
});

/* Products API */
app.get('/api/products', async (req,res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM products ORDER BY game,price'
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Products error:', e);
    res.status(500).json({error:'Could not load products'});
  }
});

/* Wallet setup */
app.post('/api/wallet', async (req,res) => {
  const walletId = String(req.body.walletId || '').trim();
  const walletKey = String(req.body.walletKey || '');

  if (!validWalletId(walletId) || walletKey.length < 32 || walletKey.length > 200) {
    return res.status(400).json({error:'Wallet setup data invalid.'});
  }

  try {
    const keyHash = hashKey(walletKey);

    const existing = await pool.query(
      'SELECT key_hash FROM wallets WHERE wallet_id=$1',
      [walletId]
    );

    if (!existing.rowCount) {
      await pool.query(
        'INSERT INTO wallets(wallet_id,balance,key_hash) VALUES($1,0,$2)',
        [walletId,keyHash]
      );
    } else if (!existing.rows[0].key_hash) {
      return res.status(409).json({
        error:'This old wallet needs administrator-assisted migration.'
      });
    } else if (existing.rows[0].key_hash !== keyHash) {
      return res.status(401).json({error:'Wallet authentication failed.'});
    }

    const r = await pool.query(
      'SELECT wallet_id,balance FROM wallets WHERE wallet_id=$1',
      [walletId]
    );

    res.json(r.rows[0]);
  } catch(e) {
    console.error('Wallet setup error:', e);
    res.status(500).json({error:'Wallet setup failed.'});
  }
});

app.get('/api/wallet/:id', walletAuth, async (req,res) => {
  try {
    const r = await pool.query(
      'SELECT wallet_id,balance FROM wallets WHERE wallet_id=$1',
      [req.walletId]
    );
    res.json(r.rows[0]);
  } catch(e) {
    console.error('Wallet load error:', e);
    res.status(500).json({error:'Wallet load failed'});
  }
});

/* Wallet deposit */
app.post('/api/wallet/deposit', walletAuth, async (req,res) => {
  const amount = Number(req.body.amount);
  const method = String(req.body.method || '');
  const sender = String(req.body.senderNumber || '').trim();
  const trx = String(req.body.trxId || '').trim().toUpperCase();

  if (!Number.isInteger(amount) || amount < 10 || amount > 50000) {
    return res.status(400).json({error:'১০ থেকে ৫০,০০০ টাকার মধ্যে Amount দিন।'});
  }

  if (!['bKash','Nagad'].includes(method)) {
    return res.status(400).json({error:'bKash অথবা Nagad নির্বাচন করুন।'});
  }

  if (!/^01[3-9]\d{8}$/.test(sender)) {
    return res.status(400).json({error:'সঠিক Sender Number দিন।'});
  }

  if (!/^[A-Z0-9-]{5,40}$/.test(trx)) {
    return res.status(400).json({error:'সঠিক TrxID দিন।'});
  }

  try {
    const id = 'DP' + crypto.randomBytes(6).toString('hex').toUpperCase();

    await pool.query(
      `INSERT INTO deposits(id,wallet_id,amount,method,sender_number,trx_id)
       VALUES($1,$2,$3,$4,$5,$6)`,
      [id,req.walletId,amount,method,sender,trx]
    );

    res.status(201).json({ok:true,id,status:'Pending'});
  } catch(e) {
    if (e.code === '23505') {
      return res.status(409).json({error:'এই TrxID আগে জমা দেওয়া হয়েছে।'});
    }
    console.error('Deposit error:', e);
    res.status(500).json({error:'Deposit request জমা হয়নি।'});
  }
});

app.get('/api/wallet/:id/deposits', walletAuth, async (req,res) => {
  try {
    const r = await pool.query(
      `SELECT id,amount,method,status,created_at FROM deposits
       WHERE wallet_id=$1 ORDER BY created_at DESC LIMIT 50`,
      [req.walletId]
    );
    res.json(r.rows);
  } catch(e) {
    console.error('History error:', e);
    res.status(500).json({error:'History load failed'});
  }
});

/* Admin login */
app.post('/api/admin/login', (req,res) => {
  if (String(req.body.password || '') !== String(process.env.ADMIN_PASSWORD)) {
    return res.status(401).json({error:'ভুল Admin Password'});
  }
  res.json({ok:true});
});

/* Admin deposits */
app.get('/api/admin/deposits', admin, async (req,res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM deposits ORDER BY created_at DESC'
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Admin deposits error:', e);
    res.status(500).json({error:'Deposit list load failed'});
  }
});

app.patch('/api/admin/deposits/:id', admin, async (req,res) => {
  const status = req.body.status;

  if (!['Approved','Rejected'].includes(status)) {
    return res.status(400).json({error:'Invalid status'});
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const r = await client.query(
      'SELECT * FROM deposits WHERE id=$1 FOR UPDATE',
      [req.params.id]
    );

    if (!r.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({error:'Deposit not found'});
    }

    const d = r.rows[0];

    if (d.status !== 'Pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({error:'এই request আগে review হয়েছে।'});
    }

    await client.query(
      'UPDATE deposits SET status=$1,reviewed_at=NOW() WHERE id=$2',
      [status,d.id]
    );

    if (status === 'Approved') {
      await client.query(
        'UPDATE wallets SET balance=balance+$1 WHERE wallet_id=$2',
        [d.amount,d.wallet_id]
      );
    }

    await client.query('COMMIT');
    res.json({ok:true,status});
  } catch(e) {
    await client.query('ROLLBACK');
    console.error('Deposit review error:', e);
    res.status(500).json({error:'Deposit review failed'});
  } finally {
    client.release();
  }
});

/* Orders */
app.post('/api/orders', async (req,res) => {
  const {
    game,product,playerId,playerName,
    paymentMethod,senderNumber,trxId
  } = req.body || {};

  if (!game || !product || !playerId || !paymentMethod || !senderNumber || !trxId) {
    return res.status(400).json({error:'সব তথ্য পূরণ করুন।'});
  }

  if (!/^[0-9]{6,20}$/.test(String(playerId).trim())) {
    return res.status(400).json({error:'সঠিক Player ID দিন।'});
  }

  if (!/^01[3-9]\d{8}$/.test(String(senderNumber).trim())) {
    return res.status(400).json({error:'সঠিক Sender Number দিন।'});
  }

  if (String(trxId).trim().length < 5) {
    return res.status(400).json({error:'সঠিক Transaction ID দিন।'});
  }

  try {
    const p = await pool.query(
      'SELECT game,name,price FROM products WHERE id=$1 OR (game=$2 AND name=$3) LIMIT 1',
      [String(req.body.productId || ''),String(game),String(product)]
    );

    if (!p.rowCount || p.rows[0].game !== game || p.rows[0].name !== product) {
      return res.status(400).json({error:'প্যাকেজটি পাওয়া যায়নি।'});
    }

    const id = 'AZ' + crypto.randomBytes(5).toString('hex').toUpperCase();

    await pool.query(
      `INSERT INTO orders(id,game,product,price,player_id,player_name,payment_method,sender_number,trx_id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        id,game,product,p.rows[0].price,String(playerId),
        String(playerName||''),String(paymentMethod),
        String(senderNumber),String(trxId).trim()
      ]
    );

    res.status(201).json({orderId:id,status:'Pending'});
  } catch(e) {
    console.error('Order error:', e);
    res.status(500).json({error:'অর্ডার জমা হয়নি।'});
  }
});

/* Admin orders */
app.get('/api/admin/orders',admin,async(req,res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM orders ORDER BY created_at DESC'
    );
    res.json(r.rows);
  } catch(e) {
    res.status(500).json({error:'Could not load orders'});
  }
});

app.patch('/api/admin/orders/:id',admin,async(req,res) => {
  const {status} = req.body;

  if (!['Pending','Processing','Completed','Cancelled'].includes(status)) {
    return res.status(400).json({error:'Invalid status'});
  }

  try {
    const r = await pool.query(
      'UPDATE orders SET status=$1 WHERE id=$2 RETURNING *',
      [status,req.params.id]
    );

    if (!r.rowCount) {
      return res.status(404).json({error:'Order not found'});
    }

    res.json(r.rows[0]);
  } catch(e) {
    res.status(500).json({error:'Update failed'});
  }
});

/* Admin product management */
app.post('/api/admin/products',admin,async(req,res) => {
  const {
    id,game,name,price,category='Top-Up',popular=false
  } = req.body;

  if (!id || !game || !name || !Number.isFinite(Number(price)) || Number(price)<1) {
    return res.status(400).json({error:'সব তথ্য সঠিকভাবে দিন'});
  }

  try {
    const r = await pool.query(
      `INSERT INTO products(id,game,name,price,category,popular)
       VALUES($1,$2,$3,$4,$5,$6)
       ON CONFLICT(id) DO UPDATE SET
       game=$2,name=$3,price=$4,category=$5,popular=$6
       RETURNING *`,
      [
        String(id),String(game),String(name),
        Number(price),String(category),Boolean(popular)
      ]
    );

    res.json(r.rows[0]);
  } catch(e) {
    console.error('Product save error:', e);
    res.status(500).json({error:'Product save failed'});
  }
});

app.delete('/api/admin/products/:id',admin,async(req,res) => {
  try {
    await pool.query('DELETE FROM products WHERE id=$1',[req.params.id]);
    res.json({ok:true});
  } catch(e) {
    res.status(500).json({error:'Delete failed'});
  }
});

/* Frontend */
app.get('*',(req,res) =>
  res.sendFile(path.join(__dirname,'index.html'))
);

/* Start server */
init()
  .then(() => app.listen(PORT,() =>
    console.log('AE TOP UP running on '+PORT)
  ))
  .catch(e => {
    console.error('Database initialization failed:',e);
    process.exit(1);
  });
