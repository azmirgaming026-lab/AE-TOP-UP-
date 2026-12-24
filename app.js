let products=[], selected=null, paymentMethod='bKash', walletMethod='bKash', adminKey='', currentAdminTab='orders';
let siteSettings={};

const $=id=>document.getElementById(id);
const money=n=>'৳'+Number(n||0).toLocaleString('en-US');

const categoryMap={
  diamond:{name:'Diamond',grid:'categoryDiamondGrid'},
  likes:{name:'Likes',grid:'categoryLikesGrid'},
  levelup:{name:'Level Up Pass',grid:'categoryLevelupGrid'},
  weekly:{name:'Weekly / Monthly',grid:'categoryWeeklyGrid'}
};

function toast(s){
  const t=$('toast');
  if(!t)return;
  t.textContent=s;
  t.style.display='block';
  clearTimeout(window.toastTimer);
  window.toastTimer=setTimeout(()=>t.style.display='none',3500);
}

function go(id,btn){
  document.querySelectorAll('.page').forEach(p=>
    p.classList.toggle('active',p.id===id)
  );

  document.querySelectorAll('.bottom-nav button').forEach(b=>
    b.classList.toggle('active',b.dataset.page===id)
  );

  if(btn&&btn.dataset.page)btn.classList.add('active');

  window.scrollTo({top:0,behavior:'smooth'});

  if(id==='admin'&&adminKey)loadAdmin(currentAdminTab);
  if(id==='wallet')loadWallet();
}

/* Escape HTML */
function esc(v){
  return String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}

/* Product cards */
function productCards(list){
  return list.map(p=>`
    <article class="product">
      <span class="gem">💎</span>
      ${p.popular?'<span class="popular">POPULAR</span>':''}
      <h3>${esc(p.name)}</h3>
      <p>${money(p.price)}</p>
      <button onclick="chooseProduct('${esc(p.id)}')">Buy Now</button>
    </article>
  `).join('')||'<p class="muted">এই ক্যাটাগরিতে কোনো প্যাকেজ নেই।</p>';
}

function renderProducts(list){
  const box=$('productGrid');
  if(box)box.innerHTML=productCards(list);
}

function renderCategory(key){
  const category=categoryMap[key];
  if(!category)return;

  const box=$(category.grid);
  if(!box)return;

  const list=products.filter(p=>
    p.game==='Free Fire' && p.category===category.name
  );

  box.innerHTML=productCards(list);
}

/* Open category pages */
function openCategory(key){
  if(!categoryMap[key])return;

  renderCategory(key);
  go('category-'+key);
}

/* Load products */
async function loadProducts(){
  try{
    const r=await fetch('/api/products');
    if(!r.ok)throw Error();

    products=await r.json();

    const categoryNames=Object.values(categoryMap).map(c=>c.name);

    const oldProducts=products.filter(p=>
      p.game==='Free Fire' && !categoryNames.includes(p.category)
    );

    renderProducts(oldProducts);

    Object.keys(categoryMap).forEach(renderCategory);

  }catch(e){
    toast('প্যাকেজ লোড করা যায়নি');
  }
}

function filterGame(game){
  renderProducts(products.filter(p=>p.game===game));
  $('games')?.scrollIntoView({behavior:'smooth'});
  toast(game+' packages');
}

/* Select package */
function chooseProduct(id){
  selected=products.find(p=>p.id===id);
  if(!selected)return;

  $('selectedProduct').innerHTML=
    `${esc(selected.game)} · ${esc(selected.name)} <span>${money(selected.price)}</span>`;

  go('order');
}

/* Payment method */
function setMethod(el){
  document.querySelectorAll('.pay:not(.wallet-pay)').forEach(x=>
    x.classList.remove('active')
  );

  el.classList.add('active');
  paymentMethod=el.dataset.method;
}

/* Submit order */
async function submitOrder(){
  if(!selected)return toast('আগে একটি প্যাকেজ নির্বাচন করুন।');

  const body={
    productId:selected.id,
    game:selected.game,
    product:selected.name,
    playerId:$('playerId').value.trim(),
    playerName:$('playerName').value.trim(),
    paymentMethod,
    senderNumber:$('senderNumber').value.trim(),
    trxId:$('trxId').value.trim()
  };

  try{
    const r=await fetch('/api/orders',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });

    const d=await r.json();
    if(!r.ok)throw Error(d.error||'অর্ডার জমা হয়নি');

    toast('অর্ডার হয়েছে! ID: '+d.orderId);

    $('playerId').value='';
    $('playerName').value='';
    $('senderNumber').value='';
    $('trxId').value='';

    go('orders');
  }catch(e){
    toast(e.message);
  }
}

/* Wallet */
function walletCredentials(){
  let id=localStorage.getItem('ae_wallet_id');
  let key=localStorage.getItem('ae_wallet_key');

  if(!id||!key){
    const bytes=new Uint8Array(24);
    const keyBytes=new Uint8Array(32);

    crypto.getRandomValues(bytes);
    crypto.getRandomValues(keyBytes);

    id='AE'+Array.from(bytes).map(x=>
      x.toString(16).padStart(2,'0')
    ).join('').toUpperCase();

    key=Array.from(keyBytes).map(x=>
      x.toString(16).padStart(2,'0')
    ).join('');

    localStorage.setItem('ae_wallet_id',id);
    localStorage.setItem('ae_wallet_key',key);
  }

  return {walletId:id,walletKey:key};
}

async function walletSetup(){
  const c=walletCredentials();

  const r=await fetch('/api/wallet',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(c)
  });

  const d=await r.json();
  if(!r.ok)throw Error(d.error||'Wallet setup failed');

  return c;
}

async function walletFetch(url,options={}){
  const c=walletCredentials();

  const headers={
    'Content-Type':'application/json',
    'x-wallet-key':c.walletKey,
    ...(options.headers||{})
  };

  const r=await fetch(url,{...options,headers});
  const d=await r.json();

  if(!r.ok)throw Error(d.error||'Wallet request failed');

  return d;
}

async function loadWallet(){
  try{
    const c=await walletSetup();
    const d=await walletFetch('/api/wallet/'+encodeURIComponent(c.walletId));

    $('walletId').textContent=d.wallet_id;
    $('walletBalance').textContent=money(d.balance);
    $('balance').textContent=Number(d.balance).toLocaleString('en-US');

    await loadDepositHistory();
  }catch(e){
    toast(e.message);
  }
}

function setWalletMethod(el){
  document.querySelectorAll('.wallet-pay').forEach(x=>
    x.classList.remove('active')
  );

  el.classList.add('active');
  walletMethod=el.dataset.method;
}

async function submitDeposit(){
  const amount=Number($('depositAmount').value);
  const senderNumber=$('depositSender').value.trim();
  const trxId=$('depositTrxId').value.trim();

  if(!Number.isInteger(amount)||amount<10||amount>50000)
    return toast('১০ থেকে ৫০,০০০ টাকার মধ্যে Amount দিন।');

  if(!senderNumber||!trxId)
    return toast('সব তথ্য পূরণ করুন।');

  try{
    const c=await walletSetup();

    const d=await walletFetch('/api/wallet/deposit',{
      method:'POST',
      body:JSON.stringify({
        ...c,amount,method:walletMethod,senderNumber,trxId
      })
    });

    toast('Deposit Request জমা হয়েছে: '+d.id);

    $('depositAmount').value='';
    $('depositSender').value='';
    $('depositTrxId').value='';

    await loadDepositHistory();
  }catch(e){
    toast(e.message);
  }
}

async function loadDepositHistory(){
  const c=walletCredentials();

  const list=await walletFetch(
    '/api/wallet/'+encodeURIComponent(c.walletId)+'/deposits'
  );

  $('depositHistory').innerHTML=list.length
    ?list.map(d=>`
      <div class="order-row">
        <b>${money(d.amount)} · ${esc(d.status)}</b><br>
        ${esc(d.method)}<br>
        <small>${new Date(d.created_at).toLocaleString()}</small><br>
        <small>Request: ${esc(d.id)}</small>
      </div>
    `).join('')
    :'No deposit history.';
}

/* Admin login */
async function adminLogin(){
  const password=$('adminPassword').value;

  try{
    const r=await fetch('/api/admin/login',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({password})
    });

    const d=await r.json();
    if(!r.ok)throw Error(d.error||'Login failed');

    adminKey=password;
    $('adminLogin').hidden=true;
    $('adminArea').hidden=false;

    loadAdmin('orders');
  }catch(e){
    toast(e.message);
  }
}

function adminTab(tab,el){
  currentAdminTab=tab;

  document.querySelectorAll('.admin-tabs button').forEach(b=>
    b.classList.remove('active')
  );

  if(el)el.classList.add('active');

  loadAdmin(tab);
}

async function adminFetch(url,options={}){
  const r=await fetch(url,{
    ...options,
    headers:{
      'Content-Type':'application/json',
      'x-admin-password':adminKey,
      ...(options.headers||{})
    }
  });

  const d=await r.json();
  if(!r.ok)throw Error(d.error||'Request failed');

  return d;
}

/* Admin content */
async function loadAdmin(tab){
  const box=$('adminContent');
  if(!box)return;

  try{
    if(tab==='orders'){
      const orders=await adminFetch('/api/admin/orders');

      box.innerHTML=orders.length
        ?orders.map(o=>`
          <div class="order-row">
            <b>${esc(o.id)} · ${esc(o.product)}</b>
            ${esc(o.game)} | ${money(o.price)}<br>
            Player ID: ${esc(o.player_id)}<br>
            ${esc(o.payment_method)} · ${esc(o.sender_number)}
            · TrxID: ${esc(o.trx_id)}<br>
            <select onchange="updateOrder('${esc(o.id)}',this.value)">
              ${['Pending','Processing','Completed','Cancelled'].map(s=>
                `<option ${o.status===s?'selected':''}>${s}</option>`
              ).join('')}
            </select>
          </div>
        `).join('')
        :'No orders yet.';

    }else if(tab==='deposits'){
      const deposits=await adminFetch('/api/admin/deposits');

      box.innerHTML=deposits.length
        ?deposits.map(d=>`
          <div class="order-row">
            <b>${money(d.amount)} · ${esc(d.status)}</b><br>
            Request: ${esc(d.id)}<br>
            Wallet: ${esc(d.wallet_id)}<br>
            Method: ${esc(d.method)}<br>
            Sender: ${esc(d.sender_number)}<br>
            TrxID: ${esc(d.trx_id)}<br>
            ${d.status==='Pending'
              ?`<button onclick="reviewDeposit('${esc(d.id)}','Approved')">Approve</button>
                 <button onclick="reviewDeposit('${esc(d.id)}','Rejected')">Reject</button>`
              :'Already reviewed'}
          </div>
        `).join('')
        :'No deposit requests yet.';

    }else if(tab==='settings'){
      await loadWebsiteSettings();

    }else{
      const ps=await (await fetch('/api/products')).json();

      box.innerHTML=`
        <h3>Product list</h3>
        ${ps.map(p=>`
          <div class="admin-product">
            <button onclick="deleteProduct('${esc(p.id)}')">Delete</button>
            <b>${esc(p.name)} — ${money(p.price)}</b>
            ${esc(p.game)} · ${esc(p.category||'')} · ${esc(p.id)}
          </div>
        `).join('')}

        <form class="admin-form" onsubmit="saveProduct(event)">
          <h3>Add / Update Package</h3>

          <input name="id" placeholder="Unique ID" required>
          <input name="game" placeholder="Game name" value="Free Fire" required>
          <input name="name" placeholder="Package name" required>
          <input name="price" type="number" min="1" placeholder="Price BDT" required>

          <label>Category</label>
          <select name="category" required>
            <option value="Diamond">Diamond</option>
            <option value="Likes">Likes</option>
            <option value="Level Up Pass">Level Up Pass</option>
            <option value="Weekly / Monthly">Weekly / Monthly</option>
            <option value="Diamonds">Diamonds (Old)</option>
            <option value="Membership">Membership</option>
            <option value="UC">UC</option>
            <option value="Gold">Gold</option>
            <option value="Top-Up">Other / Top-Up</option>
          </select>

          <label>
            <input name="popular" type="checkbox"> Popular
          </label>

          <button class="primary">Save Package</button>
        </form>
      `;
    }
  }catch(e){
    box.textContent=e.message;
    toast(e.message);
  }
}

/* Website Settings */
async function loadWebsiteSettings(){
  const box=$('adminContent');

  try{
    siteSettings=await adminFetch('/api/admin/site-settings');

    box.innerHTML=`
      <div class="website-settings">
        <h3>Website Settings</h3>
        <p class="muted">এখান থেকে Website-এর নাম, ছবি ও যোগাযোগের তথ্য পরিবর্তন করতে পারবে।</p>

        <form id="websiteSettingsForm" class="admin-form" onsubmit="saveWebsiteSettings(event)">

          <label>Website Name</label>
          <input id="settingSiteName" maxlength="60" required>

          <label>Contact Number</label>
          <input id="settingContact" maxlength="25">

          <label>WhatsApp Link</label>
          <input id="settingWhatsapp" type="url">

          <label>Telegram Link</label>
          <input id="settingTelegram" type="url">

          <label>Homepage Notice</label>
          <textarea id="settingNotice" maxlength="500" rows="3"></textarea>

          <div class="setting-image">
            <h4>Website Logo</h4>
            <img id="logoPreview" class="setting-preview" alt="Logo Preview" hidden>
            <input id="logoUpload" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewSettingImage('logoUpload','logoPreview','logoData')">
            <button type="button" onclick="clearSettingImage('logoData','logoPreview','logoUpload')">Remove Logo</button>
          </div>

          <div class="setting-image">
            <h4>Homepage Banner</h4>
            <img id="bannerPreview" class="setting-preview" alt="Banner Preview" hidden>
            <input id="bannerUpload" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewSettingImage('bannerUpload','bannerPreview','bannerData')">
            <button type="button" onclick="clearSettingImage('bannerData','bannerPreview','bannerUpload')">Remove Banner</button>
          </div>

          <div class="setting-image">
            <h4>Background Image</h4>
            <img id="backgroundPreview" class="setting-preview" alt="Background Preview" hidden>
            <input id="backgroundUpload" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewSettingImage('backgroundUpload','backgroundPreview','backgroundData')">
            <button type="button" onclick="clearSettingImage('backgroundData','backgroundPreview','backgroundUpload')">Remove Background</button>
          </div>

          <p class="muted">প্রতিটি ছবির সর্বোচ্চ সাইজ ৭০০ KB।</p>
          <button type="submit" class="primary">Save Website Settings</button>
        </form>
      </div>
    `;

    $('settingSiteName').value=siteSettings.siteName||'';
    $('settingContact').value=siteSettings.contactNumber||'';
    $('settingWhatsapp').value=siteSettings.whatsapp||'';
    $('settingTelegram').value=siteSettings.telegram||'';
    $('settingNotice').value=siteSettings.notice||'';

    showSettingPreview('logoPreview',siteSettings.logoData);
    showSettingPreview('bannerPreview',siteSettings.bannerData);
    showSettingPreview('backgroundPreview',siteSettings.backgroundData);

  }catch(e){
    box.innerHTML='Settings load failed: '+esc(e.message);
    toast(e.message);
  }
}

function showSettingPreview(id,data){
  const img=$(id);
  if(!img)return;

  if(data){
    img.src=data;
    img.hidden=false;
  }else{
    img.removeAttribute('src');
    img.hidden=true;
  }
}

function previewSettingImage(inputId,previewId,key){
  const input=$(inputId);
  const file=input.files&&input.files[0];

  if(!file)return;

  const allowed=['image/png','image/jpeg','image/webp','image/gif'];

  if(!allowed.includes(file.type)){
    toast('শুধু JPG, PNG, WEBP অথবা GIF ছবি দিন।');
    input.value='';
    return;
  }

  if(file.size>700*1024){
    toast('ছবির সাইজ ৭০০ KB-এর বেশি হতে পারবে না।');
    input.value='';
    return;
  }

  const reader=new FileReader();

  reader.onload=()=>{
    siteSettings[key]=reader.result;
    showSettingPreview(previewId,reader.result);
    toast('ছবি নির্বাচন করা হয়েছে। Save Settings চাপতে হবে।');
  };

  reader.onerror=()=>toast('ছবি পড়া যায়নি। আবার চেষ্টা করুন।');

  reader.readAsDataURL(file);
}

function clearSettingImage(key,previewId,inputId){
  siteSettings[key]='';

  const input=$(inputId);
  if(input)input.value='';

  showSettingPreview(previewId,'');
  toast('ছবি Remove করা হয়েছে। Save Settings চাপতে হবে।');
}

async function saveWebsiteSettings(e){
  e.preventDefault();

  const settings={
    siteName:$('settingSiteName').value.trim(),
    contactNumber:$('settingContact').value.trim(),
    whatsapp:$('settingWhatsapp').value.trim(),
    telegram:$('settingTelegram').value.trim(),
    notice:$('settingNotice').value.trim(),
    logoData:siteSettings.logoData||'',
    bannerData:siteSettings.bannerData||'',
    backgroundData:siteSettings.backgroundData||''
  };

  try{
    const d=await adminFetch('/api/admin/site-settings',{
      method:'PUT',
      body:JSON.stringify(settings)
    });

    siteSettings=d.settings||settings;

    toast('Website Settings সফলভাবে Save হয়েছে।');

    await loadWebsiteSettings();
    await applyWebsiteSettings();
  }catch(e){
    toast(e.message);
  }
}

/* Apply public settings */
async function applyWebsiteSettings(){
  try{
    const r=await fetch('/api/site-settings');
    if(!r.ok)throw Error();

    const s=await r.json();

    if(s.siteName){
      document.title=s.siteName+' | Gaming Store';

      const brand=document.querySelector('.brand');
      if(brand){
        const name=brand.querySelector('span:last-child');
        if(name){
          name.innerHTML=`${esc(s.siteName)}<small>GAMING STORE</small>`;
        }
      }
    }

    if(s.logoData){
      const brandmark=document.querySelector('.brandmark');
      if(brandmark){
        brandmark.innerHTML=
          `<img src="${s.logoData}" alt="Logo" style="width:100%;height:100%;object-fit:contain">`;
      }
    }

    if(s.backgroundData){
      document.body.style.backgroundImage=
        `linear-gradient(rgba(8,11,32,.88),rgba(8,11,32,.94)),url("${s.backgroundData}")`;

      document.body.style.backgroundSize='cover';
      document.body.style.backgroundPosition='center';
      document.body.style.backgroundAttachment='fixed';
    }else{
      document.body.style.backgroundImage='';
    }

    const banner=$('websiteBanner');

    if(banner){
      if(s.bannerData){
        banner.src=s.bannerData;
        banner.hidden=false;
      }else{
        banner.hidden=true;
      }
    }

    const notice=$('websiteNotice');

    if(notice){
      notice.textContent=s.notice||'';
      notice.hidden=!s.notice;
    }

    const whatsapp=$('whatsappLink');
    const telegram=$('telegramLink');

    if(whatsapp&&s.whatsapp)whatsapp.href=s.whatsapp;
    if(telegram&&s.telegram)telegram.href=s.telegram;

  }catch(e){
    console.log('Website settings could not be applied:',e);
  }
}

/* Admin actions */
async function reviewDeposit(id,status){
  if(!confirm(
    status==='Approved'
      ?'পেমেন্ট যাচাই করেছেন? Approve করলে Wallet-এ টাকা যোগ হবে।'
      :'এই Deposit Request Reject করবেন?'
  ))return;

  try{
    await adminFetch('/api/admin/deposits/'+encodeURIComponent(id),{
      method:'PATCH',
      body:JSON.stringify({status})
    });

    toast(status==='Approved'?'Deposit Approved':'Deposit Rejected');
    loadAdmin('deposits');
  }catch(e){
    toast(e.message);
  }
}

async function updateOrder(id,status){
  try{
    await adminFetch('/api/admin/orders/'+encodeURIComponent(id),{
      method:'PATCH',
      body:JSON.stringify({status})
    });

    toast('Order updated');
  }catch(e){
    toast(e.message);
  }
}

async function saveProduct(e){
  e.preventDefault();

  const f=new FormData(e.target);
  const p=Object.fromEntries(f.entries());

  p.price=Number(p.price);
  p.popular=f.has('popular');

  try{
    await adminFetch('/api/admin/products',{
      method:'POST',
      body:JSON.stringify(p)
    });

    toast('Package saved');

    await loadProducts();
    loadAdmin('products');
  }catch(e){
    toast(e.message);
  }
}

async function deleteProduct(id){
  if(!confirm('এই প্যাকেজটি মুছে ফেলবেন?'))return;

  try{
    await adminFetch('/api/admin/products/'+encodeURIComponent(id),{
      method:'DELETE'
    });

    toast('Deleted');

    await loadProducts();
    loadAdmin('products');
  }catch(e){
    toast(e.message);
  }
}

/* Start */
fetch('/api/config')
  .then(r=>r.json())
  .then(c=>{
    if(c.telegram&&$('telegramLink'))$('telegramLink').href=c.telegram;
    if(c.whatsapp&&$('whatsappLink'))$('whatsappLink').href=c.whatsapp;
  })
  .catch(()=>{});

loadProducts();
applyWebsiteSettings();
