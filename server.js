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

/* DEFAULT PRODUCTS */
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

const categoryProducts = [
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

  {id:'cat-like-200',game:'Free Fire',name:'200 Likes - 1 Day',price:7,category:'Likes',popular:false},
  {id:'cat-like-440',game:'Free Fire',name:'440 Likes - 2 Day',price:14,category:'Likes',popular:false},
  {id:'cat-like-660',game:'Free Fire',name:'660 Likes - 3 Day',price:21,category:'Likes',popular:false},
  {id:'cat-like-1540',game:'Free Fire',name:'1540 Likes - 7 Day',price:49,category:'Likes',popular:false},
  {id:'cat-like-3300',game:'Free Fire',name:'3300 Likes - 15 Day',price:105,category:'Likes',popular:false},
  {id:'cat-like-6600',game:'Free Fire',name:'6600 Likes - 30 Day',price:210,category:'Likes',popular:false},

  {id:'cat-level-6',game:'Free Fire',name:'6 Level',price:42,category:'Level Up Pass',popular:false},
  {id:'cat-level-10',game:'Free Fire',name:'10 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-15',game:'Free Fire',name:'15 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-20',game:'Free Fire',name:'20 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-25',game:'Free Fire',name:'25 Level',price:75,category:'Level Up Pass',popular:false},
  {id:'cat-level-30',game:'Free Fire',name:'30 Level',price:105,category:'Level Up Pass',popular:false},

  {id:'cat-weekly',game:'Free Fire',name:'Weekly',price:160,category:'Weekly / Monthly',popular:false},
  {id:'cat-monthly',game:'Free Fire',name:'Monthly',price:795,category:'Weekly / Monthly',popular:false},
  {id:'cat-weekly-lite',game:'Free Fire',name:'Weekly Lite',price:42,category:'Weekly / Monthly',popular:false}
];

/* WEBSITE SETTINGS */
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

function makeId(prefix, bytes = 6) {
  return prefix + crypto.randomBytes(bytes).toString('hex').toUpperCase();
}

function slug(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 45) || 'category';
}

function validText(value, max = 150) {
  return typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= max;
}

function validImage(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string' || value.length > 950000) return false;

  if (/^https:\/\/[^\s]+$/i.test(value)) return true;

  const match = value.match(
    /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/
  );

  if (!match) return false;

  const buffer = Buffer.from(match[2], 'base64');
  return buffer.length > 0 && buffer.length <= 700 * 1024;
}

/* SETTINGS HELPERS */
async function getSettings() {
  const r = await pool.query('SELECT key,value FROM site_settings');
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
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/* DATABASE INITIALIZATION */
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

    ALTER TABLE products ADD COLUMN IF NOT EXISTS image TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      game TEXT NOT NULL DEFAULT 'Free Fire',
      active BOOLEAN DEFAULT true,
      sort_order INT DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(game,name)
    );

    ALTER TABLE categories ADD COLUMN IF NOT EXISTS image TEXT DEFAULT '';
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_custom BOOLEAN NOT NULL DEFAULT false;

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

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS wallet_id TEXT;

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

    CREATE INDEX IF NOT EXISTS products_category_idx
      ON products(game,category);

    CREATE INDEX IF NOT EXISTS orders_created_idx
      ON orders(created_at DESC);

    CREATE INDEX IF NOT EXISTS deposits_wallet_idx
      ON deposits(wallet_id,created_at DESC);
  `);

  for (const [key,value] of Object.entries(DEFAULT_SETTINGS)) {
    await pool.query(
      `INSERT INTO site_settings(key,value)
       VALUES($1,$2)
       ON CONFLICT(key) DO NOTHING`,
      [key,value]
    );
  }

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

  for (const p of categoryProducts) {
    await pool.query(
      `INSERT INTO products(id,game,name,price,category,popular)
       VALUES($1,$2,$3,$4,$5,$6)
       ON CONFLICT(id) DO NOTHING`,
      [p.id,p.game,p.name,p.price,p.category,p.popular]
    );
  }

  /*
    IMPORTANT:
    পুরোনো Product Category থেকে আর স্বয়ংক্রিয়ভাবে
    বড় Category তৈরি করা হবে না।

    আগে থেকে থাকা categories ডেটাবেসে থাকবে।
    নতুন Admin Category-র is_custom=true হবে।
  */

  console.log('Database initialized');
}

/* ADMIN AUTHENTICATION */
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

/* WALLET AUTHENTICATION */
async function walletAuth(req,res,next) {
  const walletId = String(
    req.params.id || req.body.walletId || ''
  ).trim();

  const walletKey = String(
    req.headers['x-wallet-key'] || req.body.walletKey || ''
  );

  if (!validWalletId(walletId) ||
      walletKey.length < 32 ||
      walletKey.length > 200) {
    return res.status(401).json({
      error:'Wallet authentication failed'
    });
  }

  try {
    const r = await pool.query(
      'SELECT wallet_id,key_hash FROM wallets WHERE wallet_id=$1',
      [walletId]
    );

    if (!r.rowCount || !r.rows[0].key_hash) {
      return res.status(401).json({
        error:'Wallet authentication failed'
      });
    }

    const expected = Buffer.from(r.rows[0].key_hash,'hex');
    const actual = Buffer.from(hashKey(walletKey),'hex');

    if (expected.length !== actual.length ||
        !crypto.timingSafeEqual(expected,actual)) {
      return res.status(401).json({
        error:'Wallet authentication failed'
      });
    }

    req.walletId = walletId;
    next();
  } catch(e) {
    console.error('Wallet authentication error:',e);
    res.status(500).json({
      error:'Wallet authentication failed'
    });
  }
}

/* HEALTH */
app.get('/api/health',(req,res) => {
  res.json({ok:true,service:'AE TOP UP'});
});

/* PUBLIC WEBSITE SETTINGS */
app.get('/api/site-settings',async(req,res) => {
  try {
    res.json(await getSettings());
  } catch(e) {
    console.error('Public settings error:',e);
    res.status(500).json({
      error:'Could not load website settings'
    });
  }
});

/* ADMIN WEBSITE SETTINGS */
app.get('/api/admin/site-settings',admin,async(req,res) => {
  try {
    res.json(await getSettings());
  } catch(e) {
    console.error('Admin settings error:',e);
    res.status(500).json({error:'Could not load settings'});
  }
});

app.put('/api/admin/site-settings',admin,async(req,res) => {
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

  if (settings.contactNumber.length > 25 ||
      settings.notice.length > 500) {
    return res.status(400).json({
      error:'Contact Number অথবা Notice সঠিক নয়।'
    });
  }

  if (!validSocialUrl(settings.whatsapp) ||
      !validSocialUrl(settings.telegram)) {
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
    res.json({ok:true,settings});
  } catch(e) {
    await client.query('ROLLBACK');
    console.error('Settings save error:',e);
    res.status(500).json({error:'Settings save failed'});
  } finally {
    client.release();
  }
});

/* CONFIG */
app.get('/api/config',async(req,res) => {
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
    console.error('Config error:',e);
    res.status(500).json({error:'Could not load config'});
  }
});

/* PUBLIC CATEGORIES */
/* শুধু Admin থেকে তৈরি করা Category দেখাবে */
app.get('/api/categories',async(req,res) => {
  try {
    const r = await pool.query(
      `SELECT id,name,game,active,sort_order,image,description
       FROM categories
       WHERE active=true AND is_custom=true
       ORDER BY sort_order ASC,name ASC`
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Categories error:',e);
    res.status(500).json({error:'Could not load categories'});
  }
});

/* ADMIN CATEGORY LIST */
app.get('/api/admin/categories',admin,async(req,res) => {
  try {
    const r = await pool.query(
      `SELECT c.*,
        (SELECT COUNT(*) FROM products p
         WHERE p.game=c.game AND p.category=c.name) AS package_count
       FROM categories c
       ORDER BY c.game,c.sort_order,c.name`
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Admin categories error:',e);
    res.status(500).json({error:'Could not load categories'});
  }
});

/* CREATE CATEGORY */
app.post('/api/admin/categories',admin,async(req,res) => {
  const body = req.body || {};

  const name = String(body.name || '').trim();
  const game = String(body.game || 'Free Fire').trim();
  const image = String(body.image || '').trim();
  const description = String(body.description || '').trim();
  const sortOrder = Number(body.sortOrder || 0);

  if (!validText(name,80) || !validText(game,80)) {
    return res.status(400).json({
      error:'Category Name এবং Game সঠিকভাবে দিন।'
    });
  }

  if (!Number.isInteger(sortOrder) ||
      description.length > 1000 ||
      !validImage(image)) {
    return res.status(400).json({
      error:'Category Image, Description অথবা Sort Order সঠিক নয়।'
    });
  }

  const id = String(body.id || (slug(game)+'-'+slug(name)));

  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(id)) {
    return res.status(400).json({error:'Category ID সঠিক নয়।'});
  }

  try {
    const r = await pool.query(
      `INSERT INTO categories(
        id,name,game,active,sort_order,image,description,is_custom
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,true)
      RETURNING *`,
      [
        id,name,game,body.active !== false,
        sortOrder,image,description
      ]
    );

    res.status(201).json(r.rows[0]);
  } catch(e) {
    if (e.code === '23505') {
      return res.status(409).json({
        error:'এই Category আগে থেকেই আছে।'
      });
    }
    console.error('Category create error:',e);
    res.status(500).json({error:'Category create failed'});
  }
});

/* UPDATE CATEGORY */
app.patch('/api/admin/categories/:id',admin,async(req,res) => {
  const body = req.body || {};

  const name = String(body.name || '').trim();
  const game = String(body.game || 'Free Fire').trim();
  const image = String(body.image || '').trim();
  const description = String(body.description || '').trim();
  const active = body.active !== false;
  const sortOrder = Number(body.sortOrder || 0);

  if (!validText(name,80) || !validText(game,80) ||
      !Number.isInteger(sortOrder) ||
      description.length > 1000 ||
      !validImage(image)) {
    return res.status(400).json({
      error:'Category তথ্য সঠিকভাবে দিন।'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const old = await client.query(
      'SELECT * FROM categories WHERE id=$1 FOR UPDATE',
      [req.params.id]
    );

    if (!old.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({error:'Category পাওয়া যায়নি।'});
    }

    const previous = old.rows[0];

    await client.query(
      `UPDATE products
       SET category=$1,game=$2
       WHERE category=$3 AND game=$4`,
      [name,game,previous.name,previous.game]
    );

    const updated = await client.query(
      `UPDATE categories
       SET name=$1,game=$2,active=$3,sort_order=$4,
           image=$5,description=$6
       WHERE id=$7 RETURNING *`,
      [
        name,game,active,sortOrder,
        image,description,req.params.id
      ]
    );

    await client.query('COMMIT');
    res.json(updated.rows[0]);
  } catch(e) {
    await client.query('ROLLBACK');

    if (e.code === '23505') {
      return res.status(409).json({
        error:'এই Category Name আগে থেকেই আছে।'
      });
    }

    console.error('Category update error:',e);
    res.status(500).json({error:'Category update failed'});
  } finally {
    client.release();
  }
});

/* DELETE CATEGORY */
app.delete('/api/admin/categories/:id',admin,async(req,res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const r = await client.query(
      'SELECT * FROM categories WHERE id=$1 FOR UPDATE',
      [req.params.id]
    );

    if (!r.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({error:'Category পাওয়া যায়নি।'});
    }

    const c = r.rows[0];

    if (!c.is_custom) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        error:'পুরোনো System Category Delete করা যাবে না।'
      });
    }

    const used = await client.query(
      'SELECT COUNT(*) FROM products WHERE game=$1 AND category=$2',
      [c.game,c.name]
    );

    if (Number(used.rows[0].count) > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error:'এই Category-তে Package আছে। আগে Package সরান।'
      });
    }

    await client.query('DELETE FROM categories WHERE id=$1',[req.params.id]);

    await client.query('COMMIT');
    res.json({ok:true});
  } catch(e) {
    await client.query('ROLLBACK');
    console.error('Category delete error:',e);
    res.status(500).json({error:'Category delete failed'});
  } finally {
    client.release();
  }
});

/* PUBLIC PRODUCTS */
app.get('/api/products',async(req,res) => {
  try {
    const r = await pool.query(
      `SELECT id,game,name,price,category,popular,
              image,description,active,sort_order
       FROM products
       WHERE active=true
       ORDER BY game,sort_order,price`
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Products error:',e);
    res.status(500).json({error:'Could not load products'});
  }
});

/* ADMIN PRODUCTS LIST */
app.get('/api/admin/products',admin,async(req,res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM products ORDER BY game,category,sort_order,price'
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Admin products error:',e);
    res.status(500).json({error:'Could not load products'});
  }
});

/* WALLET SETUP */
app.post('/api/wallet',async(req,res) => {
  const walletId = String(req.body.walletId || '').trim();
  const walletKey = String(req.body.walletKey || '');

  if (!validWalletId(walletId) ||
      walletKey.length < 32 ||
      walletKey.length > 200) {
    return res.status(400).json({
      error:'Wallet setup data invalid.'
    });
  }

  try {
    const keyHash = hashKey(walletKey);

    const existing = await pool.query(
      'SELECT key_hash FROM wallets WHERE wallet_id=$1',
      [walletId]
    );

    if (!existing.rowCount) {
      await pool.query(
        `INSERT INTO wallets(wallet_id,balance,key_hash)
         VALUES($1,0,$2)`,
        [walletId,keyHash]
      );
    } else if (!existing.rows[0].key_hash) {
      return res.status(409).json({
        error:'This old wallet needs administrator-assisted migration.'
      });
    } else if (existing.rows[0].key_hash !== keyHash) {
      return res.status(401).json({
        error:'Wallet authentication failed.'
      });
    }

    const r = await pool.query(
      'SELECT wallet_id,balance FROM wallets WHERE wallet_id=$1',
      [walletId]
    );

    res.json(r.rows[0]);
  } catch(e) {
    console.error('Wallet setup error:',e);
    res.status(500).json({error:'Wallet setup failed.'});
  }
});

/* WALLET BALANCE */
app.get('/api/wallet/:id',walletAuth,async(req,res) => {
  try {
    const r = await pool.query(
      'SELECT wallet_id,balance FROM wallets WHERE wallet_id=$1',
      [req.walletId]
    );
    res.json(r.rows[0]);
  } catch(e) {
    console.error('Wallet load error:',e);
    res.status(500).json({error:'Wallet load failed'});
  }
});

/* WALLET DEPOSIT */
app.post('/api/wallet/deposit',walletAuth,async(req,res) => {
  const amount = Number(req.body.amount);
  const method = String(req.body.method || '');
  const sender = String(req.body.senderNumber || '').trim();
  const trx = String(req.body.trxId || '').trim().toUpperCase();

  if (!Number.isInteger(amount) || amount < 10 || amount > 50000) {
    return res.status(400).json({
      error:'১০ থেকে ৫০,০০০ টাকার মধ্যে Amount দিন।'
    });
  }

  if (!['bKash','Nagad'].includes(method)) {
    return res.status(400).json({
      error:'bKash অথবা Nagad নির্বাচন করুন।'
    });
  }

  if (!/^01[3-9]\d{8}$/.test(sender)) {
    return res.status(400).json({error:'সঠিক Sender Number দিন।'});
  }

  if (!/^[A-Z0-9-]{5,40}$/.test(trx)) {
    return res.status(400).json({error:'সঠিক TrxID দিন।'});
  }

  try {
    const id = makeId('DP');

    await pool.query(
      `INSERT INTO deposits(id,wallet_id,amount,method,sender_number,trx_id)
       VALUES($1,$2,$3,$4,$5,$6)`,
      [id,req.walletId,amount,method,sender,trx]
    );

    res.status(201).json({ok:true,id,status:'Pending'});
  } catch(e) {
    if (e.code === '23505') {
      return res.status(409).json({
        error:'এই TrxID আগে জমা দেওয়া হয়েছে।'
      });
    }
    console.error('Deposit error:',e);
    res.status(500).json({error:'Deposit request জমা হয়নি।'});
  }
});

/* WALLET DEPOSIT HISTORY */
app.get('/api/wallet/:id/deposits',walletAuth,async(req,res) => {
  try {
    const r = await pool.query(
      `SELECT id,amount,method,status,created_at
       FROM deposits
       WHERE wallet_id=$1
       ORDER BY created_at DESC LIMIT 50`,
      [req.walletId]
    );
    res.json(r.rows);
  } catch(e) {
    console.error('History error:',e);
    res.status(500).json({error:'History load failed'});
  }
});

/* ADMIN LOGIN */
app.post('/api/admin/login',(req,res) => {
  const supplied = Buffer.from(String(req.body.password || ''));
  const expected = Buffer.from(String(process.env.ADMIN_PASSWORD || ''));

  if (supplied.length !== expected.length ||
      !crypto.timingSafeEqual(supplied,expected)) {
    return res.status(401).json({error:'ভুল Admin Password'});
  }

  res.json({ok:true});
});

/* ADMIN DEPOSITS */
app.get('/api/admin/deposits',admin,async(req,res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM deposits ORDER BY created_at DESC'
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Admin deposits error:',e);
    res.status(500).json({error:'Deposit list load failed'});
  }
});

app.patch('/api/admin/deposits/:id',admin,async(req,res) => {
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
      return res.status(409).json({
        error:'এই request আগে review হয়েছে।'
      });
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
    console.error('Deposit review error:',e);
    res.status(500).json({error:'Deposit review failed'});
  } finally {
    client.release();
  }
});

/* MANUAL PAYMENT ORDER */
app.post('/api/orders',async(req,res) => {
  const body = req.body || {};

  const game = String(body.game || '').trim();
  const productId = String(body.productId || '').trim();
  const product = String(body.product || '').trim();
  const playerId = String(body.playerId || '').trim();
  const playerName = String(body.playerName || '').trim();
  const paymentMethod = String(body.paymentMethod || '');
  const senderNumber = String(body.senderNumber || '').trim();
  const trxId = String(body.trxId || '').trim().toUpperCase();

  if (!game || !productId || !product || !playerId ||
      !paymentMethod || !senderNumber || !trxId) {
    return res.status(400).json({error:'সব তথ্য পূরণ করুন।'});
  }

  if (!/^[0-9]{6,20}$/.test(playerId)) {
    return res.status(400).json({error:'সঠিক Player ID দিন।'});
  }

  if (!['bKash','Nagad','Rocket'].includes(paymentMethod)) {
    return res.status(400).json({error:'Payment Method সঠিক নয়।'});
  }

  if (!/^01[3-9]\d{8}$/.test(senderNumber)) {
    return res.status(400).json({error:'সঠিক Sender Number দিন।'});
  }

  if (!/^[A-Z0-9-]{5,40}$/.test(trxId)) {
    return res.status(400).json({error:'সঠিক Transaction ID দিন।'});
  }

  try {
    const p = await pool.query(
      `SELECT game,name,price
       FROM products
       WHERE id=$1 AND active=true`,
      [productId]
    );

    if (!p.rowCount ||
        p.rows[0].game !== game ||
        p.rows[0].name !== product) {
      return res.status(400).json({
        error:'প্যাকেজটি পাওয়া যায়নি অথবা বর্তমানে বন্ধ আছে।'
      });
    }

    const id = makeId('AZ',5);

    await pool.query(
      `INSERT INTO orders(
        id,game,product,price,player_id,player_name,
        payment_method,sender_number,trx_id
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        id,game,product,p.rows[0].price,
        playerId,playerName,paymentMethod,senderNumber,trxId
      ]
    );

    res.status(201).json({orderId:id,status:'Pending'});
  } catch(e) {
    console.error('Order error:',e);
    res.status(500).json({error:'অর্ডার জমা হয়নি।'});
  }
});

/* WALLET PAYMENT ORDER */
app.post('/api/orders/wallet',walletAuth,async(req,res) => {
  const body = req.body || {};

  const productId = String(body.productId || '').trim();
  const playerId = String(body.playerId || '').trim();
  const playerName = String(body.playerName || '').trim();

  if (!productId || !/^[0-9]{6,20}$/.test(playerId)) {
    return res.status(400).json({
      error:'Product অথবা Player ID সঠিক নয়।'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const wallet = await client.query(
      'SELECT balance FROM wallets WHERE wallet_id=$1 FOR UPDATE',
      [req.walletId]
    );

    if (!wallet.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({error:'Wallet পাওয়া যায়নি।'});
    }

    const product = await client.query(
      `SELECT id,game,name,price
       FROM products
       WHERE id=$1 AND active=true`,
      [productId]
    );

    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error:'প্যাকেজটি পাওয়া যায়নি অথবা বর্তমানে বন্ধ আছে।'
      });
    }

    const p = product.rows[0];
    const balance = Number(wallet.rows[0].balance);

    if (balance < p.price) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error:'আপনার Wallet Balance পর্যাপ্ত নয়।',
        balance,
        required:p.price
      });
    }

    const id = makeId('AZ',5);

    await client.query(
      'UPDATE wallets SET balance=balance-$1 WHERE wallet_id=$2',
      [p.price,req.walletId]
    );

    await client.query(
      `INSERT INTO orders(
        id,game,product,price,player_id,player_name,
        payment_method,sender_number,trx_id,wallet_id
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        id,p.game,p.name,p.price,playerId,playerName,
        'Wallet','','',req.walletId
      ]
    );

    const updatedWallet = await client.query(
      'SELECT balance FROM wallets WHERE wallet_id=$1',
      [req.walletId]
    );

    await client.query('COMMIT');

    res.status(201).json({
      ok:true,
      orderId:id,
      status:'Pending',
      charged:p.price,
      balance:Number(updatedWallet.rows[0].balance)
    });
  } catch(e) {
    await client.query('ROLLBACK');
    console.error('Wallet order error:',e);
    res.status(500).json({
      error:'Wallet Order সম্পন্ন হয়নি। টাকা কাটা হলে Support-এ যোগাযোগ করুন।'
    });
  } finally {
    client.release();
  }
});

/* ADMIN ORDERS */
app.get('/api/admin/orders',admin,async(req,res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM orders ORDER BY created_at DESC'
    );
    res.json(r.rows);
  } catch(e) {
    console.error('Admin orders error:',e);
    res.status(500).json({error:'Could not load orders'});
  }
});

app.patch('/api/admin/orders/:id',admin,async(req,res) => {
  const status = req.body.status;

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
    console.error('Order update error:',e);
    res.status(500).json({error:'Update failed'});
  }
});

/* ADMIN CREATE OR UPDATE PACKAGE */
app.post('/api/admin/products',admin,async(req,res) => {
  const body = req.body || {};

  const id = String(body.id || '').trim();
  const game = String(body.game || '').trim();
  const name = String(body.name || '').trim();
  const category = String(body.category || 'Top-Up').trim();
  const price = Number(body.price);
  const popular = body.popular === true || body.popular === 'true';
  const image = String(body.image || '');
  const description = String(body.description || '').trim();
  const active = body.active !== false && body.active !== 'false';
  const sortOrder = Number(body.sortOrder || 0);

  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(id) ||
      !validText(game,80) ||
      !validText(name,120) ||
      !validText(category,80) ||
      !Number.isSafeInteger(price) ||
      price < 1 || price > 10000000 ||
      !Number.isInteger(sortOrder) ||
      description.length > 1000 ||
      !validImage(image)) {
    return res.status(400).json({
      error:'Package-এর সব তথ্য সঠিকভাবে দিন।'
    });
  }

  try {
    const r = await pool.query(
      `INSERT INTO products(
        id,game,name,price,category,popular,
        image,description,active,sort_order
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT(id) DO UPDATE SET
        game=EXCLUDED.game,
        name=EXCLUDED.name,
        price=EXCLUDED.price,
        category=EXCLUDED.category,
        popular=EXCLUDED.popular,
        image=EXCLUDED.image,
        description=EXCLUDED.description,
        active=EXCLUDED.active,
        sort_order=EXCLUDED.sort_order
      RETURNING *`,
      [
        id,game,name,price,category,popular,
        image,description,active,sortOrder
      ]
    );

    /*
      Category auto-create বন্ধ রাখা হয়েছে।
      Admin আগে Category তৈরি করবে।
      Package save করলে নতুন Category তৈরি হবে না।
    */

    res.json(r.rows[0]);
  } catch(e) {
    console.error('Product save error:',e);
    res.status(500).json({error:'Product save failed'});
  }
});

/* DELETE PACKAGE */
app.delete('/api/admin/products/:id',admin,async(req,res) => {
  try {
    const r = await pool.query(
      'DELETE FROM products WHERE id=$1 RETURNING id',
      [req.params.id]
    );

    if (!r.rowCount) {
      return res.status(404).json({error:'Package not found'});
    }

    res.json({ok:true});
  } catch(e) {
    console.error('Product delete error:',e);
    res.status(500).json({error:'Delete failed'});
  }
});

/* FRONTEND */
app.get('*',(req,res) => {
  res.sendFile(path.join(__dirname,'index.html'));
});

/* START SERVER */
init()
  .then(() => {
    app.listen(PORT,() => {
      console.log('AE TOP UP running on '+PORT);
    });
  })
  .catch(e => {
    console.error('Database initialization failed:',e);
    process.exit(1);
  });
