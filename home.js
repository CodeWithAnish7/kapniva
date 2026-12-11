// Fresh products + shops on the home page (hidden if nothing to show)
const box=document.getElementById("home-products");
if(box){
  fetchCatalog().then(d=>{
    const list=(d.products||[]).slice(0,8);
    if(!list.length) return;
    document.getElementById("home-products-section").style.display="block";
    box.innerHTML=list.map(productCard).join("");
    bindCards(box,list);
  }).catch(()=>{});
}

// "Shop by style" cards: tap -> shop page (filtered)
(function(){
  const map={"ph-women":"shop.html?q=women","ph-men":"shop.html?q=men","ph-tees":"shop.html?q=t-shirt","ph-trend":"shop.html?q=kids"};
  document.querySelectorAll(".coll").forEach(c=>{
    for(const k in map){ if(c.classList.contains(k)){
      c.style.cursor="pointer"; c.setAttribute("role","link"); c.tabIndex=0;
      const go=()=>{location.href=map[k];};
      c.addEventListener("click",go);
      c.addEventListener("keydown",e=>{if(e.key==="Enter")go();});
    }}
  });
})();

// 4th card: "Trending Now" ki jagah "Kids Wear" (app jaisa)
(function(){
  const c=document.querySelector(".coll.ph-trend");
  if(!c) return;
  const tag=c.querySelector(".tags span"); if(tag) tag.textContent="Kids";
  const h=c.querySelector("h3"); if(h) h.textContent="Kids' Wear";
  const p=c.querySelector("p"); if(p) p.textContent="Comfortable, colourful styles for little ones.";
})();
