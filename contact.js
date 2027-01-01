// KapNiva contact form: opens the visitor's own email app (no server, no data stored).
(function(){
  var topic="Support";
  var box=document.getElementById("topics");
  if(box) box.querySelectorAll("button").forEach(function(b){
    b.addEventListener("click",function(){
      box.querySelectorAll("button").forEach(function(x){x.classList.remove("on");});
      b.classList.add("on"); topic=b.getAttribute("data-t");
    });
  });
  var form=document.getElementById("contact-form");
  if(form) form.addEventListener("submit",function(e){
    e.preventDefault();
    var name=document.getElementById("f-name").value.trim();
    var contact=document.getElementById("f-contact").value.trim();
    var shop=document.getElementById("f-shop").value.trim();
    var msg=document.getElementById("f-msg").value.trim();
    var err=document.getElementById("f-error");
    if(!name||!contact||!msg){err.textContent="Please fill in your name, mobile number or email, and your message.";return;}
    err.textContent="";
    var body="Topic: "+topic+"\nName: "+name+"\nContact: "+contact+(shop?"\nShop: "+shop:"")+"\n\n"+msg;
    window.location.href="mailto:kapniva@gmail.com?subject="+encodeURIComponent("KapNiva - "+topic)+"&body="+encodeURIComponent(body);
  });
  var cp=document.getElementById("copy-mail");
  if(cp) cp.addEventListener("click",function(){
    var label=cp.querySelector("span");
    function done(){label.textContent="Copied"; setTimeout(function(){label.textContent="Copy";},1800);}
    try{ navigator.clipboard.writeText("kapniva@gmail.com").then(done,function(){label.textContent="Select & copy";}); }
    catch(e){label.textContent="Select & copy";}
  });
})();
