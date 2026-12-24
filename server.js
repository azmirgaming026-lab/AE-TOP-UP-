const express = require('express');
const helmet = require('helmet');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost')
        ? false
        : { rejectUnauthorized: false }
    })
  : null;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '30kb' }));

// Serve website files from the same folder as server.js
app.use(express.static(__dirname));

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

let memoryProducts = [...seedProducts];
let memoryOrders = [];

async function init() {
  if (!pool) return;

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
  `);

  const result = await pool.query('SELECT COUNT(*) FROM products');

  if (Number(result.rows[0].count) === 0) {
    for (const p of seedProducts) {
      await pool.query(
        `INSERT INTO products
        (id, game, name, price, category, popular)
        VALUES ($1,$2,$3,$4,$5,$6)`,
        [p.id,p.game,p.name,p.price,p.category,p.popular]
      );
    }
  }
}

const q = async (sql, args = []) =>
  pool ? (await pool.query(sql, args)).rows : null;

// Health check
app.get('/api/health', (req, res) => {
  res.json({ok:true, service:'AE TOP UP'});
});

// Configuration
app.get('/api/config', (req, res) => {
  res.json({
    telegram: process.env.TELEGRAM_URL || '',
    whatsapp: process.env.WHATSAPP_URL || ''
  });
});

// Products
app.get('/api/products', async (req, res) => {
  try {
    const rows = await q('SELECT * FROM products ORDER BY game, price');
    res.json(rows || memoryProducts);
  } catch (e) {
    res.status(500).json({error:'Could not load products'});
  }
});

// Orders
app.post('/api/orders', async (req, res) => {
  const {
    game, product, price, playerId, playerName,
    paymentMethod, senderNumber, trxId
  } = req.body || {};

  if (!game || !product || !playerId || !paymentMethod ||
      !senderNumber || !trxId) {
    return res.status(400).json({error:'সব তথ্য পূরণ করুন।'});
  }

  if (!/^[0-9]{6,20}$/.test(String(playerId).trim())) {
    return res.status(400).json({error:'সঠিক Player ID দিন।'});
  }

  if (String(trxId).trim().length < 5) {
    return res.status(400).json({error:'সঠিক Transaction ID দিন।'});
  }

  try {
    const id = 'AZ' + Date.now().toString().slice(-8);

    const row = {
      id, game, product,
      price:Number(price) || 0,
      player_id:String(playerId),
      player_name:playerName || '',
      payment_method:paymentMethod,
      sender_number:senderNumber,
      trx_id:trxId,
      status:'Pending'
    };

    if (pool) {
      await pool.query(
        `INSERT INTO orders
        (id,game,product,price,player_id,player_name,
        payment_method,sender_number,trx_id,status)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [row.id,row.game,row.product,row.price,row.player_id,
         row.player_name,row.payment_method,row.sender_number,
         row.trx_id,row.status]
      );
    } else {
      memoryOrders.unshift(row);
    }

    res.status(201).json({
      message:'অর্ডার গ্রহণ করা হয়েছে।',
      orderId:id,
      status:'Pending'
    });

  } catch (e) {
    res.status(500).json({error:'অর্ডার জমা হয়নি। আবার চেষ্টা করুন।'});
  }
});

// Admin authentication
function admin(req, res, next) {
  const token = req.headers['x-admin-password'];

  if (!process.env.ADMIN_PASSWORD ||
      token !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({error:'Admin login failed'});
  }

  next();
}

app.post('/api/admin/login', (req, res) => {
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(503).json({
      error:'Render Environment-এ ADMIN_PASSWORD সেট করুন।'
    });
  }

  if (req.body.password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({error:'ভুল পাসওয়ার্ড'});
  }

  res.json({ok:true});
});

// Admin orders
app.get('/api/admin/orders', admin, async (req, res) => {
  try {
    res.json(await q('SELECT * FROM orders ORDER BY created_at DESC') || memoryOrders);
  } catch (e) {
    res.status(500).json({error:'Could not load orders'});
  }
});

// Update order
app.patch('/api/admin/orders/:id', admin, async (req, res) => {
  const {status} = req.body;

  if (!['Pending','Processing','Completed','Cancelled'].includes(status)) {
    return res.status(400).json({error:'Invalid status'});
  }

  try {
    if (pool) {
      const r = await pool.query(
        'UPDATE orders SET status=$1 WHERE id=$2 RETURNING *',
        [status,req.params.id]
      );

      if (!r.rowCount) {
        return res.status(404).json({error:'Order not found'});
      }

      return res.json(r.rows[0]);
    }

    const order = memoryOrders.find(x => x.id === req.params.id);

    if (!order) {
      return res.status(404).json({error:'Order not found'});
    }

    order.status = status;
    res.json(order);

  } catch (e) {
    res.status(500).json({error:'Update failed'});
  }
});

// Add or update product
app.post('/api/admin/products', admin, async (req, res) => {
  const {
    id, game, name, price,
    category = 'Top-Up',
    popular = false
  } = req.body;

  if (!id || !game || !name ||
      !Number.isFinite(Number(price)) || Number(price) < 1) {
    return res.status(400).json({error:'সব তথ্য সঠিকভাবে দিন'});
  }

  try {
    const p = {
      id:String(id),
      game:String(game),
      name:String(name),
      price:Number(price),
      category:String(category),
      popular:Boolean(popular)
    };

    if (pool) {
      await pool.query(
        `INSERT INTO products
        (id,game,name,price,category,popular)
        VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT(id) DO UPDATE SET
        game=$2,name=$3,price=$4,category=$5,popular=$6`,
        [p.id,p.game,p.name,p.price,p.category,p.popular]
      );
    } else {
      memoryProducts = memoryProducts.filter(x => x.id !== p.id);
      memoryProducts.push(p);
    }

    res.json(p);

  } catch (e) {
    res.status(500).json({error:'Product save failed'});
  }
});

// Delete product
app.delete('/api/admin/products/:id', admin, async (req, res) => {
  try {
    if (pool) {
      await pool.query('DELETE FROM products WHERE id=$1',[req.params.id]);
    } else {
      memoryProducts = memoryProducts.filter(x => x.id !== req.params.id);
    }

    res.json({ok:true});

  } catch (e) {
    res.status(500).json({error:'Delete failed'});
  }
});

// Website homepage
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start server
init()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`AE TOP UP running on ${PORT}`);
    });
  })
  .catch(e => {
    console.error('Database initialization failed:', e);
    process.exit(1);
  });
