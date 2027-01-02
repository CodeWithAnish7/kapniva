let ALL=[], SHOPS=[], CAT="All", Q="";
const grid=document.getElementById("p-grid");
// matching-stores box (made here, so shop.html stays unchanged)
const mbox=document.createElement("div");
mbox.id="match-shops"; mbox.style.display="none";
grid.parentNode.insertBefore(mbox,grid);

function render(){
  const list=ALL.filter(p=>(CAT==="All"||p.category===CAT)&&(!Q||(p.name+" "+(p.shopName||"")+" "+(p.category||"")+" "+(p.colors||[]).join(" ")).toLowerCase().includes(Q)));
  // stores whose NAME matches the search -> shown first
  const ms=Q?SHOPS.filter(s=>String(s.name||"").toLowerCase().includes(Q)):[];
  if(ms.length){
    mbox.innerHTML='<p class="count" style="margin:4px 0 12px">Matching store'+(ms.length===1?"":"s")+'</p><div class="shops">'+ms.map(shopCard).join("")+'</div>'+(list.length?'<p class="count" style="margin:26px 0 12px">Products</p>':"");
    mbox.style.display="block";
  }else{mbox.innerHTML="";mbox.style.display="none";}
  document.getElementById("count").textContent=list.length+" product"+(list.length===1?"":"s");
  if(!list.length){
    grid.innerHTML=ms.length
      ?'<div class="empty">This store has no products yet. Please check back soon.</div>'
      :'<div class="empty">No products found. New styles from local stores are added regularly.</div>';
    return;
  }
  grid.innerHTML=list.map(productCard).join("");
  bindCards(grid,ALL);
}
function chips(){
  const cats=["All",...Array.from(new Set(ALL.map(p=>p.category).filter(Boolean)))];
  const box=document.getElementById("chips");
  box.innerHTML=cats.map(c=>`<button class="fchip ${c===CAT?"on":""}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
  box.querySelectorAll(".fchip").forEach(b=>b.addEventListener("click",()=>{CAT=b.dataset.c;chips();render();}));
}
function shops(list){
  const s=document.getElementById("shops"); if(!s) return;
  if(!list||!list.length){s.parentElement.style.display="none";return;}
  s.innerHTML=list.map(shopCard).join("");
}
document.getElementById("q").addEventListener("input",e=>{Q=e.target.value.trim().toLowerCase().slice(0,60);render();});
fetchCatalog().then(d=>{ALL=d.products||[];SHOPS=d.shops||[];chips();render();shops(d.shops);}).catch(()=>{
  grid.innerHTML='<div class="empty">We could not load the products right now. Please try again in a moment.</div>';
});
