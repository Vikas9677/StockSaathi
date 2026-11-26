const STORAGE_KEY = "stocksaathi_v1";
let store = loadStore();

const el = id => document.getElementById(id);
const rupees = value => "₹" + Number(value).toLocaleString("en-IN", {maximumFractionDigits:2});
const todayISO = () => new Date().toISOString().slice(0,10);

function loadStore(){
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(saved && Array.isArray(saved.products) && Array.isArray(saved.sales)) return saved;
  } catch(error) {
    console.warn("Saved data could not be read:", error);
  }
  return {products:[], sales:[]};
}
function saveStore(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}
function safeText(value){
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}
function showPage(page){
  document.querySelectorAll(".page").forEach(section => section.classList.add("hidden"));
  el(page + "Page").classList.remove("hidden");
  document.querySelectorAll(".nav-btn").forEach(button =>
    button.classList.toggle("active", button.dataset.page === page)
  );
  el("pageHeading").textContent = page === "sales" ? "Record Sale" : page[0].toUpperCase()+page.slice(1);
  if(page === "sales") renderSales();
}
document.querySelectorAll(".nav-btn").forEach(button =>
  button.addEventListener("click", () => showPage(button.dataset.page))
);
document.querySelectorAll("[data-open-page]").forEach(button =>
  button.addEventListener("click", () => showPage(button.dataset.openPage))
);

function getStatus(product){
  if(product.expiry && product.expiry < todayISO()) return {label:"Expired",className:"expired"};
  if(product.quantity <= 5) return {label:"Low stock",className:"low"};
  return {label:"In stock",className:""};
}
function renderDashboard(){
  el("totalProducts").textContent = store.products.length;
  el("totalUnits").textContent = store.products.reduce((sum,p)=>sum+p.quantity,0);
  el("lowStock").textContent = store.products.filter(p=>p.quantity<=5).length;
  el("totalSales").textContent = rupees(store.sales.reduce((sum,s)=>sum+s.total,0));

  const alerts = store.products.filter(p=>p.quantity<=5 || (p.expiry && p.expiry<todayISO()));
  el("alertList").innerHTML = alerts.length ? alerts.map(p=>{
    const status=getStatus(p);
    return `<div class="sale-row"><b>${safeText(p.name)}</b> — ${status.label} (${p.quantity} left)</div>`;
  }).join("") : '<p class="empty">No alerts. Your stock looks good.</p>';

  const recent = [...store.products].slice(-5).reverse();
  el("recentList").innerHTML = recent.length ? recent.map(p=>
    `<div class="sale-row">${safeText(p.name)} <span style="float:right">${p.quantity} units</span></div>`
  ).join("") : '<p class="empty">No products added yet.</p>';
}
function renderProducts(){
  const query = el("searchInput").value.trim().toLowerCase();
  const products = store.products.filter(p=>(p.name+" "+p.category).toLowerCase().includes(query));
  el("productTable").innerHTML = products.map(p=>{
    const status=getStatus(p);
    return `<tr>
      <td><b>${safeText(p.name)}</b></td><td>${safeText(p.category)}</td>
      <td>${rupees(p.price)}</td><td>${p.quantity}</td><td>${p.expiry||"—"}</td>
      <td><span class="status ${status.className}">${status.label}</span></td>
      <td><button class="delete-btn" data-delete="${p.id}">Delete</button></td>
    </tr>`;
  }).join("");
  el("emptyProducts").classList.toggle("hidden", products.length>0);
  document.querySelectorAll("[data-delete]").forEach(button=>{
    button.addEventListener("click",()=>{
      const product=store.products.find(p=>p.id===button.dataset.delete);
      if(product && confirm(`Delete ${product.name}?`)){
        store.products=store.products.filter(p=>p.id!==product.id);
        saveStore(); renderAll();
      }
    });
  });
}
el("searchInput").addEventListener("input",renderProducts);

const dialog=el("productDialog");
function openProductDialog(){
  el("productForm").reset();
  el("productFeedback").textContent="";
  dialog.showModal();
}
el("addProductBtn").addEventListener("click",openProductDialog);
el("dashboardAddBtn").addEventListener("click",()=>{showPage("products");openProductDialog();});
el("closeDialog").addEventListener("click",()=>dialog.close());
el("cancelDialog").addEventListener("click",()=>dialog.close());

el("productForm").addEventListener("submit",event=>{
  event.preventDefault();
  const product={
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random())),
    name:el("productName").value.trim(),
    category:el("productCategory").value.trim(),
    price:Number(el("productPrice").value),
    quantity:Number(el("productQuantity").value),
    expiry:el("productExpiry").value
  };
  if(!product.name || !product.category || !Number.isFinite(product.price) || product.price<=0 ||
     !Number.isInteger(product.quantity) || product.quantity<0){
    el("productFeedback").textContent="Please enter valid product details.";
    return;
  }
  store.products.push(product);
  saveStore(); renderAll(); dialog.close();
});

function updateSaleDropdown(){
  const select=el("saleProduct");
  const previous=select.value;
  select.innerHTML='<option value="">Select a product</option>'+store.products
    .filter(p=>p.quantity>0)
    .map(p=>`<option value="${p.id}">${safeText(p.name)} (${p.quantity} available)</option>`).join("");
  if(store.products.some(p=>p.id===previous && p.quantity>0)) select.value=previous;
}
el("saleForm").addEventListener("submit",event=>{
  event.preventDefault();
  const product=store.products.find(p=>p.id===el("saleProduct").value);
  const quantity=Number(el("saleQuantity").value);
  if(!product){el("saleFeedback").textContent="Please select a product.";return;}
  if(!Number.isInteger(quantity)||quantity<1){el("saleFeedback").textContent="Enter a valid quantity.";return;}
  if(quantity>product.quantity){el("saleFeedback").textContent="Not enough stock available.";return;}

  product.quantity-=quantity;
  store.sales.unshift({
    id:(crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random())),
    productName:product.name,
    quantity,
    total:quantity*product.price,
    date:new Date().toLocaleString("en-IN")
  });
  saveStore();
  el("saleForm").reset();
  el("saleFeedback").textContent="Sale saved. Inventory has been updated.";
  renderAll(); renderSales();
});
function renderSales(){
  el("salesHistory").innerHTML=store.sales.length ? store.sales.map(s=>
    `<div class="sale-row"><b>${safeText(s.productName)}</b> · ${s.quantity} sold · ${rupees(s.total)}<br><small>${safeText(s.date)}</small></div>`
  ).join("") : '<p class="empty">No sales recorded yet.</p>';
}
function renderAll(){
  renderDashboard();
  renderProducts();
  updateSaleDropdown();
}
el("currentDate").textContent=new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
renderAll();
