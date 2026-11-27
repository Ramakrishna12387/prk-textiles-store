/* PRK Textiles cloud catalogue — Supabase Auth + Postgres + Storage */
(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.supabase && window.PRK_SUPABASE_URL && window.PRK_SUPABASE_ANON_KEY;
  const configured = cfg && !String(window.PRK_SUPABASE_URL).includes("YOUR_") && !String(window.PRK_SUPABASE_ANON_KEY).includes("YOUR_");
  const sb = configured ? window.supabase.createClient(window.PRK_SUPABASE_URL, window.PRK_SUPABASE_ANON_KEY) : null;
  let cloudProducts = [], currentUser = null, adminEmail = "";
  const bucket = "prk-product-images";
  const safe = s => String(s ?? "").replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const notify = m => alert(m);
  function showSetupNotice(){
    if(!configured) console.warn("PRK cloud backend not configured. Complete README setup and edit prk-config.js.");
  }
  async function isAdmin(){
    if(!sb || !currentUser) return false;
    const {data,error}=await sb.from("prk_admins").select("user_id").eq("user_id",currentUser.id).maybeSingle();
    if(error) console.error(error);
    return !!data;
  }
  async function openAdmin(){
    if(!configured){notify("Cloud backend is not configured yet. Follow SETUP_README.txt and add your Supabase URL + anon key to prk-config.js.");return}
    const email=prompt("Owner email address:");
    if(email===null)return;
    const password=prompt("Owner password:");
    if(password===null)return;
    const {data,error}=await sb.auth.signInWithPassword({email:email.trim(),password});
    if(error){notify("Login failed: "+error.message);return}
    currentUser=data.user;
    if(!(await isAdmin())){await sb.auth.signOut();currentUser=null;notify("This account is not registered as a PRK store owner. Add its user ID to prk_admins using the SQL setup instructions.");return}
    adminEmail=email.trim();
    $("adminBackdrop").hidden=false;
    $("adminPanel").classList.add("open");
    $("adminPanel").setAttribute("aria-hidden","false");
    await loadCloud();
    renderAdmin();
  }
  function closeAdmin(){
    $("adminPanel").classList.remove("open");
    $("adminPanel").setAttribute("aria-hidden","true");
    $("adminBackdrop").hidden=true;
  }
  function resetForm(){
    $("productForm").reset();$("editProductId").value="";$("editBaseIndex").value="";
    $("formHeading").textContent="Add a new product";$("saveProduct").textContent="Save product";
  }
  async function loadCloud(){
    if(!sb)return;
    const {data,error}=await sb.from("prk_products").select("*").order("created_at",{ascending:false});
    if(error){console.error(error);notify("Could not load cloud products: "+error.message);return}
    cloudProducts=data||[];
    // Cloud catalogue is authoritative once records exist; starter items remain visible until imported.
    if(cloudProducts.length){
      const map=cloudProducts.map(p=>({id:p.id,c:p.category,n:p.name,d:p.description||"",i:p.image_url||"",price:p.price??"",stock:p.stock,_cloud:true}));
      P=map;
    }
    render();updateCart();
  }
  async function uploadPhoto(file){
    if(!file)return null;
    if(!file.type.startsWith("image/"))throw new Error("Please choose an image file.");
    if(file.size>8*1024*1024)throw new Error("Image must be smaller than 8 MB.");
    const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
    const path=`${currentUser.id}/${crypto.randomUUID()}.${ext}`;
    const {error}=await sb.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type});
    if(error)throw error;
    const {data}=sb.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
  function renderAdmin(){
    const term=$("adminSearch").value.toLowerCase();
    const rows=cloudProducts.filter(p=>(p.name+" "+p.category).toLowerCase().includes(term));
    $("adminProductCount").textContent=cloudProducts.length+" cloud products · synced";
    $("adminProductList").innerHTML=rows.length?rows.map(p=>`<div class="admin-product"><img src="${safe(p.image_url||"")}" alt=""><div><b>${safe(p.name)}</b><small>${safe(p.category)} · ${p.price!==null&&p.price!==""?"₹"+safe(p.price):"Price on enquiry"} · Stock: ${p.stock??"Not set"}</small><small>${safe(p.description||"")}</small></div><div><button type="button" data-edit="${p.id}">Edit</button><button type="button" class="delete" data-delete="${p.id}">Delete</button></div></div>`).join(""):"<p>No cloud products yet. Import your existing catalogue or add a product.</p>";
  }
  async function saveProduct(e){
    e.preventDefault();
    if(!currentUser || !(await isAdmin())){notify("Owner session expired. Please log in again.");return}
    const id=$("editProductId").value;
    const old=id?cloudProducts.find(x=>x.id===id):null;
    try{
      const file=$("adminPhoto").files[0];
      const image_url=file?await uploadPhoto(file):(old?.image_url||null);
      if(!image_url&&!old)throw new Error("Please upload a product photo.");
      const record={
        name:$("adminName").value.trim(),category:$("adminCategory").value,
        price:$("adminPrice").value===""?null:Number($("adminPrice").value),
        stock:$("adminStock").value===""?null:Number($("adminStock").value),
        description:$("adminDescription").value.trim(),image_url
      };
      if(!record.name)throw new Error("Enter a product name.");
      const result=id?await sb.from("prk_products").update(record).eq("id",id).select().single():await sb.from("prk_products").insert(record).select().single();
      if(result.error)throw result.error;
      resetForm();await loadCloud();renderAdmin();notify("Saved to cloud. Customers will see the update after refresh.");
    }catch(err){console.error(err);notify("Save failed: "+err.message)}
  }
  async function deleteProduct(id){
    const item=cloudProducts.find(p=>p.id===id);
    if(!item||!confirm(`Delete "${item.name}"? This removes it from the shared catalogue immediately.`))return;
    const {error}=await sb.from("prk_products").delete().eq("id",id);
    if(error){notify("Delete failed: "+error.message);return}
    cloudProducts=cloudProducts.filter(p=>p.id!==id);
    P=cloudProducts.map(p=>({id:p.id,c:p.category,n:p.name,d:p.description||"",i:p.image_url||"",price:p.price??"",stock:p.stock,_cloud:true}));
    render();updateCart();renderAdmin();
    // remove image file only if it belongs to this store's storage bucket
    if(item.image_url){try{const u=new URL(item.image_url);const marker="/storage/v1/object/public/"+bucket+"/";const ix=u.pathname.indexOf(marker);if(ix>=0){const path=decodeURIComponent(u.pathname.slice(ix+marker.length));await sb.storage.from(bucket).remove([path]);}}catch(e){console.warn("Image cleanup skipped",e)}}
  }
  async function importStarter(){
    if(!confirm("Import the products currently shown on the website into the shared cloud catalogue? Existing cloud products will not be duplicated."))return;
    if(cloudProducts.length){notify("Cloud products already exist. Add new products or edit them in the portal.");return}
    const button=$("importStarterCatalog");button.disabled=true;button.textContent="Importing…";
    try{
      for(const p of PRK_BASE_CATALOG){
        let image_url=null;
        if(p.i && p.i.startsWith("data:")){
          const blob=await (await fetch(p.i)).blob();
          const file=new File([blob],`starter-${crypto.randomUUID()}.jpg`,{type:blob.type||"image/jpeg"});
          image_url=await uploadPhoto(file);
        }
        const row={name:p.n,category:p.c,description:p.d||"",price:p.price?Number(p.price):null,stock:p.stock??null,image_url};
        const {error}=await sb.from("prk_products").insert(row);
        if(error)throw error;
      }
      await loadCloud();renderAdmin();notify("Existing catalogue imported into cloud successfully.");
    }catch(err){console.error(err);notify("Import stopped: "+err.message+". You can retry after checking Supabase storage/database policies.");}
    finally{button.disabled=false;button.textContent="Import existing website products into cloud"}
  }
  $("adminOpen").addEventListener("click",openAdmin);
  $("adminClose").addEventListener("click",async()=>{closeAdmin();if(sb){await sb.auth.signOut();currentUser=null}});
  $("adminBackdrop").addEventListener("click",closeAdmin);
  $("resetProduct").addEventListener("click",resetForm);
  $("adminSearch").addEventListener("input",renderAdmin);
  $("productForm").addEventListener("submit",saveProduct);
  $("importStarterCatalog").addEventListener("click",importStarter);
  $("adminProductList").addEventListener("click",async e=>{
    const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
    if(edit){const p=cloudProducts.find(x=>x.id===edit.dataset.edit);if(!p)return;resetForm();$("editProductId").value=p.id;$("adminName").value=p.name;$("adminCategory").value=p.category;$("adminPrice").value=p.price??"";$("adminStock").value=p.stock??"";$("adminDescription").value=p.description||"";$("formHeading").textContent="Edit cloud product";$("saveProduct").textContent="Update product";$("productForm").scrollIntoView({behavior:"smooth"});}
    if(del)await deleteProduct(del.dataset.delete);
  });
  // Keep public storefront in sync with live database changes without requiring manual reload.
  if(sb){
    sb.channel("prk-products-live").on("postgres_changes",{event:"*",schema:"public",table:"prk_products"},async()=>{await loadCloud();if(currentUser)renderAdmin()}).subscribe();
  }
  showSetupNotice();
})();
