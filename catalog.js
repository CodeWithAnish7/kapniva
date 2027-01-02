// ===== KapNiva public catalog (read-only). No login, no orders. =====
const API_URL = "https://yzojmjdfbpnxpdpweoqc.supabase.co/functions/v1/public-catalog";

function esc(s){return String(s==null?"":s).replace(/[&<>"'`]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));}
function money(n){return "₹"+Number(n).toLocaleString("en-IN");}
function safeUrl(u){return (typeof u==="string" && /^https:\/\//i.test(u))?u:"";}
function safeId(s){return /^[a-f0-9]{16}$/.test(String(s||""))?String(s):"";}

async function fetchCatalog(){
  try{
    const cached = sessionStorage.getItem("kn_catalog2");
    if(cached){const o=JSON.parse(cached); if(Date.now()-o.t<60000) return o.d;}
  }catch(e){}
  const ctl = new AbortController(); const to=setTimeout(()=>ctl.abort(),15000);
  const res = await fetch(API_URL,{signal:ctl.signal,credentials:"omit",referrerPolicy:"no-referrer"});
  clearTimeout(to);
  if(!res.ok) throw new Error("catalog failed");
  const data = await res.json();
  if(!data || !Array.isArray(data.products) || !Array.isArray(data.shops)) throw new Error("bad data");
  try{sessionStorage.setItem("kn_catalog2",JSON.stringify({t:Date.now(),d:data}));}catch(e){}
  return data;
}

function productCard(p){
  const first = safeUrl(p.images && p.images[0]) || safeUrl(firstColorImg(p));
  const img = first ? `<img src="${esc(first)}" alt="${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ph">K</div>`;
  const off = p.discount > 0 ? `<span class="off">${Math.round(p.discount)}% off</span>` : "";
  const old = p.discount > 0 ? `<s>${money(p.price)}</s>` : "";
  return `<article class="p-card reveal show" data-id="${esc(p.id)}" tabindex="0">
    <div class="p-img">${img}${off}</div>
    <div class="p-body">${p.category?`<span class="p-cat">${esc(p.category)}</span>`:""}
    <h3>${esc(p.name)}</h3><small>${esc(p.shopName||"Local store")}${p.city? " &middot; "+esc(p.city):""}</small>
    <div class="p-foot"><div class="price"><b>${money(p.finalPrice)}</b>${old}</div><span class="p-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></svg></span></div></div></article>`;
}
function firstColorImg(p){
  const m=p.colorImages||{}; for(const k of Object.keys(m)){ if(m[k]&&m[k][0]) return m[k][0]; } return "";
}

function shopCard(s){
  const logo = safeUrl(s.logo) ? `<img src="${esc(s.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ph sm">K</div>`;
  return `<a class="shop-card" href="store.html?id=${esc(safeId(s.id))}"><div class="sc-img">${logo}<span class="sc-ver">&#10003; Verified</span></div><div class="sc-body"><h3>${esc(s.name)}</h3><small>${esc(s.city||"")}${s.category?" &middot; "+esc(s.category):""}</small><div class="sc-foot"><span>${Number(s.productCount)||0} product${Number(s.productCount)===1?"":"s"}</span><b>View store &rarr;</b></div></div></a>`;
}

// ----- popups -----
let lastFocus=null;
function closeModal(){const m=document.getElementById("kn-modal"); if(m){m.classList.remove("open");document.body.style.overflow="";} if(lastFocus&&lastFocus.focus) lastFocus.focus();}
function ensureModal(){
  let m=document.getElementById("kn-modal");
  if(m) return m;
  m=document.createElement("div"); m.id="kn-modal"; m.className="kn-modal"; m.setAttribute("role","dialog"); m.setAttribute("aria-modal","true");
  m.innerHTML='<div class="kn-box"><button class="kn-x" aria-label="Close">&times;</button><div id="kn-content"></div></div>';
  document.body.appendChild(m);
  m.addEventListener("click",e=>{if(e.target===m||e.target.classList.contains("kn-x")) closeModal();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape") closeModal();});
  return m;
}
function showModal(html){lastFocus=document.activeElement;const m=ensureModal();document.getElementById("kn-content").innerHTML=html;m.classList.add("open");document.body.style.overflow="hidden";}

function openApp(kind){
  const text = kind==="seller"
    ? "To register your store, download the KapNiva app. Seller accounts are created in the app only. After verification, you can add your products."
    : "To place an order, use the KapNiva app. You can browse here, but orders are placed in the app.";
  showModal(`<span class="eyebrow">App required</span><h3 style="font-size:30px;margin-bottom:10px">Get the <em>KapNiva</em> app</h3>
    <p style="color:var(--soft);margin-bottom:20px">${text}</p>
    <span class="btn btn-soon" style="margin-bottom:14px">Play Store &middot; coming soon</span>
    <p style="font-size:13px;color:var(--soft)">For launch news, write to us: <a href="mailto:kapniva@gmail.com" style="color:var(--gold);text-decoration:underline">kapniva@gmail.com</a></p>`);
}

function galleryHtml(imgs,name){
  if(!imgs.length) return `<div class="ph big">K</div>`;
  return `<div class="gal-track" id="kn-track">${imgs.map(u=>`<img src="${esc(u)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer">`).join("")}</div>`+
    (imgs.length>1?`<div class="gal-dots" id="kn-dots">${imgs.map((_,i)=>`<i class="${i===0?"on":""}"></i>`).join("")}</div>`:"");
}
function colorImgs(p,color){
  const m=p.colorImages||{};
  const own=(m[color]||[]).map(safeUrl).filter(Boolean);
  if(own.length) return own;
  return (p.images||[]).map(safeUrl).filter(Boolean);
}
function bindGallery(){
  const t=document.getElementById("kn-track"), d=document.getElementById("kn-dots");
  if(!t||!d) return;
  t.addEventListener("scroll",()=>{
    const i=Math.round(t.scrollLeft/t.clientWidth);
    d.querySelectorAll("i").forEach((x,k)=>x.classList.toggle("on",k===i));
  },{passive:true});
}

function openProduct(p){
  if(!p) return;
  const hasColorPics = p.colorImages && Object.keys(p.colorImages).length>0;
  const colors = hasColorPics ? Object.keys(p.colorImages) : (p.colors||[]);
  let cur = colors[0]||"";
  const tag=(arr)=>arr&&arr.length?arr.map(x=>`<span class="tg">${esc(x)}</span>`).join(""):"";
  const chips = colors.length ? (hasColorPics
      ? colors.map((c,i)=>`<button type="button" class="tg tg-btn ${i===0?"on":""}" data-color="${esc(c)}">${esc(c)}</button>`).join("")
      : tag(colors)) : "";
  const shopLink = safeId(p.shop) ? `<a class="shop-link" href="store.html?id=${esc(p.shop)}">${esc(p.shopName||"Local store")}</a>` : esc(p.shopName||"Local store");
  showModal(`<div class="kn-prod"><div class="kn-gal" id="kn-gal">${galleryHtml(colorImgs(p,cur),p.name)}</div>
    <div class="kn-info"><small>${shopLink}${p.city?" &middot; "+esc(p.city):""}</small>
    <h3>${esc(p.name)}</h3>
    <div class="price big"><b>${money(p.finalPrice)}</b>${p.discount>0?`<s>${money(p.price)}</s><span class="off2">${Math.round(p.discount)}% off</span>`:""}</div>
    ${p.brand?`<p class="meta">Brand: <b>${esc(p.brand)}</b></p>`:""}
    ${p.category?`<p class="meta">Category: <b>${esc(p.category)}</b></p>`:""}
    ${p.fabric?`<p class="meta">Fabric: <b>${esc(p.fabric)}</b></p>`:""}
    ${p.sizes&&p.sizes.length?`<p class="meta">Sizes</p><div>${tag(p.sizes)}</div>`:""}
    ${chips?`<p class="meta">Colours${hasColorPics?" (tap to see photos)":""}</p><div id="kn-colors">${chips}</div>`:""}
    ${p.description?`<p class="desc">${esc(p.description)}</p>`:""}
    <button class="btn btn-primary" id="kn-order" style="margin-top:18px">Order in the KapNiva app &rarr;</button></div></div>`);
  bindGallery();
  const cc=document.getElementById("kn-colors");
  if(cc&&hasColorPics) cc.querySelectorAll(".tg-btn").forEach(b=>b.addEventListener("click",()=>{
    cc.querySelectorAll(".tg-btn").forEach(x=>x.classList.remove("on")); b.classList.add("on");
    cur=b.dataset.color; document.getElementById("kn-gal").innerHTML=galleryHtml(colorImgs(p,cur),p.name); bindGallery();
  }));
  document.getElementById("kn-order").addEventListener("click",()=>openApp("order"));
}

function bindCards(root,list){
  root.querySelectorAll(".p-card").forEach(c=>{
    const go=()=>openProduct(list.find(p=>p.id===c.dataset.id));
    c.addEventListener("click",go);
    c.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go();}});
  });
}

document.addEventListener("click",e=>{
  const a=e.target.closest("[data-app]"); if(a){e.preventDefault();openApp(a.dataset.app);}
});
