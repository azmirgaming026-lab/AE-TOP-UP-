let products = [];
let selected = null;
let paymentMethod = 'bKash';
let walletMethod = 'bKash';
let adminKey = '';
let currentAdminTab = 'orders';

const $ = id => document.getElementById(id);
const money = n => '৳' + Number(n || 0).toLocaleString('en-US');

function toast(message) {
  const t = $('toast');
  if (!t) return;
  t.textContent = message;
  t.style.display = 'block';
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => t.style.display = 'none', 3500);
}

function go(id, btn) {
  document.querySelectorAll('.page').forEach(p =>
    p.classList.toggle('active', p.id === id)
  );

  document.querySelectorAll('.bottom-nav button').forEach(b =>
    b.classList.toggle('active', b.dataset.page === id)
  );

  if (btn && btn.dataset.page) btn.classList.add('active');

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (id === 'admin' && adminKey) loadAdmin(currentAdminTab);
  if (id === 'wallet') loadWallet();
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

async function loadProducts() {
  try {
    const r = await fetch('/api/products');
    if (!r.ok) throw Error('Packages unavailable');
    products = await r.json();
    renderProducts(products.filter(p => p.game === 'Free Fire'));
  } catch (e) {
    toast('প্যাকেজ লোড করা যায়নি');
  }
}

function renderProducts(list) {
  $('productGrid').innerHTML = list.map(p => `
    <article class="product">
      <span class="gem">💎</span>
      ${p.popular ? '<span class="popular">POPULAR</span>' : ''}
      <h3>${esc(p.name)}</h3>
      <p>${money(p.price)}</p>
      <button onclick="chooseProduct('${esc(p.id)}')">Buy Now</button>
    </article>
  `).join('') || '<p class="muted">এই গেমের প্যাকেজ পাওয়া যায়নি।</p>';
}

function filterGame(game) {
  renderProducts(products.filter(p => p.game === game));
  $('games').scrollIntoView({ behavior: 'smooth' });
  toast(game + ' packages');
}

function chooseProduct(id) {
  selected = products.find(p => p.id === id);
  if (!selected) return;

  $('selectedProduct').innerHTML = `
    ${esc(selected.game)} · ${esc(selected.name)}
    <span>${money(selected.price)}</span>
  `;

  go('order');
}

function setMethod(el) {
  document.querySelectorAll('#order .pay').forEach(x =>
    x.classList.remove('active')
  );

  el.classList.add('active');
  paymentMethod = el.dataset.method;
}

function setWalletMethod(el) {
  document.querySelectorAll('.wallet-pay').forEach(x =>
    x.classList.remove('active')
  );

  el.classList.add('active');
  walletMethod = el.dataset.method;
}

async function submitOrder() {
  if (!selected) return toast('আগে একটি প্যাকেজ নির্বাচন করুন।');

  const body = {
    game: selected.game,
    product: selected.name,
    price: selected.price,
    playerId: $('playerId').value.trim(),
    playerName: $('playerName').value.trim(),
    paymentMethod,
    senderNumber: $('senderNumber').value.trim(),
    trxId: $('trxId').value.trim()
  };

  if (!body.playerId || !body.senderNumber || !body.trxId) {
    return toast('সব প্রয়োজনীয় তথ্য পূরণ করুন।');
  }

  try {
    const r = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const d = await r.json();
    if (!r.ok) throw Error(d.error || 'অর্ডার জমা হয়নি');

    toast('অর্ডার জমা হয়েছে! ID: ' + d.orderId);

    $('playerId').value = '';
    $('playerName').value = '';
    $('senderNumber').value = '';
    $('trxId').value = '';

    go('orders');
  } catch (e) {
    toast(e.message);
  }
}

/*
  Wallet authentication:
  A random secret is stored in this browser and sent to the server.
  Wallet ID alone must never authorize access to a wallet.
*/

function getWalletKey() {
  let key = localStorage.getItem('ae_wallet_key');

  if (!key) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    key = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('ae_wallet_key', key);
  }

  return key;
}

async function walletFetch(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'x-wallet-key': getWalletKey(),
    ...options.headers
  };

  const r = await fetch(url, { ...options, headers });
  const d = await r.json();

  if (!r.ok) throw Error(d.error || 'Wallet request failed');
  return d;
}

async function loadWallet() {
  try {
    const d = await walletFetch('/api/wallet');

    if ($('balance')) $('balance').textContent = money(d.balance);
    if ($('walletBalance')) $('walletBalance').textContent = money(d.balance);

    const history = await walletFetch('/api/wallet/deposits');

    $('depositHistory').innerHTML = history.length
      ? history.map(item => `
          <div class="order-row">
            <b>${money(item.amount)}</b>
            <p>${esc(item.method)} · ${esc(item.status)}</p>
            <small>TrxID: ${esc(item.trx_id)}</small>
          </div>
        `).join('')
      : 'No deposit history.';
  } catch (e) {
    if ($('depositHistory')) $('depositHistory').textContent = e.message;
  }
}

async function submitDeposit() {
  const amount = Number($('depositAmount').value);
  const senderNumber = $('depositSender').value.trim();
  const trxId = $('depositTrxId').value.trim();

  if (!Number.isInteger(amount) || amount < 10) {
    return toast('কমপক্ষে ৳10 জমা দিন।');
  }

  if (!senderNumber || !trxId) {
    return toast('Sender Number ও TrxID দিন।');
  }

  try {
    const d = await walletFetch('/api/wallet/deposit', {
      method: 'POST',
      body: JSON.stringify({
        amount,
        method: walletMethod,
        senderNumber,
        trxId
      })
    });

    toast(d.message || 'Deposit request submitted');

    $('depositAmount').value = '';
    $('depositSender').value = '';
    $('depositTrxId').value = '';

    loadWallet();
  } catch (e) {
    toast(e.message);
  }
}

async function adminLogin() {
  const password = $('adminPassword').value;

  try {
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });

    const d = await r.json();
    if (!r.ok) throw Error(d.error || 'Login failed');

    adminKey = password;
    $('adminLogin').hidden = true;
    $('adminArea').hidden = false;

    loadAdmin('orders');
  } catch (e) {
    toast(e.message);
  }
}

function adminTab(tab, el) {
  currentAdminTab = tab;

  document.querySelectorAll('.admin-tabs button').forEach(b =>
    b.classList.remove('active')
  );

  if (el) el.classList.add('active');

  loadAdmin(tab);
}

async function adminFetch(url, options = {}) {
  const r = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-password': adminKey,
      ...options.headers
    }
  });

  const d = await r.json();
  if (!r.ok) throw Error(d.error || 'Request failed');

  return d;
}

async function loadAdmin(tab) {
  const box = $('adminContent');
  if (!box) return;

  try {
    if (tab === 'orders') {
      const orders = await adminFetch('/api/admin/orders');

      box.innerHTML = orders.length
        ? orders.map(o => `
          <div class="order-row">
            <b>${esc(o.id)} · ${esc(o.product)}</b>
            <p>${esc(o.game)} | ${money(o.price)}</p>
            <p>Player ID: ${esc(o.player_id)}</p>
            <p>${esc(o.payment_method)} · ${esc(o.sender_number)}</p>
            <p>TrxID: ${esc(o.trx_id)}</p>
            <select onchange="updateOrder('${esc(o.id)}',this.value)">
              ${['Pending','Processing','Completed','Cancelled'].map(s =>
                `<option ${o.status === s ? 'selected' : ''}>${s}</option>`
              ).join('')}
            </select>
          </div>
        `).join('')
        : 'No orders yet.';

    } else if (tab === 'deposits') {
      const deposits = await adminFetch('/api/admin/deposits');

      box.innerHTML = deposits.length
        ? deposits.map(d => `
          <div class="order-row">
            <b>Deposit: ${money(d.amount)}</b>
            <p>Method: ${esc(d.method)}</p>
            <p>Sender: ${esc(d.sender_number)}</p>
            <p>TrxID: ${esc(d.trx_id)}</p>
            <p>Status: ${esc(d.status)}</p>
            ${d.status === 'Pending' ? `
              <button onclick="reviewDeposit('${esc(d.id)}','Approved')">Approve</button>
              <button onclick="reviewDeposit('${esc(d.id)}','Rejected')">Reject</button>
            ` : ''}
          </div>
        `).join('')
        : 'No deposit requests.';

    } else {
      const ps = await (await fetch('/api/products')).json();

      box.innerHTML = '<h3>Product list</h3>' +
        ps.map(p => `
          <div class="admin-product">
            <button onclick="deleteProduct('${esc(p.id)}')">Delete</button>
            <b>${esc(p.name)} — ${money(p.price)}</b>
            ${esc(p.game)} · ${esc(p.id)}
          </div>
        `).join('') +
        `
        <form class="admin-form" onsubmit="saveProduct(event)">
          <h3>Add / Update Package</h3>
          <input name="id" placeholder="Unique ID e.g. ff-310" required>
          <input name="game" placeholder="Game name" required>
          <input name="name" placeholder="Package name" required>
          <input name="price" type="number" min="1" placeholder="Price BDT" required>
          <input name="category" placeholder="Category">
          <label><input name="popular" type="checkbox"> Popular</label>
          <button class="primary">Save Package</button>
        </form>
        `;
    }
  } catch (e) {
    box.textContent = e.message;
    toast(e.message);
  }
}

async function reviewDeposit(id, status) {
  const action = status === 'Approved'
    ? 'এই পেমেন্ট যাচাই করে অনুমোদন করবেন?'
    : 'এই ডিপোজিট বাতিল করবেন?';

  if (!confirm(action)) return;

  try {
    await adminFetch('/api/admin/deposits/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });

    toast('Deposit updated');
    loadAdmin('deposits');
  } catch (e) {
    toast(e.message);
  }
}

async function updateOrder(id, status) {
  try {
    await adminFetch('/api/admin/orders/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });

    toast('Order updated');
  } catch (e) {
    toast(e.message);
  }
}

async function saveProduct(e) {
  e.preventDefault();

  const f = new FormData(e.target);
  const p = Object.fromEntries(f.entries());

  p.price = Number(p.price);
  p.popular = f.has('popular');

  try {
    await adminFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(p)
    });

    toast('Package saved');
    loadAdmin('products');
    loadProducts();
  } catch (e) {
    toast(e.message);
  }
}

async function deleteProduct(id) {
  if (!confirm('এই প্যাকেজটি মুছে ফেলবেন?')) return;

  try {
    await adminFetch('/api/admin/products/' + encodeURIComponent(id), {
      method: 'DELETE'
    });

    toast('Deleted');
    loadAdmin('products');
    loadProducts();
  } catch (e) {
    toast(e.message);
  }
}

fetch('/api/config')
  .then(r => r.json())
  .then(c => {
    if (c.telegram) $('telegramLink').href = c.telegram;
    if (c.whatsapp) $('whatsappLink').href = c.whatsapp;
  })
  .catch(() => {});

loadProducts();
