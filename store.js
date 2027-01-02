const id=safeId(new URLSearchParams(location.search).get("id"));
const head=document.getElementById("store-head"), grid=document.getElementById("p-grid");
const ICO={
  pin:'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 10-13 0C5.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  clock:'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  store:'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5l1.4-5h13.2l1.4 5M4 9.5a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0 2.7 2.7 0 005.3 0M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/></svg>'
};
fetchCatalog().then(d=>{
  const s=(d.shops||[]).find(x=>x.id===id);
  if(!id||!s){head.innerHTML='<div class="empty">This store is not available. <a href="shop.html" style="text-decoration:underline">Go back to the shop page</a>.</div>';document.getElementById("store-products").style.display="none";return;}
  document.title=s.name+" | KapNiva";
  const addr=[s.address,s.city,s.pincode].filter(Boolean).join(", ");
  const time=(s.openingTime&&s.closingTime)?`${s.openingTime} - ${s.closingTime}`:"";
  const logo=safeUrl(s.logo)?`<img class="store-photo" src="${esc(s.logo)}" alt="${esc(s.name)}" referrerpolicy="no-referrer">`:`<div class="store-photo ph">K</div>`;
  const tags=[s.homeDelivery?"Home delivery":"",s.pickup?"Store pickup":""].filter(Boolean).map(t=>`<span class="tg">${esc(t)}</span>`).join("");
  head.innerHTML=`${logo}<div class="store-info"><span class="ver-tag">&#10003; Verified store</span><h1>${esc(s.name)}</h1>
    ${s.category?`<p class="meta">${ICO.store} ${esc(s.category)}</p>`:""}
    ${addr?`<p class="meta">${ICO.pin} ${esc(addr)}</p>`:""}
    ${time?`<p class="meta">${ICO.clock} ${esc(time)}</p>`:""}
    <div class="store-tags">${tags}</div>
    <button class="btn btn-primary" data-app="order">Order from this store in the app &rarr;</button></div>`;
  const list=(d.products||[]).filter(p=>p.shop===id);
  document.getElementById("count").textContent=list.length+" product"+(list.length===1?"":"s");
  grid.innerHTML=list.length?list.map(productCard).join(""):'<div class="empty">This store has not added any products yet.</div>';
  bindCards(grid,list);
}).catch(()=>{head.innerHTML='<div class="empty">Could not load right now. Please try again in a moment.</div>';});
