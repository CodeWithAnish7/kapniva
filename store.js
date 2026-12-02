const id=safeId(new URLSearchParams(location.search).get("id"));
const head=document.getElementById("store-head"), grid=document.getElementById("p-grid");
fetchCatalog().then(d=>{
  const s=(d.shops||[]).find(x=>x.id===id);
  if(!id||!s){head.innerHTML='<div class="empty">Ye dukaan available nahi hai. <a href="shop.html" style="text-decoration:underline">Shop page par wapas jayein</a>.</div>';document.getElementById("store-products").style.display="none";return;}
  document.title=s.name+" | KapNiva";
  const addr=[s.address,s.city,s.pincode].filter(Boolean).join(", ");
  const time=(s.openingTime&&s.closingTime)?`${s.openingTime} - ${s.closingTime}`:"";
  const logo=safeUrl(s.logo)?`<img class="store-photo" src="${esc(s.logo)}" alt="${esc(s.name)}" referrerpolicy="no-referrer">`:`<div class="store-photo ph">K</div>`;
  const tags=[s.homeDelivery?"Home delivery":"",s.pickup?"Store pickup":""].filter(Boolean).map(t=>`<span class="tg">${esc(t)}</span>`).join("");
  head.innerHTML=`${logo}<div class="store-info"><h1>${esc(s.name)}</h1>
    ${s.category?`<p class="meta">${esc(s.category)}</p>`:""}
    ${addr?`<p class="meta">&#128205; ${esc(addr)}</p>`:""}
    ${time?`<p class="meta">&#128339; ${esc(time)}</p>`:""}
    <div>${tags}</div>
    <button class="btn btn-primary" style="margin-top:14px" data-app="order">Order from this store in the app &rarr;</button></div>`;
  const list=(d.products||[]).filter(p=>p.shop===id);
  document.getElementById("count").textContent=list.length+" product"+(list.length===1?"":"s");
  grid.innerHTML=list.length?list.map(productCard).join(""):'<div class="empty">Is dukaan ne abhi products nahi daale.</div>';
  bindCards(grid,list);
}).catch(()=>{head.innerHTML='<div class="empty">Abhi load nahi ho paya. Thodi der baad try karein.</div>';});
