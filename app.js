let products = [], categories = [], selected = null;
let paymentMethod = 'bKash', walletMethod = 'bKash';
let adminKey = '', currentAdminTab = 'orders';
let siteSettings = {};

const $ = id => document.getElementById(id);
const money = n => '৳' + Number(n || 0).toLocaleString('en-US');

/* STATIC CATEGORY MAP */

const categoryMap = {
  diamond: {
    name: 'Diamond',
    grid: 'categoryDiamondGrid',
    icon: '💎'
  },
  likes: {
    name: 'Likes',
    grid: 'categoryLikesGrid',
    icon: '👍'
  },
  weekly: {
    name: 'Weekly / Monthly',
    grid: 'categoryWeeklyGrid',
    icon: '📅'
  },
  levelup: {
    name: 'Level Up Pass',
    grid: 'categoryLevelupGrid',
    icon: '🎟️'
  }
};

/* COMMON FUNCTIONS */

function toast(message) {
  const t = $('toast');
  if (!t) return;

  t.textContent = message;
  t.style.display = 'block';

  clearTimeout(window.toastTimer);

  window.toastTimer = setTimeout(() => {
    t.style.display = 'none';
  }, 3500);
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

function same(a, b) {
  return String(a ?? '').trim().toLowerCase() ===
         String(b ?? '').trim().toLowerCase();
}

function go(id, btn) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === id);
  });

  document.querySelectorAll('.bottom-nav button').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.page === id
    );
  });

  if (btn?.dataset.page) {
    btn.classList.add('active');
  }

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });

  if (id === 'admin' && adminKey) {
    loadAdmin(currentAdminTab);
  }

  if (id === 'wallet') {
    loadWallet();
  }
}

/* PRODUCT CARDS */

function productCards(list) {
  if (!list.length) {
    return '<p class="muted">এই ক্যাটাগরিতে কোনো প্যাকেজ নেই।</p>';
  }

  return list.map(p => `
    <article class="product">

      ${p.image
        ? `<img src="${esc(p.image)}"
            alt="${esc(p.name)}"
            style="width:100%;height:110px;object-fit:contain">`
        : '<span class="gem">💎</span>'}

      ${p.popular
        ? '<span class="popular">POPULAR</span>'
        : ''}

      <h3>${esc(p.name)}</h3>

      ${p.description
        ? `<p>${esc(p.description)}</p>`
        : ''}

      <p>${money(p.price)}</p>

      <button type="button"
        onclick="chooseProduct('${esc(p.id)}')">
        Buy Now
      </button>

    </article>
  `).join('');
}

function renderProducts(list) {
  const box = $('productGrid');

  if (box) {
    box.innerHTML = productCards(list);
  }
}

function categorySlug(value) {
  return String(value || 'category')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'category';
}

/* CATEGORY PACKAGE FILTER */

function getCategoryProducts(category) {
  return products.filter(p =>
    same(p.category, category.name) &&
    same(p.game, category.game)
  );
}

function getStaticCategoryProducts(key) {
  const category = categoryMap[key];

  if (!category) return [];

  return products.filter(p =>
    same(p.game, 'Free Fire') &&
    same(p.category, category.name)
  );
}

/* DYNAMIC CATEGORY PAGE */

function ensureCategoryPage(category) {
  const key = categorySlug(category.id);
  const pageId = 'dynamic-category-' + key;

  let page = $(pageId);

  if (!page) {
    page = document.createElement('section');

    page.className = 'page';
    page.id = pageId;

    page.innerHTML = `
      <div class="section-heading">

        <button type="button"
          onclick="go('home')">
          ← Back
        </button>

        <h2>${esc(category.name)}</h2>

        <p class="muted">
          ${esc(category.description || 'পছন্দের Package নির্বাচন করুন।')}
        </p>

      </div>

      <div class="product-grid"
        id="dynamic-grid-${key}">
      </div>
    `;

    const orderPage = $('order');

    if (orderPage?.parentNode) {
      orderPage.parentNode.insertBefore(page, orderPage);
    } else {
      document.body.appendChild(page);
    }
  }

  const heading = page.querySelector('h2');
  const description = page.querySelector('.muted');

  if (heading) {
    heading.textContent = category.name;
  }

  if (description) {
    description.textContent =
      category.description || 'পছন্দের Package নির্বাচন করুন।';
  }

  return {
    pageId,
    gridId: 'dynamic-grid-' + key
  };
}

/* STATIC CATEGORY PAGES */

function renderCategory(key) {
  const category = categoryMap[key];

  if (!category) return;

  const box = $(category.grid);

  if (!box) return;

  box.innerHTML = productCards(
    getStaticCategoryProducts(key)
  );
}

function openCategory(key) {
  if (!categoryMap[key]) return;

  renderCategory(key);

  go('category-' + key);
}

/* OPEN CUSTOM CATEGORY */

function openDynamicCategory(id) {
  const category = categories.find(c =>
    String(c.id) === String(id)
  );

  if (!category) {
    toast('Category পাওয়া যায়নি।');
    return;
  }

  const ui = ensureCategoryPage(category);
  const box = $(ui.gridId);

  if (box) {
    box.innerHTML = productCards(
      getCategoryProducts(category)
    );
  }

  go(ui.pageId);
}

/* EXPLORE CATEGORY CARDS */

function renderCategoryLinks() {
  const holder = $('dynamicCategoryLinks');

  if (!holder) return;

  const staticCards = Object.entries(categoryMap).map(([key, c]) => ({
    id: key,
    name: c.name,
    game: 'Free Fire',
    image: '',
    description: 'Free Fire Packages',
    icon: c.icon,
    type: 'static'
  }));

  const customCards = categories.map(c => ({
    ...c,
    type: 'custom'
  }));

  const allCards = [
    ...staticCards,
    ...customCards
  ];

  holder.innerHTML = allCards.map(c => {
    const image = c.image
      ? `<img src="${esc(c.image)}"
          alt="${esc(c.name)}"
          style="width:55px;height:55px;object-fit:contain">`
      : (c.icon || '🎮');

    const action = c.type === 'static'
      ? `openCategory('${esc(c.id)}')`
      : `openDynamicCategory('${esc(c.id)}')`;

    return `
      <article class="category-card">

        <div class="category-card-image">
          ${image}
        </div>

        <b>${esc(c.name)}</b>

        <small>${esc(c.game || 'Free Fire')}</small>

        <button type="button"
          onclick="${action}">
          Explore →
        </button>

      </article>
    `;
  }).join('');
}

/* RENDER ALL CATEGORIES */

function renderAllCategories() {
  Object.keys(categoryMap).forEach(key => {
    renderCategory(key);
  });

  categories.forEach(category => {
    const ui = ensureCategoryPage(category);
    const box = $(ui.gridId);

    if (box) {
      box.innerHTML = productCards(
        getCategoryProducts(category)
      );
    }
  });

  renderCategoryLinks();
}

/* LOAD PRODUCTS AND CATEGORIES */

async function loadProducts() {
  try {
    const [productResponse, categoryResponse] =
      await Promise.all([
        fetch('/api/products'),
        fetch('/api/categories')
      ]);

    if (!productResponse.ok) {
      throw Error('প্যাকেজ লোড করা যায়নি');
    }

    products = await productResponse.json();

    categories = categoryResponse.ok
      ? await categoryResponse.json()
      : [];

    if (!Array.isArray(categories)) {
      categories = [];
    }

    if (!Array.isArray(products)) {
      products = [];
    }

    const staticNames = Object.values(categoryMap)
      .map(c => c.name);

    renderProducts(products.filter(p =>
      same(p.game, 'Free Fire') &&
      !staticNames.some(name =>
        same(name, p.category)
      )
    ));

    renderAllCategories();

  } catch (e) {
    toast(e.message || 'প্যাকেজ লোড করা যায়নি');
  }
}

function filterGame(game) {
  renderProducts(
    products.filter(p => same(p.game, game))
  );

  $('games')?.scrollIntoView({
    behavior: 'smooth'
  });

  toast(game + ' packages');
}

/* SELECT PACKAGE */

function chooseProduct(id) {
  selected = products.find(p =>
    String(p.id) === String(id)
  );

  if (!selected) {
    toast('Package পাওয়া যায়নি।');
    return;
  }

  const selectedBox = $('selectedProduct');

  if (selectedBox) {
    selectedBox.innerHTML = `
      ${esc(selected.game)} · ${esc(selected.name)}
      <span>${money(selected.price)}</span>
    `;
  }

  updateWalletPaymentInfo();

  go('order');
}

/* PAYMENT METHODS */

function setMethod(el) {
  if (!el) return;

  document.querySelectorAll('.pay:not(.wallet-pay)')
    .forEach(x => x.classList.remove('active'));

  el.classList.add('active');

  paymentMethod = el.dataset.method || 'bKash';

  const manual = $('manualPaymentFields');

  if (manual) {
    manual.hidden = false;
  }

  const info = $('walletOrderInfo');

  if (info) {
    info.hidden = true;
  }
}

function selectWalletPayment() {
  paymentMethod = 'Wallet';

  document.querySelectorAll('.pay')
    .forEach(x => x.classList.remove('active'));

  $('walletOrderButton')?.classList.add('active');

  const manual = $('manualPaymentFields');

  if (manual) {
    manual.hidden = true;
  }

  const info = $('walletOrderInfo');

  if (info) {
    info.hidden = false;
  }

  updateWalletPaymentInfo();
}

/* WALLET PAYMENT UI */

function ensureWalletPaymentUI() {
  const existing = document.querySelector('.pay');

  if (!existing || $('walletOrderButton')) return;

  const button = document.createElement('button');

  button.type = 'button';
  button.id = 'walletOrderButton';
  button.className = 'pay wallet-pay';
  button.textContent = 'Wallet Balance';
  button.onclick = selectWalletPayment;

  existing.parentNode.appendChild(button);

  const info = document.createElement('div');

  info.id = 'walletOrderInfo';
  info.hidden = true;
  info.className = 'order-row';

  info.innerHTML = `
    <b>Wallet Payment</b>

    <p>
      Wallet Balance:
      <strong id="orderWalletBalance">লোড হচ্ছে...</strong>
    </p>

    <button type="button"
      onclick="go('wallet')">
      Add Balance
    </button>
  `;

  existing.parentNode.appendChild(info);

  const sender = $('senderNumber');
  const trx = $('trxId');

  if (sender && trx) {
    const parent = sender.closest('.form-group') ||
      sender.parentElement;

    const trxParent = trx.closest('.form-group') ||
      trx.parentElement;

    if (parent && trxParent) {
      let wrapper = $('manualPaymentFields');

      if (!wrapper) {
        wrapper = document.createElement('div');
        wrapper.id = 'manualPaymentFields';

        parent.parentNode.insertBefore(wrapper, parent);

        wrapper.appendChild(parent);
        wrapper.appendChild(trxParent);
      }
    }
  }
}

/* UPDATE WALLET PAYMENT INFO */

async function updateWalletPaymentInfo() {
  if (paymentMethod !== 'Wallet') return;

  try {
    const c = await walletSetup();

    const d = await walletFetch(
      '/api/wallet/' + encodeURIComponent(c.walletId)
    );

    const balance = $('orderWalletBalance');

    if (balance) {
      balance.textContent = money(d.balance);
    }

    if (selected && Number(d.balance) < Number(selected.price)) {
      toast('Wallet Balance পর্যাপ্ত নয়। আগে Wallet-এ টাকা যোগ করুন।');
    }

  } catch (e) {
    const balance = $('orderWalletBalance');

    if (balance) {
      balance.textContent = 'লোড করা যায়নি';
    }
  }
}

/* SUBMIT ORDER */

async function submitOrder() {
  if (!selected) {
    return toast('আগে একটি প্যাকেজ নির্বাচন করুন।');
  }

  const playerId = $('playerId')?.value.trim() || '';
  const playerName = $('playerName')?.value.trim() || '';

  if (!playerId) {
    return toast('Player ID দিন।');
  }

  const body = {
    productId: selected.id,
    game: selected.game,
    product: selected.name,
    playerId,
    playerName
  };

  try {
    let r, d;

    if (paymentMethod === 'Wallet') {
      const c = await walletSetup();

      r = await fetch('/api/orders/wallet', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'x-wallet-key': c.walletKey
        },

        body: JSON.stringify(body)
      });

      d = await r.json();

      if (!r.ok) {
        throw Error(d.error || 'Wallet Order জমা হয়নি');
      }

    } else {
      body.paymentMethod = paymentMethod;

      body.senderNumber =
        $('senderNumber')?.value.trim() || '';

      body.trxId =
        $('trxId')?.value.trim() || '';

      if (!body.senderNumber || !body.trxId) {
        return toast('Sender Number এবং TrxID দিন।');
      }

      r = await fetch('/api/orders', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify(body)
      });

      d = await r.json();

      if (!r.ok) {
        throw Error(d.error || 'অর্ডার জমা হয়নি');
      }
    }

    toast('অর্ডার হয়েছে! ID: ' + d.orderId);

    [
      'playerId',
      'playerName',
      'senderNumber',
      'trxId'
    ].forEach(id => {
      if ($(id)) {
        $(id).value = '';
      }
    });

    if (paymentMethod === 'Wallet') {
      await loadWallet();
    }

    selected = null;

    go('orders');

  } catch (e) {
    toast(e.message);
  }
}

/* WALLET */

function walletCredentials() {
  let id = localStorage.getItem('ae_wallet_id');
  let key = localStorage.getItem('ae_wallet_key');

  if (!id || !key) {
    const bytes = new Uint8Array(24);
    const keyBytes = new Uint8Array(32);

    crypto.getRandomValues(bytes);
    crypto.getRandomValues(keyBytes);

    id = 'AE' + Array.from(bytes).map(x =>
      x.toString(16).padStart(2, '0')
    ).join('').toUpperCase();

    key = Array.from(keyBytes).map(x =>
      x.toString(16).padStart(2, '0')
    ).join('');

    localStorage.setItem('ae_wallet_id', id);
    localStorage.setItem('ae_wallet_key', key);
  }

  return {
    walletId: id,
    walletKey: key
  };
}

async function walletSetup() {
  const c = walletCredentials();

  const r = await fetch('/api/wallet', {
    method: 'POST',

    headers: {
      'Content-Type': 'application/json'
    },

    body: JSON.stringify(c)
  });

  const d = await r.json();

  if (!r.ok) {
    throw Error(d.error || 'Wallet setup failed');
  }

  return c;
}

async function walletFetch(url, options = {}) {
  const c = walletCredentials();

  const headers = {
    'Content-Type': 'application/json',
    'x-wallet-key': c.walletKey,
    ...(options.headers || {})
  };

  const r = await fetch(url, {
    ...options,
    headers
  });

  const d = await r.json();

  if (!r.ok) {
    throw Error(d.error || 'Wallet request failed');
  }

  return d;
}

async function loadWallet() {
  try {
    const c = await walletSetup();

    const d = await walletFetch(
      '/api/wallet/' + encodeURIComponent(c.walletId)
    );

    if ($('walletId')) {
      $('walletId').textContent = d.wallet_id;
    }

    if ($('walletBalance')) {
      $('walletBalance').textContent = money(d.balance);
    }

    if ($('balance')) {
      $('balance').textContent =
        Number(d.balance).toLocaleString('en-US');
    }

    await loadDepositHistory();

  } catch (e) {
    toast(e.message);
  }
}

function setWalletMethod(el) {
  if (!el) return;

  document.querySelectorAll('.wallet-pay')
    .forEach(x => x.classList.remove('active'));

  el.classList.add('active');

  walletMethod = el.dataset.method || 'bKash';
}

async function submitDeposit() {
  const amount = Number($('depositAmount')?.value);

  const senderNumber =
    $('depositSender')?.value.trim() || '';

  const trxId =
    $('depositTrxId')?.value.trim() || '';

  if (!Number.isInteger(amount) || amount < 10 || amount > 50000) {
    return toast('১০ থেকে ৫০,০০০ টাকার মধ্যে Amount দিন।');
  }

  if (!senderNumber || !trxId) {
    return toast('সব তথ্য পূরণ করুন।');
  }

  try {
    const c = await walletSetup();

    const d = await walletFetch('/api/wallet/deposit', {
      method: 'POST',

      body: JSON.stringify({
        ...c,
        amount,
        method: walletMethod,
        senderNumber,
        trxId
      })
    });

    toast('Deposit Request জমা হয়েছে: ' + d.id);

    $('depositAmount').value = '';
    $('depositSender').value = '';
    $('depositTrxId').value = '';

    await loadDepositHistory();

  } catch (e) {
    toast(e.message);
  }
}

async function loadDepositHistory() {
  const c = walletCredentials();

  const list = await walletFetch(
    '/api/wallet/' +
    encodeURIComponent(c.walletId) +
    '/deposits'
  );

  if (!$('depositHistory')) return;

  $('depositHistory').innerHTML = list.length
    ? list.map(d => `
        <div class="order-row">

          <b>
            ${money(d.amount)} · ${esc(d.status)}
          </b>

          <br>

          ${esc(d.method)}

          <br>

          <small>
            ${new Date(d.created_at).toLocaleString()}
          </small>

          <br>

          <small>
            Request: ${esc(d.id)}
          </small>

        </div>
      `).join('')
    : 'No deposit history.';
}

/* ADMIN LOGIN */

async function adminLogin() {
  const password = $('adminPassword')?.value || '';

  try {
    const r = await fetch('/api/admin/login', {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({ password })
    });

    const d = await r.json();

    if (!r.ok) {
      throw Error(d.error || 'Login failed');
    }

    adminKey = password;

    if ($('adminLogin')) {
      $('adminLogin').hidden = true;
    }

    if ($('adminArea')) {
      $('adminArea').hidden = false;
    }

    addCategoryAdminTab();

    loadAdmin('orders');

  } catch (e) {
    toast(e.message);
  }
}

function addCategoryAdminTab() {
  const tabs = document.querySelector('.admin-tabs');

  if (!tabs ||
      tabs.querySelector('[data-admin-tab="categories"]')) {
    return;
  }

  const button = document.createElement('button');

  button.type = 'button';
  button.dataset.adminTab = 'categories';
  button.textContent = 'Categories';

  button.onclick = () => adminTab('categories', button);

  tabs.appendChild(button);
}

function adminTab(tab, el) {
  currentAdminTab = tab;

  document.querySelectorAll('.admin-tabs button')
    .forEach(b => b.classList.remove('active'));

  if (el) {
    el.classList.add('active');
  }

  loadAdmin(tab);
}

async function adminFetch(url, options = {}) {
  const r = await fetch(url, {
    ...options,

    headers: {
      'Content-Type': 'application/json',
      'x-admin-password': adminKey,
      ...(options.headers || {})
    }
  });

  const d = await r.json();

  if (!r.ok) {
    throw Error(d.error || 'Request failed');
  }

  return d;
}

/* ADMIN CONTENT */

async function loadAdmin(tab) {
  const box = $('adminContent');

  if (!box) return;

  try {
    if (tab === 'orders') {
      const orders = await adminFetch('/api/admin/orders');

      box.innerHTML = orders.length
        ? orders.map(o => `
            <div class="order-row">

              <b>
                ${esc(o.id)} · ${esc(o.product)}
              </b>

              ${esc(o.game)} | ${money(o.price)}
              <br>

              Player ID: ${esc(o.player_id)}
              <br>

              ${esc(o.payment_method)}
              · ${esc(o.sender_number || '')}
              · TrxID: ${esc(o.trx_id || '')}
              <br>

              <select onchange="updateOrder('${esc(o.id)}',this.value)">
                ${['Pending', 'Processing', 'Completed', 'Cancelled']
                  .map(s => `
                    <option ${o.status === s ? 'selected' : ''}>
                      ${s}
                    </option>
                  `).join('')}
              </select>

            </div>
          `).join('')
        : 'No orders yet.';

    } else if (tab === 'deposits') {
      const deposits = await adminFetch('/api/admin/deposits');

      box.innerHTML = deposits.length
        ? deposits.map(d => `
            <div class="order-row">

              <b>
                ${money(d.amount)} · ${esc(d.status)}
              </b>

              <br>
              Request: ${esc(d.id)}
              <br>
              Wallet: ${esc(d.wallet_id)}
              <br>
              Method: ${esc(d.method)}
              <br>
              Sender: ${esc(d.sender_number)}
              <br>
              TrxID: ${esc(d.trx_id)}
              <br>

              ${d.status === 'Pending' ? `
                <button onclick="reviewDeposit('${esc(d.id)}','Approved')">
                  Approve
                </button>

                <button onclick="reviewDeposit('${esc(d.id)}','Rejected')">
                  Reject
                </button>
              ` : 'Already reviewed'}

            </div>
          `).join('')
        : 'No deposit requests yet.';

    } else if (tab === 'settings') {
      await loadWebsiteSettings();

    } else if (tab === 'categories') {
      await loadAdminCategories();

    } else if (tab === 'products') {
      await loadAdminProducts();
    }

  } catch (e) {
    box.textContent = e.message;
    toast(e.message);
  }
}

/* CATEGORY MANAGEMENT */

async function loadAdminCategories() {
  const box = $('adminContent');

  const list = await adminFetch('/api/admin/categories');

  categories = list.filter(c =>
    c.is_custom === true ||
    c.is_custom === 1 ||
    c.is_custom === 'true'
  );

  box.innerHTML = `
    <h3>Category Management</h3>

    <p class="muted">
      নতুন Category তৈরি করলে সেটি Home Page-এর Explore অংশে দেখা যাবে।
    </p>

    <form class="admin-form" onsubmit="saveCategory(event)">

      <h3>Add New Category</h3>

      <input name="name"
        placeholder="Category name"
        required maxlength="80">

      <input name="game"
        placeholder="Game name"
        value="Free Fire"
        required maxlength="80">

      <input name="image"
        placeholder="Category Image URL (optional)">

      <input name="description"
        placeholder="Description (optional)"
        maxlength="1000">

      <button class="primary" type="submit">
        Add Category
      </button>

    </form>

    <h3>My Custom Categories (${categories.length})</h3>

    ${categories.length
      ? categories.map(c => `
          <div class="order-row">

            ${c.image ? `
              <img src="${esc(c.image)}"
                alt=""
                style="width:60px;height:60px;object-fit:contain">
            ` : ''}

            <b>${esc(c.name)}</b>
            · ${esc(c.game)}

            <p>${esc(c.description || '')}</p>

            <p>
              Packages:
              ${getCategoryProducts(c).length}
            </p>

            <button type="button"
              onclick="showCategoryPackageForm('${esc(c.id)}')">
              + Add Package
            </button>

            <button type="button"
              onclick="editCategory('${esc(c.id)}')">
              Edit
            </button>

            <button type="button"
              onclick="deleteCategory('${esc(c.id)}')">
              Delete
            </button>

            <div id="category-package-form-${esc(c.id)}"></div>

          </div>
        `).join('')
      : 'এখনো কোনো Custom Category তৈরি করা হয়নি।'}

  `;
}

/* CATEGORY PACKAGE FORM */

function showCategoryPackageForm(id) {
  const c = categories.find(x =>
    String(x.id) === String(id)
  );

  if (!c) return;

  const holder = $('category-package-form-' + id);

  if (!holder) return;

  if (holder.innerHTML.trim()) {
    holder.innerHTML = '';
    return;
  }

  holder.innerHTML = `
    <form class="admin-form"
      onsubmit="saveCategoryPackage(event,'${esc(c.id)}')">

      <h3>${esc(c.name)} - Add Package</h3>

      <input name="id"
        placeholder="Unique Package ID"
        required>

      <input name="name"
        placeholder="Package Name"
        required>

      <input name="price"
        type="number"
        min="1"
        placeholder="Price BDT"
        required>

      <input name="image"
        placeholder="Package Image URL (optional)">

      <textarea name="description"
        placeholder="Package Description"></textarea>

      <label>
        <input name="popular" type="checkbox">
        Popular
      </label>

      <label>
        <input name="active" type="checkbox" checked>
        Active
      </label>

      <button class="primary" type="submit">
        Save Package
      </button>

      <button type="button"
        onclick="document.getElementById('category-package-form-${esc(c.id)}').innerHTML=''">
        Cancel
      </button>

    </form>
  `;
}

/* SAVE PACKAGE INTO CATEGORY */

async function saveCategoryPackage(e, categoryId) {
  e.preventDefault();

  const c = categories.find(x =>
    String(x.id) === String(categoryId)
  );

  if (!c) {
    return toast('Category পাওয়া যায়নি।');
  }

  const f = new FormData(e.target);
  const p = Object.fromEntries(f.entries());

  p.game = c.game;
  p.category = c.name;
  p.price = Number(p.price);
  p.popular = f.has('popular');
  p.active = f.has('active');

  try {
    await adminFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(p)
    });

    toast(c.name + ' Category-তে Package যোগ হয়েছে।');

    await loadProducts();
    await loadAdminCategories();

  } catch (e) {
    toast(e.message);
  }
}

/* CREATE CATEGORY */

async function saveCategory(e) {
  e.preventDefault();

  const f = new FormData(e.target);
  const data = Object.fromEntries(f.entries());

  try {
    await adminFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(data)
    });

    toast('Category তৈরি হয়েছে।');

    await loadProducts();
    await loadAdminCategories();

  } catch (e) {
    toast(e.message);
  }
}

/* EDIT CATEGORY */

async function editCategory(id) {
  const category = categories.find(c =>
    String(c.id) === String(id)
  );

  if (!category) return;

  const name = prompt('Category name:', category.name);
  if (name === null) return;

  const game = prompt('Game name:', category.game);
  if (game === null) return;

  const image = prompt('Image URL:', category.image || '');
  if (image === null) return;

  const description = prompt(
    'Description:',
    category.description || ''
  );

  if (description === null) return;

  try {
    await adminFetch(
      '/api/admin/categories/' + encodeURIComponent(id),
      {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          game,
          image,
          description
        })
      }
    );

    toast('Category updated');

    await loadProducts();
    await loadAdminCategories();

  } catch (e) {
    toast(e.message);
  }
}

/* DELETE CATEGORY */

async function deleteCategory(id) {
  if (!confirm('এই Category মুছে ফেলবেন?')) return;

  try {
    await adminFetch(
      '/api/admin/categories/' + encodeURIComponent(id),
      {
        method: 'DELETE'
      }
    );

    toast('Category deleted');

    await loadProducts();
    await loadAdminCategories();

  } catch (e) {
    toast(e.message);
  }
}

/* ADMIN PACKAGE MANAGEMENT */

async function loadAdminProducts() {
  const box = $('adminContent');

  const [ps, categoryList] = await Promise.all([
    adminFetch('/api/admin/products'),
    adminFetch('/api/admin/categories')
  ]);

  categories = categoryList.filter(c =>
    c.is_custom === true ||
    c.is_custom === 1 ||
    c.is_custom === 'true'
  );

  window.adminProductList = ps;

  box.innerHTML = `
    <h3>Package Management</h3>

    <div class="admin-product-list">

      ${ps.map(p => `
        <div class="admin-product">

          ${p.image ? `
            <img src="${esc(p.image)}"
              alt=""
              style="width:55px;height:55px;object-fit:contain">
          ` : ''}

          <b>
            ${esc(p.name)} — ${money(p.price)}
          </b>

          <p>
            ${esc(p.game)}
            · ${esc(p.category || '')}
            · ${esc(p.id)}
          </p>

          <p>${esc(p.description || '')}</p>

          <p>
            ${p.active === false ? 'Inactive' : 'Active'}
            ${p.popular ? '· Popular' : ''}
          </p>

          <button onclick="editProduct('${esc(p.id)}')">
            Edit
          </button>

          <button onclick="deleteProduct('${esc(p.id)}')">
            Delete
          </button>

        </div>
      `).join('')}

    </div>

    <form class="admin-form" onsubmit="saveProduct(event)">

      <h3>Add / Update Package</h3>

      <input name="id"
        placeholder="Unique ID"
        required>

      <input name="game"
        placeholder="Game name"
        value="Free Fire"
        required>

      <input name="name"
        placeholder="Package name"
        required>

      <input name="price"
        type="number"
        min="1"
        placeholder="Price BDT"
        required>

      <label>Category</label>

      <select name="category" required>

        ${categories.map(c => `
          <option value="${esc(c.name)}">
            ${esc(c.name)} (${esc(c.game)})
          </option>
        `).join('')}

        ${Object.values(categoryMap).map(c => `
          <option value="${esc(c.name)}">
            ${esc(c.name)}
          </option>
        `).join('')}

      </select>

      <input name="image"
        placeholder="Package Image URL (optional)">

      <textarea name="description"
        placeholder="Package description"></textarea>

      <label>
        <input name="popular" type="checkbox">
        Popular
      </label>

      <label>
        <input name="active" type="checkbox" checked>
        Active
      </label>

      <button class="primary" type="submit">
        Save Package
      </button>

    </form>
  `;
}

/* EDIT PACKAGE */

async function editProduct(id) {
  const p = (window.adminProductList || []).find(x =>
    String(x.id) === String(id)
  );

  if (!p) return;

  const name = prompt('Package name:', p.name);
  if (name === null) return;

  const price = prompt('Price:', p.price);
  if (price === null) return;

  const game = prompt('Game:', p.game);
  if (game === null) return;

  const category = prompt('Category:', p.category);
  if (category === null) return;

  const image = prompt('Image URL:', p.image || '');
  if (image === null) return;

  const description = prompt(
    'Description:',
    p.description || ''
  );

  if (description === null) return;

  const popular = confirm(
    'এই Package Popular হিসেবে দেখাবেন?'
  );

  const active = confirm(
    'এই Package Active রাখবেন?'
  );

  try {
    await adminFetch('/api/admin/products', {
      method: 'POST',

      body: JSON.stringify({
        id: p.id,
        name,
        price: Number(price),
        game,
        category,
        image,
        description,
        popular,
        active
      })
    });

    toast('Package updated');

    await loadProducts();
    await loadAdminProducts();

  } catch (e) {
    toast(e.message);
  }
}

/* WEBSITE SETTINGS */

async function loadWebsiteSettings() {
  const box = $('adminContent');

  try {
    siteSettings = await adminFetch(
      '/api/admin/site-settings'
    );

    box.innerHTML = `
      <div class="website-settings">

        <h3>Website Settings</h3>

        <p class="muted">
          এখান থেকে Website-এর নাম, ছবি ও যোগাযোগের তথ্য পরিবর্তন করতে পারবে।
        </p>

        <form id="websiteSettingsForm"
          class="admin-form"
          onsubmit="saveWebsiteSettings(event)">

          <label>Website Name</label>
          <input id="settingSiteName"
            maxlength="60"
            required>

          <label>Contact Number</label>
          <input id="settingContact"
            maxlength="25">

          <label>WhatsApp Link</label>
          <input id="settingWhatsapp"
            type="url">

          <label>Telegram Link</label>
          <input id="settingTelegram"
            type="url">

          <label>Homepage Notice</label>
          <textarea id="settingNotice"
            maxlength="500"
            rows="3"></textarea>

          <div class="setting-image">

            <h4>Website Logo</h4>

            <img id="logoPreview"
              class="setting-preview"
              alt="Logo Preview"
              hidden>

            <input id="logoUpload"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onchange="previewSettingImage('logoUpload','logoPreview','logoData')">

            <button type="button"
              onclick="clearSettingImage('logoData','logoPreview','logoUpload')">
              Remove Logo
            </button>

          </div>

          <div class="setting-image">

            <h4>Homepage Banner</h4>

            <img id="bannerPreview"
              class="setting-preview"
              alt="Banner Preview"
              hidden>

            <input id="bannerUpload"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onchange="previewSettingImage('bannerUpload','bannerPreview','bannerData')">

            <button type="button"
              onclick="clearSettingImage('bannerData','bannerPreview','bannerUpload')">
              Remove Banner
            </button>

          </div>

          <div class="setting-image">

            <h4>Background Image</h4>

            <img id="backgroundPreview"
              class="setting-preview"
              alt="Background Preview"
              hidden>

            <input id="backgroundUpload"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onchange="previewSettingImage('backgroundUpload','backgroundPreview','backgroundData')">

            <button type="button"
              onclick="clearSettingImage('backgroundData','backgroundPreview','backgroundUpload')">
              Remove Background
            </button>

          </div>

          <p class="muted">
            প্রতিটি ছবির সর্বোচ্চ সাইজ ৭০০ KB।
          </p>

          <button type="submit" class="primary">
            Save Website Settings
          </button>

        </form>

      </div>
    `;

    $('settingSiteName').value =
      siteSettings.siteName || '';

    $('settingContact').value =
      siteSettings.contactNumber || '';

    $('settingWhatsapp').value =
      siteSettings.whatsapp || '';

    $('settingTelegram').value =
      siteSettings.telegram || '';

    $('settingNotice').value =
      siteSettings.notice || '';

    showSettingPreview(
      'logoPreview',
      siteSettings.logoData
    );

    showSettingPreview(
      'bannerPreview',
      siteSettings.bannerData
    );

    showSettingPreview(
      'backgroundPreview',
      siteSettings.backgroundData
    );

  } catch (e) {
    box.innerHTML =
      'Settings load failed: ' + esc(e.message);

    toast(e.message);
  }
}

function showSettingPreview(id, data) {
  const img = $(id);

  if (!img) return;

  if (data) {
    img.src = data;
    img.hidden = false;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
  }
}

function previewSettingImage(inputId, previewId, key) {
  const input = $(inputId);
  const file = input?.files?.[0];

  if (!file) return;

  const allowed = [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif'
  ];

  if (!allowed.includes(file.type)) {
    toast('শুধু JPG, PNG, WEBP অথবা GIF ছবি দিন।');
    input.value = '';
    return;
  }

  if (file.size > 700 * 1024) {
    toast('ছবির সাইজ ৭০০ KB-এর বেশি হতে পারবে না।');
    input.value = '';
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    siteSettings[key] = reader.result;

    showSettingPreview(
      previewId,
      reader.result
    );

    toast('ছবি নির্বাচন করা হয়েছে। Save Settings চাপতে হবে।');
  };

  reader.onerror = () => {
    toast('ছবি পড়া যায়নি। আবার চেষ্টা করুন।');
  };

  reader.readAsDataURL(file);
}

function clearSettingImage(key, previewId, inputId) {
  siteSettings[key] = '';

  const input = $(inputId);

  if (input) {
    input.value = '';
  }

  showSettingPreview(previewId, '');

  toast('ছবি Remove করা হয়েছে। Save Settings চাপতে হবে।');
}

async function saveWebsiteSettings(e) {
  e.preventDefault();

  const settings = {
    siteName: $('settingSiteName').value.trim(),
    contactNumber: $('settingContact').value.trim(),
    whatsapp: $('settingWhatsapp').value.trim(),
    telegram: $('settingTelegram').value.trim(),
    notice: $('settingNotice').value.trim(),

    logoData: siteSettings.logoData || '',
    bannerData: siteSettings.bannerData || '',
    backgroundData: siteSettings.backgroundData || ''
  };

  try {
    const d = await adminFetch(
      '/api/admin/site-settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings)
      }
    );

    siteSettings = d.settings || settings;

    toast('Website Settings সফলভাবে Save হয়েছে।');

    await loadWebsiteSettings();
    await applyWebsiteSettings();

  } catch (e) {
    toast(e.message);
  }
}

/* APPLY PUBLIC SETTINGS */

async function applyWebsiteSettings() {
  try {
    const r = await fetch('/api/site-settings');

    if (!r.ok) {
      throw Error();
    }

    const s = await r.json();

    if (s.siteName) {
      document.title = s.siteName + ' | Gaming Store';

      const brand = document.querySelector('.brand');
      const name = brand?.querySelector('span:last-child');

      if (name) {
        name.innerHTML =
          `${esc(s.siteName)}<small>GAMING STORE</small>`;
      }
    }

    if (s.logoData) {
      const brandmark = document.querySelector('.brandmark');

      if (brandmark) {
        brandmark.innerHTML = `
          <img src="${esc(s.logoData)}"
            alt="Logo"
            style="width:100%;height:100%;object-fit:contain">
        `;
      }
    }

    if (s.backgroundData) {
      document.body.style.backgroundImage =
        `linear-gradient(rgba(8,11,32,.88),rgba(8,11,32,.94)),url("${s.backgroundData}")`;

      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundAttachment = 'fixed';

    } else {
      document.body.style.backgroundImage = '';
    }

    const banner = $('websiteBanner');

    if (banner) {
      if (s.bannerData) {
        banner.src = s.bannerData;
        banner.hidden = false;
      } else {
        banner.hidden = true;
      }
    }

    const notice = $('websiteNotice');

    if (notice) {
      notice.textContent = s.notice || '';
      notice.hidden = !s.notice;
    }

    const whatsapp = $('whatsappLink');
    const telegram = $('telegramLink');

    if (whatsapp && s.whatsapp) {
      whatsapp.href = s.whatsapp;
    }

    if (telegram && s.telegram) {
      telegram.href = s.telegram;
    }

  } catch (e) {
    console.log(
      'Website settings could not be applied:',
      e
    );
  }
}

/* ADMIN ACTIONS */

async function reviewDeposit(id, status) {
  if (!confirm(
    status === 'Approved'
      ? 'পেমেন্ট যাচাই করেছেন? Approve করলে Wallet-এ টাকা যোগ হবে।'
      : 'এই Deposit Request Reject করবেন?'
  )) {
    return;
  }

  try {
    await adminFetch(
      '/api/admin/deposits/' + encodeURIComponent(id),
      {
        method: 'PATCH',
        body: JSON.stringify({ status })
      }
    );

    toast(
      status === 'Approved'
        ? 'Deposit Approved'
        : 'Deposit Rejected'
    );

    loadAdmin('deposits');

  } catch (e) {
    toast(e.message);
  }
}

async function updateOrder(id, status) {
  try {
    await adminFetch(
      '/api/admin/orders/' + encodeURIComponent(id),
      {
        method: 'PATCH',
        body: JSON.stringify({ status })
      }
    );

    toast('Order updated');

  } catch (e) {
    toast(e.message);
  }
}

/* SAVE PACKAGE */

async function saveProduct(e) {
  e.preventDefault();

  const f = new FormData(e.target);
  const p = Object.fromEntries(f.entries());

  p.price = Number(p.price);
  p.popular = f.has('popular');
  p.active = f.has('active');

  try {
    await adminFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(p)
    });

    toast('Package saved');

    await loadProducts();
    await loadAdminProducts();

  } catch (e) {
    toast(e.message);
  }
}

/* DELETE PACKAGE */

async function deleteProduct(id) {
  if (!confirm('এই প্যাকেজটি মুছে ফেলবেন?')) {
    return;
  }

  try {
    await adminFetch(
      '/api/admin/products/' + encodeURIComponent(id),
      {
        method: 'DELETE'
      }
    );

    toast('Deleted');

    await loadProducts();
    await loadAdminProducts();

  } catch (e) {
    toast(e.message);
  }
}

/* START WEBSITE */

ensureWalletPaymentUI();

fetch('/api/config')
  .then(r => r.json())
  .then(c => {
    if (c.telegram && $('telegramLink')) {
      $('telegramLink').href = c.telegram;
    }

    if (c.whatsapp && $('whatsappLink')) {
      $('whatsappLink').href = c.whatsapp;
    }
  })
  .catch(() => {});

loadProducts();
applyWebsiteSettings();
