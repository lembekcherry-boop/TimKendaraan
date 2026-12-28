
// ==========================================
// KONEKSI SUPABASE - TIM KENDARAAN
// ==========================================

const SUPABASE_URL = "https://ppslpptzkzyipvcfxwxu.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_c3H1v4hx5NppLPLIEuDSIQ_-hZ42DUP";


const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage: window.sessionStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);
// ==========================================
// SUPABASE - DATA KENDARAAN
// ==========================================

const VEHICLE_UNIT_ID = "1aa72ab3-de8e-40a9-b575-85860f85f111";

function vehicleToSupabase(v) {
  return {
    id: v.id,
    unit_id: VEHICLE_UNIT_ID,
    legacy_id: String(v.id),

    plate: v.plate,
    type: v.type || null,
    brand: v.brand || null,
    model: v.model || null,
    year: v.year || null,
    color: v.color || null,
    chassis: v.chassis || null,
    engine: v.engine || null,
    cylinder: v.cylinder || null,
    fuel: v.fuel || null,
    bpkb_number: v.bpkbNumber || null,
    condition: v.condition || null,
    notes: v.notes || null,

    tax_annual: v.taxAnnual || null,
    annual_status: v.annualStatus || null,
    annual_payment_date: v.annualPaymentDate || null,
    annual_cost: Number(v.annualCost) || 0,

    tax_five_year: v.taxFiveYear || null,
    five_year_status: v.fiveYearStatus || null,
    five_year_completion_date: v.fiveYearCompletionDate || null,
    five_year_cost: Number(v.fiveYearCost) || 0,

    extra_data: {
      unit: v.unit || "Unit Induk Driver"
    },
    is_active: true
  };
}


async function saveVehicleToSupabase(v){
 const fields=["photo","stnk","bpkb","annualReceipt","stnkLatest"];
 const paths={};
 const old=vehicles.find(x=>x.id===v.id)||{};

 // Simpan referensi file lama.
 const oldPaths=fields
  .map(key=>old[key]?.path)
  .filter(Boolean);

 // Unggah file baru atau pertahankan file lama.
 for(const key of fields){
  const file=v[key];

  if(file?.data){
   paths[key]=await uploadVehicleDocument(file,v.id,key);
  }else{
   paths[key]=file||null;
  }
 }

 const data=vehicleToSupabase(v);

 data.photo_path=paths.photo?.path||null;
 data.stnk_path=paths.stnk?.path||null;
 data.bpkb_path=paths.bpkb?.path||null;
 data.annual_receipt_path=paths.annualReceipt?.path||null;
 data.stnk_latest_path=paths.stnkLatest?.path||null;

 data.extra_data={
  ...data.extra_data,
  photo:paths.photo,
  stnk:paths.stnk,
  bpkb:paths.bpkb,
  annualReceipt:paths.annualReceipt,
  stnkLatest:paths.stnkLatest
 };

 const {error}=await supabaseClient
  .from("vehicles")
  .upsert(data,{onConflict:"id"});

 if(error)throw new Error(error.message);

 // Hapus file lama hanya setelah database berhasil diperbarui.
 const newPaths=fields
  .map(key=>paths[key]?.path)
  .filter(Boolean);

 const removePaths=oldPaths.filter(path=>!newPaths.includes(path));

 if(removePaths.length){
  const {error:removeError}=await supabaseClient.storage
   .from("vehicle-documents")
   .remove(removePaths);

  if(removeError){
   console.error("File lama belum berhasil dibersihkan:",removeError);
  }
 }

 return true;
}

async function loadVehiclesFromSupabase() {
  const { data, error } = await supabaseClient
    .from("vehicles")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Gagal mengambil data kendaraan: " + error.message);
  }

  vehicles = data.map(row => ({
    id: row.id,
    plate: row.plate,
    type: row.type,
    brand: row.brand,
    model: row.model,
    year: row.year,
    color: row.color,
    chassis: row.chassis,
    engine: row.engine,
    cylinder: row.cylinder,
    fuel: row.fuel,
    bpkbNumber: row.bpkb_number,
    unit: row.extra_data?.unit || "Unit Induk Driver",
    condition: row.condition,
    notes: row.notes,
    taxAnnual: row.tax_annual,
    annualStatus: row.annual_status,
    annualPaymentDate: row.annual_payment_date,
    annualCost: row.annual_cost,
    taxFiveYear: row.tax_five_year,
    fiveYearStatus: row.five_year_status,
    fiveYearCompletionDate: row.five_year_completion_date,
    fiveYearCost: row.five_year_cost,
    photo: row.photo_path ? {
  name: "Foto Kendaraan",
  path: row.photo_path,
  url: supabaseClient.storage
    .from("vehicle-documents")
    .getPublicUrl(row.photo_path).data.publicUrl
} : null,
    stnk: row.extra_data?.stnk || null,
bpkb: row.extra_data?.bpkb || null,
annualReceipt: row.extra_data?.annualReceipt || null,
    stnkLatest: row.extra_data?.stnkLatest || null
  }));

  return vehicles;
}
async function syncVehiclesFromSupabase() {
  try {
    await loadVehiclesFromSupabase();
    renderVehicles();
  } catch (err) {
    console.error(err);
    alert(err.message);
  }
}
async function uploadVehicleDocument(file, vehicleId, key) {
  if (!file) return null;

  const blob = await fetch(file.data).then(r => r.blob());
  const extension = file.name.split(".").pop();
  const path = `${vehicleId}/${key}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabaseClient.storage
    .from("vehicle-documents")
    .upload(path, blob, {
      contentType: file.type,
      upsert: true
    });

  if (error) {
    throw new Error("Gagal mengunggah " + file.name + ": " + error.message);
  }

  return {
    name: file.name,
    type: file.type,
    path
  };
}

function openBorrowerPage(){
    document.getElementById("welcomePage").style.display = "flex";
  document.querySelector("header").style.display = "none";
  document.querySelector(".layout").style.display = "none";

  const driverOptions = (typeof pics !== "undefined" ? pics : [])
    .map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)
    .join("");

  document.getElementById("welcomePage").innerHTML = `
    <div style="width:100%;max-width:600px;margin:auto;text-align:center">

      <h1 style="color:#259DD2">FORM PEMINJAMAN KENDARAAN</h1>

      <p style="
  color:#626A70;
  font-size:16px;
  font-weight:bold;
  line-height:1.7;
  text-align:center;
  margin-bottom:25px;
">
  Sebelum mengembalikan kendaraan, pastikan tidak ada sampah atau barang pribadi yang tertinggal. Kendaraan yang bersih memberikan kenyamanan bagi pengguna berikutnya. Terima kasih atas kepeduliannya.
</p>

      <div style="background:white;padding:25px;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08);text-align:left">

        <label>Nama Peminjam</label>
        <input id="publicBorrower" placeholder="Masukkan nama peminjam">

        <label>Tanggal Peminjaman</label>
        <input id="publicDate" type="date">

        <label>Waktu Peminjaman</label>
        <input id="publicTime" type="text" placeholder="HH:MM" maxlength="5">

        <label>Jenis Kendaraan</label>
        <select id="publicType">
          <option value="">Pilih Jenis Kendaraan</option>
          <option value="Mobil">Mobil</option>
          <option value="Ambulance">Ambulance</option>
          <option value="Pick Up">Pick Up</option>
          <option value="Sepeda Motor">Sepeda Motor</option>
        </select>

        <label>Driver</label>
        <select id="publicDriver">
          <option value="">Pilih Driver</option>
          ${driverOptions}
          <option value="self">Membawa Sendiri</option>
        </select>

        <label>Keperluan</label>
        <textarea id="publicPurpose" rows="3" placeholder="Tuliskan keperluan peminjaman"></textarea>

       <p id="publicMessage" style="color:#E41458;text-align:center"></p>

<div style="
  display:flex;
  justify-content:center;
  align-items:center;
  gap:12px;
  margin-top:20px;
  width:100%;
">

  <button type="button"
    onclick="submitPublicBorrowing()"
    style="
      display:inline-block;
      width:auto;
      background:#E41458;
      color:white;
      border:none;
      padding:12px 22px;
      border-radius:6px;
      font-weight:bold;
      cursor:pointer;
    ">
    SUBMIT PENGAJUAN
  </button>

  <button type="button"
    onclick="location.reload()"
    style="
      display:inline-block;
      width:auto;
      background:#259DD2;
      color:white;
      border:none;
      padding:12px 22px;
      border-radius:6px;
      font-weight:bold;
      cursor:pointer;
    ">
    KEMBALI
  </button>

</div>

      </div>
    </div>

    <style>
      #welcomePage input,
      #welcomePage select,
      #welcomePage textarea{
        display:block;
        width:100%;
        padding:12px;
        margin:8px 0 16px;
        border:1px solid #ccc;
        border-radius:6px;
        font-family:Arial,sans-serif;
      }
    </style>
  `;
}


function openAdminPage(){

  document.getElementById("welcomePage").style.display = "flex";
  document.querySelector("header").style.display = "none";
  document.querySelector(".layout").style.display = "none";

  document.getElementById("welcomePage").innerHTML = `
    <div class="portal-login-wrap">

      <div class="portal-login-brand">
        <img src="logo-bkn.png" alt="Logo BKN">
        <div>
          <strong>TIM KENDARAAN</strong>
          <span>Driven by Service, Powered by Integrity</span>
        </div>
      </div>

      <div class="portal-login-card">

        <div class="portal-login-icon">⚙</div>

        <span class="portal-login-eyebrow">AREA PENGELOLAAN</span>
        <h2>LOGIN ADMIN</h2>
        <p class="portal-login-desc">
          Silakan masuk untuk mengakses dashboard
          pengelolaan kendaraan.
        </p>

        <label>Email</label>
        <input id="adminUsername" type="email"
          placeholder="Masukkan email"
          autocomplete="username"
          oninput="this.value=this.value.toLowerCase()"
          onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('adminPassword').focus()}">

        <label>Password</label>
        <input id="adminPassword" type="password"
          placeholder="Masukkan password"
          autocomplete="current-password"
          onkeydown="if(event.key==='Enter'){event.preventDefault();loginAdmin()}">

        <p id="loginError"></p>

        <button class="portal-login-submit" onclick="loginAdmin()">
          MASUK KE DASHBOARD <span>→</span>
        </button>

        <button class="portal-login-back" onclick="location.reload()">
          ← KEMBALI KE HALAMAN UTAMA
        </button>

      </div>

      <div class="portal-login-footer">
        PUSAT PENGEMBANGAN SUMBER DAYA MANUSIA BKN
      </div>

    </div>
  `;
}


async function loginAdmin(){

  const email = document.getElementById("adminUsername").value.trim();
  const password = document.getElementById("adminPassword").value;
  const errorBox = document.getElementById("loginError");

  errorBox.textContent = "Sedang memverifikasi akun...";

  // LOGIN MELALUI SUPABASE AUTH
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: email,
    password: password
  });

  if(error){
    errorBox.textContent = "Email atau password salah.";
    return;
  }

  // PERIKSA STATUS ADMIN
  const { data: profile, error: profileError } = await supabaseClient
    .from("admin_profiles")
    .select("is_active")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if(profileError || !profile || profile.is_active !== true){

    await supabaseClient.auth.signOut();

    errorBox.textContent = "Akun tidak memiliki akses Admin aktif.";
    return;
  }

  // LOGIN BERHASIL
  document.getElementById("welcomePage").style.display = "none";
  document.getElementById("adminLogoutBar").style.display = "flex";

  document.querySelector("header").style.display = "block";
  document.querySelector(".layout").style.display = "flex";

  try {
    await loadVehiclesFromSupabase();
  } catch (err) {
    alert("Gagal memuat kendaraan: " + err.message);
    return;
  }

  dashboard();
}


async function logoutAdmin(){

  if(confirm("Yakin ingin keluar dari Admin?")){

    await supabaseClient.auth.signOut();

    location.reload();
  }
}


/* ===== SCRIPT INLINE BERIKUTNYA ===== */

const KEY="simfleet_vehicles_v2";
const PIC_KEY="simfleet_pics_v1";
const ARCHIVE_KEY="simfleet_archives_v1";
const UNIT_KEY="simfleet_current_unit_v1";
const MAINTENANCE_KEY="simfleet_maintenance_v1";

let maintenance=[];

try{
 maintenance=JSON.parse(localStorage.getItem(MAINTENANCE_KEY)||"[]");
}catch(e){
 maintenance=[];
}

function saveMaintenance(){
 localStorage.setItem(MAINTENANCE_KEY,JSON.stringify(maintenance));
}

let archives=[];
let currentUnit="";

try{archives=JSON.parse(localStorage.getItem(ARCHIVE_KEY)||"[]");}catch(e){archives=[];}
try{currentUnit=localStorage.getItem(UNIT_KEY)||"";}catch(e){currentUnit="";}
let vehicles=[];
let pics=[];

try{vehicles=JSON.parse(localStorage.getItem(KEY)||"[]");}catch(e){vehicles=[];}
try{pics=JSON.parse(localStorage.getItem(PIC_KEY)||"[]");}catch(e){pics=[];}

// Penyesuaian data lama tanpa menghapus data yang sudah ada
vehicles=vehicles.map(v=>({
 ...v,
 taxAnnual:v.taxAnnual||"",
 taxFiveYear:v.taxFiveYear||v.stnkExpiry||"",
 annualStatus:v.annualStatus||"Belum Dibayar",
 fiveYearStatus:v.fiveYearStatus||"Belum Diproses"
}));
function sameUnit(a,b){
 return String(a||"").trim().toLowerCase()===
        String(b||"").trim().toLowerCase();
}
function saveData(){
 try{
  localStorage.setItem(KEY,JSON.stringify(vehicles));
  return true;
 }catch(e){
  alert("Penyimpanan browser tidak mencukupi. Kurangi ukuran dokumen atau gunakan penyimpanan cloud.");
  return false;
 }
}

function savePICData(){
 try{
  localStorage.setItem(PIC_KEY,JSON.stringify(pics));
  return true;
 }catch(e){
  alert("Data PIC tidak dapat disimpan di browser.");
  return false;
 }
}

function esc(value){
 return String(value??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[c]));
}

function setActive(index){
 document.querySelectorAll("aside button").forEach(b=>b.classList.remove("active"));
 if(index!==undefined)document.querySelectorAll("aside button")[index]?.classList.add("active");
}

function getFuelData(){
 try{
  return JSON.parse(localStorage.getItem("simfleet_fuel_v1")) || [];
 }catch(e){
  return [];
 }
}

function getTollData(){
 try{
  return JSON.parse(localStorage.getItem("simfleet_toll_v1")) || [];
 }catch(e){
  return [];
 }
}

function formatFuelTollDate(date){
 if(!date)return "-";
 const p=String(date).split("-");
 if(p.length!==3)return date;
 return p[2]+"/"+p[1]+"/"+p[0];
}

function drawFuelHistory(){

 const el=document.getElementById("fuelHistory");
 if(!el)return;

 const rows=getFuelData()
  .filter(x=>x.unit===currentUnit)
  .sort((a,b)=>b.date.localeCompare(a.date));

 if(!rows.length){
  el.innerHTML="<p class='muted'>Belum ada riwayat transaksi BBM.</p>";
  return;
 }

 el.innerHTML=`
 <div style="overflow-x:auto">
 <table>
  <thead>
   <tr>
    <th>Tanggal</th>
    <th>Kendaraan</th>
    <th>Jenis BBM</th>
    <th>Liter</th>
    <th>Harga/Liter</th>
    <th>Total Biaya</th>
    <th>Aksi</th>
   </tr>
  </thead>
  <tbody>
   ${rows.map(x=>`
    <tr>
     <td>${formatFuelTollDate(x.date)}</td>
     <td>${esc(x.vehicleName)}</td>
     <td>${esc(x.type)}</td>
     <td>${Number(x.liters||0).toLocaleString("id-ID")}</td>
     <td>Rp ${Number(x.pricePerLiter||0).toLocaleString("id-ID")}</td>
     <td>Rp ${Number(x.totalCost||0).toLocaleString("id-ID")}</td>
     <td>
      
<button type="button"
 onclick="deleteFuelRecord('${esc(x.id)}')"
 title="Hapus transaksi BBM"
 style="
  background:transparent!important;
  border:none!important;
  box-shadow:none!important;
  color:#ff0000!important;
  font-size:14px!important;
  font-weight:900!important;
  padding:2px!important;
  cursor:pointer;
 ">
 🗑
</button>

     </td>
    </tr>
   `).join("")}
  </tbody>
 </table>
 </div>
 `;
}


function drawTollHistory(){

 const el=document.getElementById("tollHistory");
 if(!el)return;

 const rows=getTollData()
  .filter(x=>x.unit===currentUnit)
  .sort((a,b)=>b.date.localeCompare(a.date));

 if(!rows.length){
  el.innerHTML="<p class='muted'>Belum ada riwayat transaksi Tol.</p>";
  return;
 }

 el.innerHTML=`
 <div style="overflow-x:auto">
 <table>
  <thead>
   <tr>
    <th>Tanggal</th>
    <th>Kendaraan</th>
    <th>Biaya Tol</th>
    <th>Aksi</th>
   </tr>
  </thead>
  <tbody>
   ${rows.map(x=>`
    <tr>
     <td>${formatFuelTollDate(x.date)}</td>
     <td>${esc(x.vehicleName)}</td>
     <td>Rp ${Number(x.cost||0).toLocaleString("id-ID")}</td>
     <td>
      <button type="button"
 onclick="deleteFuelRecord('${esc(x.id)}')"
 title="Hapus transaksi BBM"
 style="
  background:transparent!important;
  border:none!important;
  box-shadow:none!important;
  color:#ff0000!important;
  font-size:14px!important;
  font-weight:900!important;
  padding:2px!important;
  cursor:pointer;
 ">
 🗑
</button>
     </td>
    </tr>
   `).join("")}
  </tbody>
 </table>
 </div>
 `;
}


function deleteFuelRecord(id){

 if(!confirm("Yakin ingin menghapus transaksi BBM ini?"))return;

 const data=getFuelData();
 const index=data.findIndex(x=>
  String(x.id)===String(id)&&x.unit===currentUnit
 );

 if(index===-1){
  alert("Transaksi BBM tidak ditemukan.");
  return;
 }

 const deleted=data.splice(index,1)[0];

 try{
  localStorage.setItem("simfleet_fuel_v1",JSON.stringify(data));
 }catch(e){
  data.splice(index,0,deleted);
  alert("Gagal menghapus transaksi BBM.");
  return;
 }

 drawFuelHistory();
}


function deleteTollRecord(id){

 if(!confirm("Yakin ingin menghapus transaksi Tol ini?"))return;

 const data=getTollData();
 const index=data.findIndex(x=>
  String(x.id)===String(id)&&x.unit===currentUnit
 );

 if(index===-1){
  alert("Transaksi Tol tidak ditemukan.");
  return;
 }

 const deleted=data.splice(index,1)[0];

 try{
  localStorage.setItem("simfleet_toll_v1",JSON.stringify(data));
 }catch(e){
  data.splice(index,0,deleted);
  alert("Gagal menghapus transaksi Tol.");
  return;
 }

 drawTollHistory();
}



function simfleetToday(){
 const d=new Date();
 const offset=d.getTimezoneOffset()*60000;
 return new Date(d.getTime()-offset).toISOString().slice(0,10);
}

function vehicleOptions(){
 return vehicles.filter(v=>
  sameUnit(v.unit,currentUnit) ||
  sameUnit(v.unitKerja,currentUnit)
 ).map(v=>`
  <option value="${esc(v.id)}">
   ${esc(v.plate||v.nopol||v.name||"Kendaraan")}
  </option>
 `).join("");
}

function getVehiclePICName(vehicleId){
 if(typeof pics==="undefined")return "";
 const pic=pics.find(p=>
  Array.isArray(p.vehicles) &&
  p.vehicles.some(id=>String(id)===String(vehicleId))
 );
 return pic?.name||"";
}

function calculateFuelLiters(){
 const price=Number(document.getElementById("fPrice")?.value)||0;
 const cost=Number(document.getElementById("fCost")?.value)||0;
 const result=document.getElementById("fLiters");

 if(result){
  result.value=price>0 && cost>0
   ? (cost/price).toFixed(2)
   : "";
 }
}

function renderFuelToll(){
 setActive();

 document.getElementById("main").innerHTML=`
 <h1>⛽ BBM & TOL</h1>
 <p class="muted">Pencatatan transaksi bahan bakar dan tol kendaraan SIMFleet</p>

 <div id="fuelTollLayout" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;align-items:start">

  <div class="panel">
   <h3>⛽ Input Transaksi BBM</h3>

   <label>Kendaraan</label>
   <select id="fVehicle">
    <option value="">Pilih kendaraan</option>
    ${vehicleOptions()}
   </select>

   <label>Tanggal Transaksi</label>
   <input type="date" id="fDate">

   <label>Jenis BBM</label>
   <select id="fType">
    <option value="Pertamax">Pertamax</option>
    <option value="Pertamina Dex">Pertamina Dex</option>
   </select>

   <label>Harga per Liter (Rp)</label>
   <input
    type="number"
    id="fPrice"
    min="1"
    placeholder="Contoh: 12500"
    oninput="calculateFuelLiters()"
    onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('fCost').focus()}"
   >

   <label>Total Biaya (Rp)</label>
   <input
    type="number"
    id="fCost"
    min="1"
    placeholder="Contoh: 500000"
    oninput="calculateFuelLiters()"
    onkeydown="if(event.key==='Enter'){event.preventDefault();saveFuelRecord()}"
   >

   <label>Volume BBM (Liter) — Otomatis</label>
   <input type="number" id="fLiters" readonly placeholder="Hasil perhitungan liter">


   <hr>
   <h3>Riwayat Transaksi BBM</h3>
   <div id="fuelHistory"></div>
  </div>

  <div class="panel">
   <h3>🛣️ Input Transaksi Tol</h3>

   <label>Tanggal Transaksi</label>
   <input type="date" id="tDate">

   <label>Kendaraan</label>
   <select id="tVehicle">
    <option value="">Pilih kendaraan</option>
    ${vehicleOptions()}
   </select>

   <label>Biaya Tol (Rp)</label>
   <input
    type="number"
    id="tCost"
    min="1"
    placeholder="Ketik biaya lalu tekan Enter"
    onkeydown="if(event.key==='Enter'){event.preventDefault();saveTollRecords()}"
   >

   <p class="muted" style="font-size:12px">
    Tekan Enter untuk menyimpan. Biaya yang sama pada tanggal dan kendaraan yang sama akan dikelompokkan otomatis.
   </p>

   <hr>
   <h3>Riwayat Transaksi Tol</h3>
   <div id="tollHistory"></div>
  </div>

 </div>
 `;

 document.getElementById("fDate").value=simfleetToday();
 document.getElementById("tDate").value=simfleetToday();

 drawFuelHistory();
 drawTollHistory();
}



function saveFuelRecord(){
 const vehicleId=document.getElementById("fVehicle").value;
 const date=document.getElementById("fDate").value;
 const type=document.getElementById("fType").value;
 const price=Number(document.getElementById("fPrice").value);
 const cost=Number(document.getElementById("fCost").value);

 if(!vehicleId || !date || price<=0 || cost<=0){
  alert("Lengkapi kendaraan, tanggal, harga per liter, dan total biaya.");
  return;
 }

 const vehicle=vehicles.find(v=>String(v.id)===String(vehicleId));
 const data=getFuelData();

 data.push({
  id:Date.now().toString(),
  unit:currentUnit,
  vehicleId,
  vehicleName:vehicle?.plate||vehicle?.nopol||"Kendaraan",
  date,
  type,
  pricePerLiter:price,
  totalCost:cost,
  liters:Number((cost/price).toFixed(2)),
  picName:getVehiclePICName(vehicleId)
 });

 try{
  localStorage.setItem("simfleet_fuel_v1",JSON.stringify(data));
 }catch(e){
  data.pop();
  alert("Transaksi BBM gagal disimpan. Periksa kapasitas penyimpanan browser.");
  return;
 }

 document.getElementById("fPrice").value="";
 document.getElementById("fCost").value="";
 document.getElementById("fLiters").value="";

 drawFuelHistory();

 document.getElementById("fPrice").focus();
}


function addTollRow(){
 const container=document.getElementById("tollRows");
 if(!container)return;

 const row=document.createElement("div");
 row.className="toll-row";
 row.style.cssText="display:flex;gap:10px;align-items:end;margin-bottom:10px";

 row.innerHTML=`
  <div style="flex:2">
   <label>Biaya Tol (Rp)</label>
   <input type="number" class="tCost" min="1" placeholder="Contoh: 11000">
  </div>
  <div style="flex:1">
   <label>Volume</label>
   <input type="number" class="tVolume" min="1" value="1">
  </div>
  <button type="button" onclick="this.parentElement.remove()">Hapus</button>
 `;

 container.appendChild(row);
}


function saveTollRecords(){
 const vehicleId=document.getElementById("tVehicle").value;
 const date=document.getElementById("tDate").value;
 const cost=Number(document.getElementById("tCost").value);

 if(!date || !vehicleId || cost<=0){
  alert("Pilih tanggal, kendaraan, dan isi biaya tol.");
  return;
 }

 const vehicle=vehicles.find(v=>String(v.id)===String(vehicleId));
 const data=getTollData();

 data.push({
  id:Date.now().toString(),
  unit:currentUnit,
  vehicleId,
  vehicleName:vehicle?.plate||vehicle?.nopol||"Kendaraan",
  date,
  cost,
  picName:getVehiclePICName(vehicleId)
 });

 try{
  localStorage.setItem("simfleet_toll_v1",JSON.stringify(data));
 }catch(e){
  data.pop();
  alert("Transaksi Tol gagal disimpan. Periksa kapasitas penyimpanan browser.");
  return;
 }

 document.getElementById("tCost").value="";
 drawTollHistory();
 document.getElementById("tCost").focus();
}


function renderMaintenance(){
 setActive();

 document.getElementById("main").innerHTML=`
 <h1>🛠 Pemeliharaan Kendaraan</h1>
 <p class="muted">Pencatatan servis berkala dan perbaikan kendaraan SIMFleet</p>

 <div class="panel">
  <h3>Tambah Riwayat Pemeliharaan</h3>

  <label>Kendaraan</label>
  <select id="mVehicle">
   <option value="">Pilih kendaraan</option>
   ${vehicles.filter(v=>
    sameUnit(v.unit,currentUnit) ||
    sameUnit(v.unitKerja,currentUnit)
   ).map(v=>`
    <option value="${esc(v.id)}">${esc(v.plate||v.nopol||v.name||"Kendaraan")}</option>
   `).join("")}
  </select>

  <label>Tanggal Pemeliharaan</label>
  <input type="date" id="mDate">

  <label>Jenis Pemeliharaan</label>
  <select id="mType">
   <option value="Servis Berkala">Servis Berkala</option>
   <option value="Perbaikan">Perbaikan</option>
   <option value="Ganti Suku Cadang">Ganti Suku Cadang</option>
   <option value="Pemeriksaan">Pemeriksaan</option>
   <option value="Lainnya">Lainnya</option>
  </select>

  <label>Odometer / Kilometer</label>
  <input type="number" id="mKm" placeholder="Contoh: 45000">

  <label>Bengkel</label>
  <input type="text" id="mWorkshop" placeholder="Nama bengkel">

  <label>Uraian Pekerjaan</label>
  <textarea id="mDescription" placeholder="Uraian servis atau perbaikan"></textarea>

  <label>Biaya (Rp)</label>
  <input type="number" id="mCost" placeholder="Contoh: 500000">

  <h3 class="section-title">Jadwal Service Kembali</h3>

  <label>Tanggal Service Kembali</label>
  <input type="date" id="mNextServiceDate">

  <label>Kilometer Service Kembali</label>
  <input type="number" id="mNextServiceKm" placeholder="Contoh: 50000">

  <button class="primary" onclick="saveMaintenanceRecord()">💾 Simpan Pemeliharaan</button>
 </div>

 <div class="panel">
  <h3>Riwayat Pemeliharaan</h3>
  <div id="maintenanceHistory"></div>
 </div>
 `;

 document.getElementById("mDate").value=
  new Date().toISOString().slice(0,10);

 drawMaintenanceHistory();
}


function saveMaintenanceRecord(){

 const vehicleId=document.getElementById("mVehicle").value;
 const date=document.getElementById("mDate").value;
 const type=document.getElementById("mType").value;
 const km=document.getElementById("mKm").value;
 const workshop=document.getElementById("mWorkshop").value.trim();
 const description=document.getElementById("mDescription").value.trim();
 const cost=document.getElementById("mCost").value;

 const nextServiceDate=
  document.getElementById("mNextServiceDate").value;

 const nextServiceKm=
  document.getElementById("mNextServiceKm").value;

 if(!vehicleId || !date || !description){
  alert("Pilih kendaraan, tanggal, dan isi uraian pekerjaan.");
  return;
 }

 const vehicle=vehicles.find(v=>String(v.id)===String(vehicleId));

 const record={
  id:Date.now().toString(),
  unit:currentUnit,
  vehicleId,
  vehicleName:vehicle?.plate||"Kendaraan",
  date,
  type,
  km,
  workshop,
  description,
  cost:Number(cost)||0,
  nextServiceDate,
  nextServiceKm
 };

 maintenance.push(record);

 try{
  localStorage.setItem(
   MAINTENANCE_KEY,
   JSON.stringify(maintenance)
  );
 }catch(e){
  maintenance.pop();
  alert("Data pemeliharaan gagal disimpan. Periksa kapasitas penyimpanan browser.");
  return;
 }

 alert("Riwayat pemeliharaan berhasil disimpan.");
 renderMaintenance();
}


function drawMaintenanceHistory(){

 const el=document.getElementById("maintenanceHistory");
 if(!el)return;

 const rows=maintenance
  .filter(m=>m.unit===currentUnit)
  .sort((a,b)=>b.date.localeCompare(a.date));

 if(!rows.length){
  el.innerHTML="<p class='muted'>Belum ada riwayat pemeliharaan.</p>";
  return;
 }

 function formatDate(date){
  if(!date)return "-";
  const parts=String(date).split("-");
  if(parts.length!==3)return date;
  return parts[2]+"/"+parts[1]+"/"+parts[0].slice(-2);
 }

 el.innerHTML=`
 <div style="overflow-x:auto">
 <table>
  <thead>
   <tr>
    <th>Tanggal</th>
    <th>Kendaraan</th>
    <th>Jenis</th>
    <th>KM Pemeliharaan</th>
    <th>Service Kembali</th>
    <th>KM Service Kembali</th>
    <th>Uraian</th>
    <th>Biaya</th>
    <th>Aksi</th>
   </tr>
  </thead>
  <tbody>
   ${rows.map(m=>`
    <tr>
     <td>${formatDate(m.date)}</td>
     <td>${esc(m.vehicleName)}</td>
     <td>${esc(m.type)}</td>
     <td>${m.km?Number(m.km).toLocaleString("id-ID")+" KM":"-"}</td>
     <td>${formatDate(m.nextServiceDate)}</td>
     <td>${m.nextServiceKm?Number(m.nextServiceKm).toLocaleString("id-ID")+" KM":"-"}</td>
     <td>${esc(m.description)}</td>
     <td>Rp ${Number(m.cost||0).toLocaleString("id-ID")}</td>
     <td style="text-align:center">
      <button
       type="button"
       onclick="window.deleteMaintenanceRecord('${esc(m.id)}')"
       title="Hapus riwayat pemeliharaan"
       style="background:transparent!important;border:none!important;box-shadow:none!important;color:#ff0000!important;font-size:14px!important;font-weight:900!important;padding:2px!important;cursor:pointer">
       🗑
      </button>
     </td>
    </tr>
   `).join("")}
  </tbody>
 </table>
 </div>
 `;
}


window.deleteMaintenanceRecord=function(id){

 if(!confirm("Yakin ingin menghapus riwayat pemeliharaan ini?")){
  return;
 }

 const index=maintenance.findIndex(m=>
  String(m.id)===String(id) &&
  m.unit===currentUnit
 );

 if(index===-1){
  alert("Riwayat pemeliharaan tidak ditemukan.");
  return;
 }

 const deleted=maintenance.splice(index,1)[0];

 try{
  localStorage.setItem(
   MAINTENANCE_KEY,
   JSON.stringify(maintenance)
  );
 }catch(error){
  maintenance.splice(index,0,deleted);
  alert("Riwayat gagal dihapus.");
  return;
 }

 alert("Riwayat pemeliharaan berhasil dihapus.");
 drawMaintenanceHistory();
};


// ===============================
// MANAJEMEN DATA UNIT SIMFLEET
// ===============================

function renderSettings(){
 setActive(9);

 document.getElementById("main").innerHTML=`
 <h1>Pengaturan SIMFleet</h1>
 <p class="muted">Pengaturan unit kerja dan pengelolaan arsip data.</p>
  <div class="panel">
  <h3>💾 Backup Seluruh Data SIMFleet</h3>
  <p>Unduh seluruh data kendaraan, PIC, dokumen, foto, dan arsip unit kerja dalam satu file ZIP.</p>
  <button class="primary" onclick="backupAllSIMFleet()">
   💾 Download Backup Seluruh SIMFleet
  </button>
 </div>

 <div class="panel">
  <h3>🏢 Unit Kerja Aktif</h3>
  <p class="muted">Nama unit ini akan menjadi nilai awal pada formulir kendaraan baru.</p>
  <div class="toolbar">
   <input id="currentUnitInput" value="${esc(currentUnit)}"
    placeholder="Contoh: PPSDM BKN">
   <button class="primary" onclick="saveCurrentUnit()">Simpan Unit</button>
  </div>
  <p>Unit saat ini: <strong>${esc(currentUnit||"Belum ditentukan")}</strong></p>
 </div>

 <div class="panel">
  <h3>📦 Arsipkan dan Mulai Unit Baru</h3>
  <p>Data kendaraan dan PIC unit aktif akan disimpan ke arsip terlebih dahulu. Setelah itu, data aktif dikosongkan agar kamu dapat mulai menginput data unit baru.</p>
  <p class="muted">Arsip mencakup data kendaraan, foto, dokumen, data PIC, dan riwayat penugasan yang tersimpan di browser.</p>
  <button class="danger" onclick="archiveAndReset()">Arsipkan Data & Mulai Unit Baru</button>
 </div>

 <div class="panel">
  <h3>🗂 Arsip Data Unit</h3>
  <div id="archiveList"></div>
 </div>
 `;

 drawArchives();
}

function saveCurrentUnit(){
 const input=document.getElementById("currentUnitInput");
 const name=input.value.trim();

 if(!name){
  alert("Masukkan nama unit kerja terlebih dahulu.");
  return;
 }

 try{
  localStorage.setItem(UNIT_KEY,name);
  currentUnit=name;
  alert("Nama unit kerja berhasil disimpan.");
  renderSettings();
 }catch(e){
  alert("Nama unit tidak dapat disimpan.");
 }
}

function archiveAndReset(){
 const name=document.getElementById("currentUnitInput")?.value.trim()||currentUnit;

 if(!name){
  alert("Masukkan nama unit kerja terlebih dahulu.");
  return;
 }

 if(vehicles.length===0&&pics.length===0){
  alert("Belum ada data kendaraan atau PIC untuk diarsipkan.");
  return;
 }

 const message=
  "Arsipkan data unit "+name+" dan kosongkan data aktif?\n\n"+
  "Kendaraan: "+vehicles.length+"\n"+
  "PIC: "+pics.length+"\n\n"+
  "Data lama akan tetap tersimpan dalam arsip.";

 if(!confirm(message))return;
 if(!confirm("Konfirmasi terakhir: lanjutkan pengarsipan dan pengosongan data aktif?"))return;

 const oldVehicleStorage=localStorage.getItem(KEY);
 const oldPICStorage=localStorage.getItem(PIC_KEY);
 const oldArchiveStorage=localStorage.getItem(ARCHIVE_KEY);
 const oldUnitStorage=localStorage.getItem(UNIT_KEY);

 const archive={
  id:"archive_"+Date.now(),
  unit:name,
  createdAt:new Date().toISOString(),
  vehicles:JSON.parse(JSON.stringify(vehicles)),
  pics:JSON.parse(JSON.stringify(pics))
 };

 const newArchives=[...archives,archive];

 try{
  localStorage.setItem(ARCHIVE_KEY,JSON.stringify(newArchives));
  localStorage.setItem(KEY,"[]");
  localStorage.setItem(PIC_KEY,"[]");
  localStorage.setItem(UNIT_KEY,"");

  archives=newArchives;
  vehicles=[];
  pics=[];
  currentUnit="";

  alert("Data unit berhasil diarsipkan. SIMFleet siap digunakan untuk unit baru.");
  renderSettings();

 }catch(e){
  try{
   if(oldVehicleStorage===null)localStorage.removeItem(KEY);
   else localStorage.setItem(KEY,oldVehicleStorage);

   if(oldPICStorage===null)localStorage.removeItem(PIC_KEY);
   else localStorage.setItem(PIC_KEY,oldPICStorage);

   if(oldArchiveStorage===null)localStorage.removeItem(ARCHIVE_KEY);
   else localStorage.setItem(ARCHIVE_KEY,oldArchiveStorage);

   if(oldUnitStorage===null)localStorage.removeItem(UNIT_KEY);
   else localStorage.setItem(UNIT_KEY,oldUnitStorage);
  }catch(rollbackError){}

  alert("Pengarsipan gagal. Kemungkinan penyimpanan browser tidak mencukupi.");
 }
}

// =====================================
// BACKUP SELURUH DATA SIMFLEET
// =====================================

async function backupAllSIMFleet(){
 if(!window.JSZip){
  alert("Fitur ZIP belum tersedia. Periksa koneksi internet.");
  return;
 }

 if(!confirm(
  "Buat backup seluruh data SIMFleet sekarang?\n\n"+
  "Data aktif dan arsip unit akan disertakan.\n"+
  "Proses ini tidak menghapus data apa pun."
 ))return;

 try{
  const zip=new JSZip();

  const backupData={
   aplikasi:"SIMFleet",
   versi:"1.0",
   tanggalBackup:new Date().toISOString(),
   unitAktif:currentUnit,
   kendaraanAktif:vehicles,
   dataPIC:pics,
   arsipUnit:archives
  };

  zip.file(
   "Data-Cadangan-Lengkap.json",
   JSON.stringify(backupData,null,2)
  );

  zip.file("PETUNJUK.txt",
   "BACKUP SIMFleet\n"+
   "One System, Smarter Fleet Management\n\n"+
   "Data-Cadangan-Lengkap.json berisi seluruh data lengkap,\n"+
   "termasuk foto dan dokumen dalam format data.\n"+
   "Folder lainnya berisi salinan file asli agar mudah dibuka.\n\n"+
   "Simpan file ZIP ini di tempat yang aman."
  );

  const safeName=value=>
   String(value||"Tanpa-Nama")
    .replace(/[\\/:*?"<>|]/g,"_")
    .replace(/\s+/g,"_");

  async function addVehicleFiles(folder,v){
   const vehicleFolder=
    folder+"/"+safeName(v.plate)+"_"+safeName(v.id);

   const files=[
    ["Foto Kendaraan",v.photo],
    ["Dokumen STNK",v.stnk],
    ["Dokumen BPKB",v.bpkb]
   ];

   for(const [folderName,file] of files){
    if(!file||!file.data)continue;

    const response=await fetch(file.data);
    if(!response.ok){
     throw new Error("Gagal membaca file "+(file.name||folderName));
    }

    const blob=await response.blob();
    const filename=safeName(file.name||folderName);

    zip.file(
     vehicleFolder+"/"+folderName+"/"+filename,
     blob
    );
   }
  }

  for(const v of vehicles){
   const unitFolder=
    "Data Aktif/"+safeName(v.unit||currentUnit);

   await addVehicleFiles(unitFolder,v);
  }

  for(const a of archives){
   const archiveFolder=
    "Arsip Unit/"+safeName(a.unit)+"_"+
    safeName(a.createdAt||a.id);

   for(const v of (a.vehicles||[])){
    await addVehicleFiles(archiveFolder,v);
   }
  }

  const content=await zip.generateAsync({
   type:"blob",
   compression:"DEFLATE",
   compressionOptions:{level:5}
  });

  const date=new Date();
  const timestamp=
   date.getFullYear()+
   String(date.getMonth()+1).padStart(2,"0")+
   String(date.getDate()).padStart(2,"0")+"_"+
   String(date.getHours()).padStart(2,"0")+
   String(date.getMinutes()).padStart(2,"0");

  const url=URL.createObjectURL(content);
  const link=document.createElement("a");

  link.href=url;
  link.download="SIMFleet-Full-Backup-"+timestamp+".zip";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(()=>URL.revokeObjectURL(url),5000);

  alert(
   "Backup SIMFleet berhasil dibuat!\n\n"+
   "Kendaraan aktif: "+vehicles.length+
   "\nPIC aktif: "+pics.length+
   "\nArsip unit: "+archives.length+
   "\n\nSimpan file ZIP di tempat yang aman."
  );

 }catch(error){
  alert("Backup gagal dibuat: "+error.message);
 }
}

function drawArchives(){
 const target=document.getElementById("archiveList");
 if(!target)return;

 if(!archives.length){
  target.innerHTML='<p class="muted">Belum ada arsip unit kerja.</p>';
  return;
 }

 target.innerHTML=`
 <div class="table-wrap">
 <table>
 <thead>
  <tr>
   <th>No.</th>
   <th>Nama Unit</th>
   <th>Tanggal Arsip</th>
   <th>Kendaraan</th>
   <th>PIC</th>
   <th>Aksi</th>
  </tr>
 </thead>
 <tbody>
 ${[...archives].reverse().map((a,i)=>`
  <tr>
   <td>${i+1}</td>
   <td><strong>${esc(a.unit)}</strong></td>
   <td>${new Date(a.createdAt).toLocaleString("id-ID")}</td>
   <td>${(a.vehicles||[]).length}</td>
   <td>${(a.pics||[]).length}</td>
   <td>
    <button class="primary" onclick="restoreArchive('${a.id}')">Pulihkan</button>
   </td>
  </tr>
 `).join("")}
 </tbody>
 </table>
 </div>
 `;
}

function restoreArchive(id){
 const archive=archives.find(a=>a.id===id);
 if(!archive)return;

 if(vehicles.length||pics.length){
  alert("Data aktif masih berisi kendaraan atau PIC. Arsip hanya bisa dipulihkan ketika data aktif kosong.");
  return;
 }

 if(!confirm("Pulihkan data unit "+archive.unit+" ke SIMFleet?"))return;

 const oldVehicleStorage=localStorage.getItem(KEY);
 const oldPICStorage=localStorage.getItem(PIC_KEY);
 const oldUnitStorage=localStorage.getItem(UNIT_KEY);

 try{
  localStorage.setItem(KEY,JSON.stringify(archive.vehicles||[]));
  localStorage.setItem(PIC_KEY,JSON.stringify(archive.pics||[]));
  localStorage.setItem(UNIT_KEY,archive.unit);

  vehicles=archive.vehicles||[];
  pics=archive.pics||[];
  currentUnit=archive.unit;

  alert("Data unit berhasil dipulihkan.");
  renderSettings();

 }catch(e){
  try{
   if(oldVehicleStorage===null)localStorage.removeItem(KEY);
   else localStorage.setItem(KEY,oldVehicleStorage);

   if(oldPICStorage===null)localStorage.removeItem(PIC_KEY);
   else localStorage.setItem(PIC_KEY,oldPICStorage);

   if(oldUnitStorage===null)localStorage.removeItem(UNIT_KEY);
   else localStorage.setItem(UNIT_KEY,oldUnitStorage);
  }catch(rollbackError){}

  alert("Pemulihan gagal. Periksa kapasitas penyimpanan browser.");
 }
}

function daysLeft(dateString){
 if(!dateString)return null;
 const today=new Date();
 today.setHours(0,0,0,0);
 const due=new Date(dateString+"T00:00:00");
 if(isNaN(due.getTime()))return null;
 return Math.round((due-today)/86400000);
}

function reminderStatus(dateString){
 const days=daysLeft(dateString);
 if(days===null)return {label:"Tanggal belum diisi",className:""};
 if(days<0)return {label:"Terlambat "+Math.abs(days)+" hari",className:"danger"};
 if(days===0)return {label:"Jatuh tempo hari ini",className:"danger"};
 if(days<=7)return {label:"Jatuh tempo "+days+" hari lagi",className:"warning"};
 return {label:"Masih "+days+" hari lagi",className:"success"};
}

function getAlerts(){
 const alerts=[];
 vehicles.forEach(v=>{
  if(v.taxAnnual&&v.annualStatus!=="Sudah Dibayar"){
   const d=daysLeft(v.taxAnnual);
   if(d!==null&&d<=7)alerts.push({vehicle:v,type:"Pajak Tahunan",date:v.taxAnnual,days:d});
  }
  if(v.taxFiveYear&&v.fiveYearStatus!=="Sudah Diperpanjang"){
   const d=daysLeft(v.taxFiveYear);
   if(d!==null&&d<=7)alerts.push({vehicle:v,type:"Pajak 5 Tahunan",date:v.taxFiveYear,days:d});
  }
 });
 return alerts.sort((a,b)=>a.days-b.days);
}


function dashboard(){
 setActive(0);

 const alerts=getAlerts();
 const overdue=alerts.filter(a=>a.days<0).length;
 const urgent=alerts.filter(a=>a.days>=0&&a.days<=7).length;

 let borrowings=[];

 try{
  borrowings=JSON.parse(
   localStorage.getItem("simfleet_borrowings")||"[]"
  );
  if(!Array.isArray(borrowings)) borrowings=[];
 }catch(error){
  borrowings=[];
 }

 const pending=borrowings.filter(b=>
  b.status==="Menunggu Persetujuan"
 );

 document.getElementById("main").innerHTML=`
 <h1>Dashboard Tim Kendaraan</h1>
 <p class="muted">Sistem Informasi Manajemen Kendaraan</p>

 <div class="stats">
  <div class="stat">Total Kendaraan<strong>${vehicles.length}</strong></div>
  <div class="stat">Kondisi Baik<strong>${vehicles.filter(v=>v.condition==="Baik").length}</strong></div>
  <div class="stat">Jatuh Tempo ≤ 7 Hari<strong>${urgent}</strong></div>
  <div class="stat">Terlambat<strong>${overdue}</strong></div>
 </div>

 <div class="panel" style="margin-top:20px">
  <h2>🔔 Pengingat Pajak & STNK</h2>
  <p class="muted">Pengingat pajak tahunan dan pajak 5 tahunan ditampilkan secara terpisah.</p>

  ${alerts.length?alerts.map(a=>`
   <div class="alert-item ${a.days<0?"overdue":""}">
    <strong>${esc(a.vehicle.plate)} — ${a.type}</strong><br>
    ${a.days<0?"Terlambat "+Math.abs(a.days)+" hari":a.days===0?"Jatuh tempo hari ini":"Jatuh tempo "+a.days+" hari lagi"}
    · Tanggal: ${esc(a.date)}<br>
    <button class="secondary" style="margin-top:8px" onclick="detail('${a.vehicle.id}')">Lihat Kendaraan</button>
   </div>`).join(""):`<div class="alert-item safe">Belum ada pengingat pajak H-7 atau pajak yang terlambat.</div>`}
 </div>

 <div class="panel" style="margin-top:20px">
  <h2>🚗 Notifikasi Peminjam Kendaraan</h2>
  <p class="muted">
   Pengajuan peminjaman kendaraan yang menunggu persetujuan.
  </p>

  <div style="font-size:14px;font-weight:bold;color:#E41458;margin-bottom:12px">
   ${pending.length} Pengajuan Menunggu Persetujuan
  </div>

  ${pending.length?pending.map(b=>`
   <div class="alert-item">
    <strong>${esc(b.borrower)}</strong><br>
    Tanggal: ${esc(b.date)} · Pukul: ${esc(b.time)}<br>
    Kendaraan: ${esc(b.vehicleType)}<br>
    Driver: ${esc(b.driver)}<br>
    Keperluan: ${esc(b.purpose)}<br>
    <span style="color:#E41458;font-weight:bold">
     ${esc(b.status)}
    </span>
   </div>
  `).join(""):`
   <div class="alert-item safe">
    Belum ada pengajuan peminjaman kendaraan baru.
   </div>
  `}

  <button class="primary" onclick="renderBorrowing()">
   Buka Data Peminjaman
  </button>
 </div>
 `;
}


function renderVehicles(){
 setActive(1);
 document.getElementById("main").innerHTML=`
 <h1>Data Kendaraan</h1>
 <p class="muted">Klik nomor polisi untuk membuka detail kendaraan.</p>
 <div class="panel">
  <div class="toolbar">
   <input id="search" placeholder="Cari nomor polisi, merek, tipe, atau unit..." oninput="filterList()">
   <button class="primary" onclick="vehicleForm()">+ Tambah Kendaraan</button>
  </div>
  <div id="list"></div>
 </div>`;
 drawList(vehicles);
}


function drawList(data){
 const target=document.getElementById("list");
 if(!target)return;

 if(!data.length){
  target.innerHTML='<p class="muted">Belum ada data kendaraan.</p>';
  return;
 }

 target.innerHTML=`
 <div class="table-wrap">
 <table>
 <thead>
 <tr>
  <th>No.</th>
  <th>Nomor Polisi</th>
  <th>Jenis</th>
  <th>Merek / Tipe</th>
  <th>Unit Kerja</th>
  <th>Kondisi</th>
  <th>Aksi</th>
 </tr>
 </thead>
 <tbody>
 ${data.map((v,i)=>`
 <tr>
  <td>${i+1}</td>
  <td><span class="plate" onclick="detail('${v.id}')">${esc(v.plate)}</span></td>
  <td>${esc(v.type)}</td>
  <td>${esc(v.brand)} ${esc(v.model)}</td>
  <td>${esc(v.unit)}</td>
  <td>${esc(v.condition)}</td>
  <td>
   <button type="button"
    onclick="deleteVehicle('${v.id}')"
    style="background:#E41458;color:white;border:0;border-radius:6px;padding:7px 12px;font-weight:bold;cursor:pointer">
    Hapus
   </button>
  </td>
 </tr>
 `).join("")}
 </tbody>
 </table>
 </div>`;
}

function deleteVehicle(id){

 if(!confirm("Yakin ingin menghapus kendaraan ini?")) return;

 const previous = vehicles;

 vehicles = vehicles.filter(v => String(v.id) !== String(id));

 if(!saveData()){
  vehicles = previous;
  return;
 }

 alert("Data kendaraan berhasil dihapus.");

 renderVehicles();
}


function filterList(){
 const q=document.getElementById("search").value.toLowerCase();
 drawList(vehicles.filter(v=>
 [v.plate,v.type,v.brand,v.model,v.unit].some(x=>String(x||"").toLowerCase().includes(q))
 ));
}

function field(label,id,value="",type="text",required=false){
 return `<label class="field">${label}<input id="${id}" type="${type}" value="${esc(value)}" ${required?"required":""}></label>`;
}
function markVehicleFileDelete(key){
 const input=document.getElementById("delete_"+key);
 if(!input)return;

 input.value="1";

 const status=document.getElementById("status_"+key);
 if(status)status.textContent="File akan dihapus setelah disimpan.";
}


function vehicleForm(id){
 const v=id?vehicles.find(x=>x.id===id)||{}:{};

 function fileControl(key,label,file){
  return `
   <label class="field">${label}
    <input id="${key}" type="file" accept="${key==="photo"?"image/*":"application/pdf,image/*"}">
    <small class="muted">${file?"File tersedia: "+esc(file.name):"Belum ada file."}</small>
    <input type="hidden" id="delete_${key}" value="">
    <span id="status_${key}" class="muted"></span>
    ${file?`<button class="danger" type="button" onclick="markVehicleFileDelete('${key}')">Hapus ${label}</button>`:""}
   </label>`;
 }

 document.getElementById("main").innerHTML=`
 <h1>${id?"Edit":"Tambah"} Kendaraan</h1>
 <div class="panel">
 <form data-id="${id||""}" onsubmit="saveVehicle(event)">

 <h3>Identitas Kendaraan</h3>
 <div class="form-grid">
 ${field("Nomor Polisi","plate",v.plate,"text",true)}

 <label class="field">Jenis Kendaraan
 <input id="type" list="types" value="${esc(v.type||"")}" required placeholder="Pilih atau ketik jenis kendaraan">
 <datalist id="types">
 <option>Mobil Penumpang</option><option>SUV</option><option>Minibus</option><option>Van</option><option>Bus</option><option>Sepeda Motor</option><option>Ambulans</option><option>Truk</option><option>Kendaraan Khusus Lainnya</option><option>Kendaraan Operasional Lainnya</option>
 </datalist></label>

 ${field("Merek","brand",v.brand)}
 ${field("Tipe / Model","model",v.model)}
 ${field("Tahun Pembuatan","year",v.year,"number")}
 ${field("Warna","color",v.color)}
 ${field("Nomor Rangka","chassis",v.chassis)}
 ${field("Nomor Mesin","engine",v.engine)}
 ${field("Isi Silinder","cylinder",v.cylinder)}
 ${field("Bahan Bakar","fuel",v.fuel)}
 ${field("Nomor BPKB","bpkbNumber",v.bpkbNumber)}
 ${field("Unit Kerja","unit",v.unit||currentUnit)}

 <label class="field">Kondisi
 <select id="condition">
 ${["Baik","Perlu Perbaikan","Tidak Beroperasi"].map(x=>`<option ${v.condition===x?"selected":""}>${x}</option>`).join("")}
 </select>
 </label>

 ${field("Keterangan","notes",v.notes)}
 </div>

 <h3 class="section-title">Pajak Tahunan</h3>
 <div class="form-grid">
 ${field("Jatuh Tempo Pajak Tahunan","taxAnnual",v.taxAnnual,"date")}
 <label class="field">Status Pajak Tahunan
 <select id="annualStatus">
 ${["Belum Dibayar","Sudah Dibayar"].map(x=>`<option ${v.annualStatus===x?"selected":""}>${x}</option>`).join("")}
 </select></label>
 ${field("Tanggal Pembayaran","annualPaymentDate",v.annualPaymentDate,"date")}
 ${field("Biaya Pajak Tahunan (Rp)","annualCost",v.annualCost,"number")}
 <label class="field">Bukti Pembayaran Pajak
 <input id="annualReceipt" type="file" accept="application/pdf,image/*">
 <small class="muted">PDF atau foto, maksimal 5 MB.</small>
 </label>
 </div>

 <h3 class="section-title">Pajak 5 Tahunan</h3>
 <div class="form-grid">
 ${field("Jatuh Tempo Pajak 5 Tahunan","taxFiveYear",v.taxFiveYear,"date")}
 <label class="field">Status Pajak 5 Tahunan
 <select id="fiveYearStatus">
 ${["Belum Diproses","Sudah Diperpanjang"].map(x=>`<option ${v.fiveYearStatus===x?"selected":""}>${x}</option>`).join("")}
 </select></label>
 ${field("Tanggal Penyelesaian","fiveYearCompletionDate",v.fiveYearCompletionDate,"date")}
 ${field("Biaya Pajak 5 Tahunan (Rp)","fiveYearCost",v.fiveYearCost,"number")}
 <label class="field">Upload STNK Terbaru
 <input id="stnkLatest" type="file" accept="application/pdf,image/*">
 <small class="muted">PDF atau foto, maksimal 5 MB.</small>
 </label>
 </div>

 <h3 class="section-title">Foto & Dokumen Kendaraan</h3>
 <div class="form-grid">
 ${fileControl("photo","Foto Kendaraan",v.photo)}
 ${fileControl("stnk","Dokumen STNK",v.stnk)}
 ${fileControl("bpkb","Dokumen BPKB",v.bpkb)}
 </div>

 <p class="muted">File kosong berarti file lama tetap digunakan, kecuali tombol Hapus dipilih. Maksimal 5 MB per file.</p>

 <button class="primary" type="submit">Simpan Data</button>
 <button class="secondary" type="button" onclick="renderVehicles()">Batal</button>

 </form>
 </div>`;
}


function readFile(file){
 return new Promise((resolve,reject)=>{
  if(!file){resolve(null);return;}
  if(file.size>5*1024*1024){reject(new Error("Ukuran maksimal 5 MB per file."));return;}
  const reader=new FileReader();
  reader.onload=()=>resolve({name:file.name,type:file.type,data:reader.result});
  reader.onerror=()=>reject(new Error("File tidak dapat dibaca."));
  reader.readAsDataURL(file);
 });
}


async function saveVehicle(e){
 e.preventDefault();

 const form=e.target;
 const id=form.dataset.id||null;
 const old=vehicles.find(x=>x.id===id)||{};

 try{
  const plate=document.getElementById("plate").value.trim().toUpperCase();

  if(vehicles.some(v=>v.plate===plate&&v.id!==id)){
   alert("Nomor polisi sudah terdaftar.");
   return;
  }

  const getVehicleFile=async key=>{
   if(document.getElementById("delete_"+key).value==="1")return null;
   return await readFile(document.getElementById(key).files[0])||old[key]||null;
  };

  const photo=await getVehicleFile("photo");
  const stnk=await getVehicleFile("stnk");
  const bpkb=await getVehicleFile("bpkb");

  const annualReceipt=await readFile(document.getElementById("annualReceipt").files[0])||old.annualReceipt||null;
  const stnkLatest=await readFile(document.getElementById("stnkLatest").files[0])||old.stnkLatest||null;

  const v={
   ...old,
   id:id||crypto.randomUUID(),
   plate,
   type:document.getElementById("type").value,
   brand:document.getElementById("brand").value,
   model:document.getElementById("model").value,
   year:document.getElementById("year").value,
   color:document.getElementById("color").value,
   chassis:document.getElementById("chassis").value,
   engine:document.getElementById("engine").value,
   cylinder:document.getElementById("cylinder").value,
   fuel:document.getElementById("fuel").value,
   bpkbNumber:document.getElementById("bpkbNumber").value,
   unit:document.getElementById("unit").value,
   condition:document.getElementById("condition").value,
   notes:document.getElementById("notes").value,

   taxAnnual:document.getElementById("taxAnnual").value,
   annualStatus:document.getElementById("annualStatus").value,
   annualPaymentDate:document.getElementById("annualPaymentDate").value,
   annualCost:Number(document.getElementById("annualCost").value)||0,
   annualReceipt,

   taxFiveYear:document.getElementById("taxFiveYear").value,
   fiveYearStatus:document.getElementById("fiveYearStatus").value,
   fiveYearCompletionDate:document.getElementById("fiveYearCompletionDate").value,
   fiveYearCost:Number(document.getElementById("fiveYearCost").value)||0,
   stnkLatest,

   photo,
   stnk,
   bpkb
  };

  await saveVehicleToSupabase(v);

  vehicles=id
   ?vehicles.map(x=>x.id===id?v:x)
   :[...vehicles,v];

  alert("Data kendaraan berhasil disimpan.");
  detail(v.id);

 }catch(err){
  console.error(err);
  alert("Gagal menyimpan data kendaraan: "+err.message);
 }
}


function detail(id){
 const v=vehicles.find(x=>x.id===id);
 if(!v)return;
 setActive(1);
 const annual=reminderStatus(v.taxAnnual),five=reminderStatus(v.taxFiveYear);
 const info=[
 ["Nomor Polisi",v.plate],["Jenis Kendaraan",v.type],["Merek",v.brand],["Tipe / Model",v.model],
 ["Tahun Pembuatan",v.year],["Warna",v.color],["Nomor Rangka",v.chassis],["Nomor Mesin",v.engine],
 ["Isi Silinder",v.cylinder],["Bahan Bakar",v.fuel],["Nomor BPKB",v.bpkbNumber],
 ["Unit Kerja",v.unit],["Kondisi",v.condition],["Keterangan",v.notes]
 ];
 document.getElementById("main").innerHTML=`
 <div class="toolbar">
 <button class="secondary" onclick="renderVehicles()">← Kembali</button>
 <button class="primary" onclick="vehicleForm('${v.id}')">Edit Kendaraan</button>
 <button class="primary" onclick="recordPDF('${v.id}')">📄 Download Profil Kendaraan (PDF)</button>
<button class="secondary" onclick="downloadVehicleZIP('${v.id}')">📦 Download Dokumen & Foto (ZIP)</button>
 <button class="danger" onclick="removeVehicle('${v.id}')">Hapus</button>
 </div>
 <h1>Detail Kendaraan</h1>
 <div class="panel detail-grid">
 <div>${v.photo?`<img class="vehicle-photo" src="${v.photo.url || v.photo.data}" alt="Foto kendaraan">`:`<div class="photo-placeholder">Belum ada foto kendaraan</div>`}
 <p><strong>${esc(v.plate)}</strong></p></div>
 <div><h2>Identitas Kendaraan</h2><div class="info-grid">
 ${info.map(([k,val])=>`<div class="info"><small>${k}</small><strong>${esc(val||"-")}</strong></div>`).join("")}
 </div></div></div>
 <div class="panel"><h2>Pengingat Pajak Kendaraan</h2><div class="info-grid">
 <div class="info"><small>Pajak Tahunan</small><strong>${esc(v.taxAnnual||"Belum diisi")}</strong><br><span class="badge ${annual.className}">${annual.label}</span><p>Status: ${esc(v.annualStatus||"Belum Dibayar")}</p></div>
 <div class="info"><small>Pajak 5 Tahunan</small><strong>${esc(v.taxFiveYear||"Belum diisi")}</strong><br><span class="badge ${five.className}">${five.label}</span><p>Status: ${esc(v.fiveYearStatus||"Belum Diproses")}</p></div>
 </div></div>
 <div class="panel"><h2>Arsip Dokumen Kendaraan</h2>
 ${documentRow("STNK",v.stnk,"stnk",id)}${documentRow("BPKB",v.bpkb,"bpkb",id)}
 </div>`;
}

function documentRow(name,file,key,id){
 return `<div class="doc-row"><div><strong>${name}</strong><br><small class="muted">${file?esc(file.name):"Belum diunggah"}</small></div>
 <div class="doc-actions">${file?`<button class="secondary" onclick="viewDoc('${id}','${key}')">Lihat</button><button class="primary" onclick="downloadDoc('${id}','${key}')">Unduh PDF</button>`:"<span class='muted'>Belum tersedia</span>"}</div></div>`;
}


async function viewDoc(id,key){
 const v=vehicles.find(x=>x.id===id);
 const f=v?.[key];

 if(!f)return;

 const w=window.open("about:blank","_blank");

 if(!w){
  alert("Izinkan pop-up browser untuk melihat dokumen.");
  return;
 }

 try{
  let url;

  if(f.path){
   const {data,error}=await supabaseClient.storage
    .from("vehicle-documents")
    .createSignedUrl(f.path,300);

   if(error)throw error;
   url=data.signedUrl;
  }else if(f.data){
   url=f.data;
  }else{
   throw new Error("Lokasi dokumen tidak ditemukan.");
  }

  w.location.href=url;

 }catch(err){
  w.close();
  console.error("Gagal membuka dokumen:",err);
  alert("Gagal membuka dokumen: "+err.message);
 }
}

async function downloadDoc(id,key){
 const v=vehicles.find(x=>x.id===id);
 const f=v?.[key];

 if(!f)return;

 try{
  let blob;

  if(f.path){
   const {data,error}=await supabaseClient.storage
    .from("vehicle-documents")
    .download(f.path);

   if(error)throw error;
   blob=data;
  }else if(f.data){
   const response=await fetch(f.data);
   if(!response.ok)throw new Error("File tidak dapat dibaca.");
   blob=await response.blob();
  }else{
   throw new Error("Lokasi file tidak ditemukan.");
  }

  if(f.type==="application/pdf"){
   const url=URL.createObjectURL(blob);
   const a=document.createElement("a");
   a.href=url;
   a.download=f.name||key+"-"+v.plate+".pdf";
   document.body.appendChild(a);
   a.click();
   a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
   return;
  }

  if(!window.jspdf){
   throw new Error("Fitur PDF memerlukan koneksi internet.");
  }

  const reader=new FileReader();

  reader.onload=function(){
   const {jsPDF}=window.jspdf;
   const doc=new jsPDF();
   const format=f.type?.includes("png")?"PNG":"JPEG";

   doc.text(key.toUpperCase()+" - "+v.plate,15,15);
   doc.addImage(reader.result,format,15,25,180,240,"","FAST");
   doc.save(key+"-"+v.plate+".pdf");
  };

  reader.readAsDataURL(blob);

 }catch(err){
  console.error("Gagal mengunduh dokumen:",err);
  alert("Gagal mengunduh dokumen: "+err.message);
 }
}


function buildVehiclePDF(v){
 if(!window.jspdf)throw new Error("Pustaka PDF belum tersedia. Periksa koneksi internet.");

 const {jsPDF}=window.jspdf;
 const doc=new jsPDF();
 const pageWidth=doc.internal.pageSize.getWidth();
 const margin=15;
 const contentWidth=pageWidth-(margin*2);
 const assignedPIC=pics.filter(p=>(p.vehicles||[]).includes(v.id));

 // HEADER
 doc.setFillColor(20,43,70);
 doc.rect(0,0,pageWidth,32,"F");
 doc.setTextColor(255,255,255);
 doc.setFontSize(19);
 doc.setFont("helvetica","bold");
 doc.text("SIMFleet",margin,14);
 doc.setFontSize(10);
 doc.setFont("helvetica","normal");
 doc.text("One System, Smarter Fleet Management",margin,22);

 doc.setTextColor(35,50,65);
 doc.setFontSize(16);
 doc.setFont("helvetica","bold");
 doc.text("PROFIL KENDARAAN",margin,44);

 doc.setFontSize(11);
 doc.text("Nomor Polisi: "+(v.plate||"-"),margin,53);

 let y=64;

 function section(title){
  if(y>260){doc.addPage();y=20;}
  doc.setFillColor(232,238,244);
  doc.rect(margin,y,contentWidth,8,"F");
  doc.setTextColor(20,43,70);
  doc.setFont("helvetica","bold");
  doc.setFontSize(10);
  doc.text(title,margin+3,y+5.5);
  y+=14;
 }

 function line(label,value){
  const text=String(value||"-");
  const lines=doc.splitTextToSize(label+": "+text,contentWidth-4);
  if(y+(lines.length*6)>280){doc.addPage();y=20;}
  doc.setFont("helvetica","normal");
  doc.setFontSize(9);
  doc.setTextColor(45,55,65);
  doc.text(lines,margin+2,y);
  y+=lines.length*6+1;
 }

 section("IDENTITAS KENDARAAN");
 [
  ["Nomor Polisi",v.plate],
  ["Jenis Kendaraan",v.type],
  ["Merek",v.brand],
  ["Tipe / Model",v.model],
  ["Tahun Pembuatan",v.year],
  ["Warna",v.color],
  ["Nomor Rangka",v.chassis],
  ["Nomor Mesin",v.engine],
  ["Isi Silinder",v.cylinder],
  ["Bahan Bakar",v.fuel],
  ["Nomor BPKB",v.bpkbNumber],
  ["Unit Kerja",v.unit],
  ["Kondisi",v.condition],
  ["Keterangan",v.notes]
 ].forEach(([k,val])=>line(k,val));

 section("PAJAK DAN STNK");
 [
  ["Jatuh Tempo Pajak Tahunan",v.taxAnnual],
  ["Status Pajak Tahunan",v.annualStatus],
  ["Jatuh Tempo Pajak 5 Tahunan",v.taxFiveYear],
  ["Status Pajak 5 Tahunan",v.fiveYearStatus]
 ].forEach(([k,val])=>line(k,val));

 section("PENANGGUNG JAWAB KENDARAAN");
 if(assignedPIC.length){
  assignedPIC.forEach(p=>line("Nama PIC",p.name));
 }else{
  line("PIC","Belum ditugaskan");
 }

 section("STATUS DOKUMEN");
 line("Foto Kendaraan",v.photo?"Tersedia":"Belum tersedia");
 line("Dokumen STNK",v.stnk?v.stnk.name:"Belum diunggah");
 line("Dokumen BPKB",v.bpkb?v.bpkb.name:"Belum diunggah");

 // FOTO KENDARAAN
 if(v.photo){
  doc.addPage();
  doc.setFontSize(14);
  doc.setFont("helvetica","bold");
  doc.text("FOTO KENDARAAN",margin,20);
  doc.setFontSize(10);
  doc.text("Nomor Polisi: "+(v.plate||"-"),margin,28);

  try{
   const format=(v.photo.type||"").includes("png")?"PNG":"JPEG";
   const props=doc.getImageProperties(v.photo.data);
   const maxW=contentWidth;
   const maxH=220;
   const ratio=Math.min(maxW/props.width,maxH/props.height);
   const w=props.width*ratio;
   const h=props.height*ratio;
   doc.addImage(v.photo.data,format,(pageWidth-w)/2,38,w,h,"","FAST");
  }catch(e){
   doc.setFont("helvetica","normal");
   doc.text("Foto tidak dapat ditampilkan dalam PDF. Gunakan paket ZIP untuk mengambil foto asli.",margin,42);
  }
 }

 // FOOTER SELURUH HALAMAN
 const total=doc.getNumberOfPages();
 for(let i=1;i<=total;i++){
  doc.setPage(i);
  doc.setFontSize(8);
  doc.setTextColor(120,130,140);
  doc.text(
   "SIMFleet | Dicetak: "+new Date().toLocaleString("id-ID"),
   margin,290
  );
  doc.text("Halaman "+i+" / "+total,pageWidth-margin,290,{align:"right"});
 }

 return doc;
}

function recordPDF(id){
 const v=vehicles.find(x=>x.id===id);
 if(!v)return;

 try{
  const doc=buildVehiclePDF(v);
  doc.save("Profil-Kendaraan-"+v.plate+".pdf");
 }catch(e){
  alert("PDF gagal dibuat: "+e.message);
 }
}

// ==================================
// DOWNLOAD SELURUH DATA PER KENDARAAN
// ==================================

async function downloadVehicleZIP(id){
 const v=vehicles.find(x=>x.id===id);
 if(!v)return;

 if(!window.JSZip){
  alert("Fitur ZIP belum tersedia. Periksa koneksi internet lalu coba kembali.");
  return;
 }

 try{
  const zip=new JSZip();
  const safePlate=String(v.plate||"kendaraan").replace(/[^a-zA-Z0-9_-]/g,"_");

  // 1. PDF PROFIL KENDARAAN
  const pdf=buildVehiclePDF(v);
  zip.file("Profil-Kendaraan-"+safePlate+".pdf",pdf.output("blob"));

  // 2. FOTO DAN DOKUMEN ASLI
  const addOriginalFile=async(folder,file,fallbackName)=>{
   if(!file||!file.data)return;

   const response=await fetch(file.data);
   const blob=await response.blob();
   const filename=String(file.name||fallbackName).replace(/[\\/:*?"<>|]/g,"_");
   zip.folder(folder).file(filename,blob);
  };

  await addOriginalFile("Foto Kendaraan",v.photo,"Foto-Kendaraan");
  await addOriginalFile("Dokumen STNK",v.stnk,"STNK");
  await addOriginalFile("Dokumen BPKB",v.bpkb,"BPKB");

  // 3. DATA KENDARAAN DAN PIC
  const assignedPIC=pics.filter(p=>(p.vehicles||[]).includes(v.id));

  const vehicleData={
   aplikasi:"SIMFleet",
   tanggalDownload:new Date().toISOString(),
   kendaraan:{
    ...v,
    photo:v.photo?{
     name:v.photo.name,
     type:v.photo.type
    }:null,
    stnk:v.stnk?{
     name:v.stnk.name,
     type:v.stnk.type
    }:null,
    bpkb:v.bpkb?{
     name:v.bpkb.name,
     type:v.bpkb.type
    }:null
   },
   pic:assignedPIC
  };

  zip.file(
   "Data-Kendaraan.json",
   JSON.stringify(vehicleData,null,2)
  );

  // 4. BUAT FILE ZIP
  const content=await zip.generateAsync({
   type:"blob",
   compression:"DEFLATE",
   compressionOptions:{level:5}
  });

  const url=URL.createObjectURL(content);
  const link=document.createElement("a");
  link.href=url;
  link.download="SIMFleet-"+safePlate+".zip";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(()=>URL.revokeObjectURL(url),1500);

  alert("Paket data kendaraan berhasil dibuat.");

 }catch(e){
  alert("Download ZIP gagal: "+e.message);
 }
}
async function removeVehicle(id){
 const v=vehicles.find(x=>x.id===id);
 if(!v||!confirm("Hapus data kendaraan "+v.plate+"?"))return;

 try{
  const {error}=await supabaseClient
   .from("vehicles")
   .delete()
   .eq("id",id);

  if(error)throw error;

  const previousVehicles=vehicles;
  const previousPics=JSON.stringify(pics);

  vehicles=vehicles.filter(x=>x.id!==id);

  pics=pics.map(p=>{
   if(!(p.vehicles||[]).includes(id))return p;
   return {
    ...p,
    vehicles:p.vehicles.filter(x=>x!==id),
    history:[...(p.history||[]),{
     vehicleId:id,
     plate:v.plate,
     action:"Kendaraan dihapus dari data",
     date:new Date().toISOString()
    }]
   };
  });

  if(!saveData()){
   vehicles=previousVehicles;
   pics=JSON.parse(previousPics);
   return;
  }

  savePICData();
  renderVehicles();

  alert("Data kendaraan berhasil dihapus dari database.");
 }catch(err){
  console.error(err);
  alert("Gagal menghapus kendaraan: "+err.message);
 }
}

// =====================
// MODUL PIC KENDARAAN
// =====================


function renderPIC(){
 setActive(2);
 document.getElementById("main").innerHTML=`
 <h1>Data Driver</h1>
 <p class="muted">Kelola data pengemudi kendaraan operasional dan riwayat penugasannya.</p>
 <div class="panel">
  <h3>Tambah Driver</h3>
  <div class="toolbar">
   <input id="picName" placeholder="Masukkan nama driver">
   <button class="primary" onclick="addPIC()">+ Tambah Driver</button>
  </div>
  <p class="muted">Data yang dicatat adalah nama driver dan kendaraan yang menjadi tanggung jawabnya.</p>
 </div>
 <div class="panel">
  <h3>Daftar Driver</h3>
  <div id="picList"></div>
 </div>`;
 drawPICList();
}



function addPIC(){
 const input=document.getElementById("picName");
 const name=input.value.trim();

 if(!name){
  alert("Masukkan nama Driver terlebih dahulu.");
  return;
 }

 if(pics.some(p=>p.name.toLowerCase()===name.toLowerCase())){
  alert("Nama Driver tersebut sudah terdaftar.");
  return;
 }

 const pic={
  id:"pic_"+Date.now(),
  name,
  vehicles:[],
  history:[]
 };

 pics.push(pic);

 if(!savePICData()){
  pics.pop();
  return;
 }

 input.value="";
 drawPICList();
}


function drawPICList(){
 const target=document.getElementById("picList");
 if(!target)return;

 if(!pics.length){
  target.innerHTML='<p class="muted">Belum ada Driver yang terdaftar.</p>';
  return;
 }

 target.innerHTML=`<div class="table-wrap"><table>
 <thead>
  <tr>
   <th>No.</th>
   <th>Nama Driver</th>
   <th>Jumlah Kendaraan</th>
   <th>Aksi</th>
  </tr>
 </thead>
 <tbody>
  ${pics.map((p,i)=>`<tr>
   <td>${i+1}</td>
   <td><strong>${esc(p.name)}</strong></td>
   <td>${(p.vehicles||[]).length}</td>
   <td>
    <button class="primary" onclick="managePIC('${esc(p.id)}')">Kelola Driver</button>
    <button
     type="button"
     onclick="window.deletePIC('${esc(p.id)}')"
     title="Hapus Driver"
     style="background:transparent!important;border:none!important;box-shadow:none!important;color:#ff0000!important;font-size:14px!important;font-weight:900!important;padding:4px!important;cursor:pointer">
     🗑
    </button>
   </td>
  </tr>`).join("")}
 </tbody>
 </table></div>`;
}

window.deletePIC=function(id){
 const index=pics.findIndex(p=>String(p.id)===String(id));

 if(index===-1){
  alert("Data Driver tidak ditemukan.");
  return;
 }

 const p=pics[index];
 const jumlahKendaraan=(p.vehicles||[]).length;

 const pesan=
  "Yakin ingin menghapus Driver "+p.name+"?\n\n"+
  "Jumlah kendaraan yang ditugaskan: "+jumlahKendaraan+
  "\n\nRiwayat penugasan Driver ini juga akan terhapus.";

 if(!confirm(pesan))return;

 const deleted=pics.splice(index,1)[0];

 if(!savePICData()){
  pics.splice(index,0,deleted);
  drawPICList();
  return;
 }

 drawPICList();
};


function managePIC(id){
 const p=pics.find(x=>x.id===id);
 if(!p)return;
 setActive(2);
 const assigned=(p.vehicles||[]).map(vehicleId=>vehicles.find(v=>v.id===vehicleId)).filter(Boolean);
 const history=[...(p.history||[])].reverse();
 document.getElementById("main").innerHTML=`
 <div class="toolbar"><button class="secondary" onclick="renderPIC()">← Kembali ke Daftar PIC</button></div>
 <h1>${esc(p.name)}</h1>
 <div class="panel">
  <h3>Penugasan Kendaraan</h3>
  <div class="toolbar">
   <select id="assignVehicle">
    <option value="">Pilih kendaraan untuk PIC ini</option>
    ${vehicles.filter(v=>!pics.some(other=>other.id!==id&&(other.vehicles||[]).includes(v.id))).map(v=>`<option value="${v.id}">${esc(v.plate)} — ${esc(v.brand)} ${esc(v.model)}</option>`).join("")}
   </select>
   <button class="primary" onclick="assignVehicle('${id}')">+ Tugaskan Kendaraan</button>
  </div>
  <div id="picVehicles"></div>
 </div>
 <div class="panel">
  <h3>Riwayat Penugasan</h3>
  ${history.length?history.map(h=>`
   <div class="history-item">
    <strong>${esc(h.plate||"-")}</strong><br>
    ${esc(h.action)}<br>
    <span class="muted">${new Date(h.date).toLocaleString("id-ID")}</span>
   </div>`).join(""):'<p class="muted">Belum ada riwayat penugasan.</p>'}
 </div>`;
 drawPICVehicles(id);
}

function assignVehicle(picId){
 const p=pics.find(x=>x.id===picId);
 const select=document.getElementById("assignVehicle");
 const vehicleId=select.value;
 if(!p||!vehicleId){alert("Pilih kendaraan terlebih dahulu.");return;}
 const v=vehicles.find(x=>x.id===vehicleId);
 if(!v){alert("Data kendaraan tidak ditemukan.");return;}

 const existing=pics.find(other=>(other.vehicles||[]).includes(vehicleId));
 if(existing){alert("Kendaraan ini masih ditugaskan kepada PIC "+existing.name+". Lepaskan penugasan sebelumnya terlebih dahulu.");return;}

 p.vehicles=p.vehicles||[];
 p.history=p.history||[];
 p.vehicles.push(vehicleId);
 p.history.push({vehicleId,plate:v.plate,action:"Penugasan PIC",date:new Date().toISOString()});
 if(!savePICData()){p.vehicles=p.vehicles.filter(x=>x!==vehicleId);p.history.pop();return;}
 managePIC(picId);
}

function drawPICVehicles(picId){
 const p=pics.find(x=>x.id===picId);
 const target=document.getElementById("picVehicles");
 if(!p||!target)return;
 const assigned=(p.vehicles||[]).map(id=>vehicles.find(v=>v.id===id)).filter(Boolean);
 if(!assigned.length){target.innerHTML='<p class="muted">Belum ada kendaraan yang ditugaskan kepada PIC ini.</p>';return;}
 target.innerHTML=`<div class="table-wrap"><table>
 <thead><tr><th>No.</th><th>Nomor Polisi</th><th>Merek / Tipe</th><th>Unit Kerja</th><th>Aksi</th></tr></thead>
 <tbody>${assigned.map((v,i)=>`<tr>
 <td>${i+1}</td><td><strong>${esc(v.plate)}</strong></td>
 <td>${esc(v.brand)} ${esc(v.model)}</td><td>${esc(v.unit)}</td>
 <td><button class="danger" onclick="removePICVehicle('${p.id}','${v.id}')">Lepaskan PIC</button></td>
 </tr>`).join("")}</tbody></table></div>`;
}

function removePICVehicle(picId,vehicleId){
 const p=pics.find(x=>x.id===picId);
 const v=vehicles.find(x=>x.id===vehicleId);
 if(!p||!v)return;
 if(!confirm("Lepaskan kendaraan "+v.plate+" dari PIC "+p.name+"?"))return;
 const oldVehicles=[...p.vehicles];
 const oldHistory=[...(p.history||[])];
 p.vehicles=p.vehicles.filter(x=>x!==vehicleId);
 p.history.push({vehicleId,plate:v.plate,action:"Penugasan dilepaskan",date:new Date().toISOString()});
 if(!savePICData()){p.vehicles=oldVehicles;p.history=oldHistory;return;}
 managePIC(picId);
}

// =====================
// MODUL PAJAK & STNK
// =====================


function renderTaxPage(){

 setActive(7);

 const data=vehicles.filter(v=>
  sameUnit(v.unit,currentUnit) ||
  sameUnit(v.unitKerja,currentUnit)
 );

 function daysUntil(date){
  if(!date)return null;
  const today=new Date();
  today.setHours(0,0,0,0);
  const target=new Date(date+"T00:00:00");
  return Math.round((target-today)/86400000);
 }

 const annual=data.filter(v=>v.taxAnnual);
 const fiveYear=data.filter(v=>v.taxFiveYear);

 const annualUnpaid=annual.filter(v=>
  v.annualStatus!=="Sudah Dibayar"
 ).length;

 const fiveYearUnpaid=fiveYear.filter(v=>
  v.fiveYearStatus!=="Sudah Diperpanjang"
 ).length;

 const allDates=data.flatMap(v=>[
  {vehicle:v,date:v.taxAnnual,type:"Pajak Tahunan",status:v.annualStatus},
  {vehicle:v,date:v.taxFiveYear,type:"Pajak 5 Tahunan",status:v.fiveYearStatus}
 ]).filter(x=>x.date);

 const upcoming=allDates.filter(x=>{
  const d=daysUntil(x.date);
  return d>=0&&d<=30;
 }).length;

 const overdue=allDates.filter(x=>
  daysUntil(x.date)<0
 ).length;

 const alerts=getAlerts();

 function statusText(date,status){
  if(status==="Sudah Dibayar"||status==="Sudah Diperpanjang"){
   return "Selesai";
  }

  const d=daysUntil(date);

  if(d===null)return "Belum Ada Jadwal";
  if(d<0)return "Terlambat";
  if(d===0)return "Jatuh Tempo Hari Ini";
  if(d===7)return "Pengingat H-7";
  return "Belum Jatuh Tempo";
 }

 function taxTable(rows,type){

  if(!rows.length){
   return "<p class='muted'>Belum ada data.</p>";
  }

  return `
  <div style="overflow-x:auto">
   <table>
    <thead>
     <tr>
      <th>No.</th>
      <th>Nomor Polisi</th>
      <th>Jatuh Tempo</th>
      <th>Status</th>
      <th>Aksi</th>
     </tr>
    </thead>
    <tbody>
     ${rows.map((v,i)=>{
      const date=type==="annual"?v.taxAnnual:v.taxFiveYear;
      const status=type==="annual"?v.annualStatus:v.fiveYearStatus;

      return `
       <tr>
        <td>${i+1}</td>
        <td>${esc(v.plate||v.nopol||"-")}</td>
        <td>${date?date.split("-").reverse().join("/"):"-"}</td>
        <td>${statusText(date,status)}</td>
        <td>
         <button class="secondary"
          onclick="detail('${esc(v.id)}')">
          Detail
         </button>
        </td>
       </tr>
      `;
     }).join("")}
    </tbody>
   </table>
  </div>`;
 }

 document.getElementById("main").innerHTML=`

 <h1>📋 Pajak & STNK Kendaraan</h1>
 <p class="muted">
  Pusat pemantauan administrasi pajak kendaraan Tim Kendaraan.
 </p>

 <div class="stats">
  <div class="stat">
   Total Kendaraan
   <strong>${data.length}</strong>
  </div>

  <div class="stat">
   Pajak Tahunan Belum Dibayar
   <strong>${annualUnpaid}</strong>
  </div>

  <div class="stat">
   Pajak 5 Tahunan Belum Diperpanjang
   <strong>${fiveYearUnpaid}</strong>
  </div>

  <div class="stat">
   Jatuh Tempo 30 Hari
   <strong>${upcoming}</strong>
  </div>

  <div class="stat">
   Pajak Terlambat
   <strong>${overdue}</strong>
  </div>
 </div>

 <div class="panel" style="margin-top:20px">
  <h3>🔔 Pengingat Pajak & STNK</h3>
  <p class="muted">
   Pengingat H-7, hari jatuh tempo, dan status keterlambatan.
  </p>

  ${alerts.length?alerts.map(a=>`
   <div class="alert-item ${a.days<0?"overdue":""}">
    <strong>${esc(a.vehicle.plate)} — ${esc(a.type)}</strong><br>
    Jatuh tempo: ${esc(a.date)}<br>
    ${a.days<0
     ?"Terlambat "+Math.abs(a.days)+" hari"
     :a.days===0
     ?"Jatuh tempo hari ini"
     :a.days===7
     ?"Pengingat H-7"
     :a.days+" hari lagi"}
    <br>
    <button class="secondary"
     style="margin-top:8px"
     onclick="detail('${esc(a.vehicle.id)}')">
     Buka Detail Kendaraan
    </button>
   </div>
  `).join(""):`
   <div class="alert-item safe">
    Belum ada pengingat pajak H-7 atau pajak yang terlambat.
   </div>
  `}
 </div>

 <div class="panel">
  <h3>📅 Data Pajak Tahunan</h3>
  ${taxTable(annual,"annual")}
 </div>

 <div class="panel">
  <h3>📑 Data Pajak 5 Tahunan</h3>
  ${taxTable(fiveYear,"fiveYear")}
 </div>

 <div class="panel">
  <h3>📚 Riwayat Pajak</h3>
  <p class="muted">
   Bagian ini akan menampilkan riwayat pembayaran,
   biaya pajak, bukti pembayaran, dan dokumen STNK terbaru.
  </p>
 </div>

 `;
}

function renderReports(){
 setActive();

 document.getElementById("main").innerHTML=`
 <h1>📊 Laporan SIMFleet</h1>
 <p class="muted">
 Pusat laporan dan rekapitulasi operasional kendaraan
 </p>

 <div class="panel">
  <h3>Filter Laporan</h3>

  <label>Jenis Laporan</label>
  <select id="reportType"
   onchange="
    generateReport();
    document.getElementById('maintenancePresentationAction').style.display=
    this.value==='maintenance'?'block':'none';
   ">
   <option value="maintenance">Laporan Pemeliharaan</option>
   <option value="fuel">Laporan BBM</option>
   <option value="toll">Laporan Tol</option>
   <option value="operational">Rekapitulasi Operasional</option>
  </select>

  <label>Periode Presentasi Pemeliharaan</label>
  <select id="reportPeriod"
   onchange="
    document.getElementById('reportMonthWrap').style.display=
    this.value==='yearly'?'none':'block';
   ">
   <option value="monthly">Bulanan</option>
   <option value="yearly">Tahunan (Januari–Desember)</option>
  </select>

  <label>Kendaraan</label>
  <select id="reportVehicle" onchange="generateReport()">
   <option value="all">Semua Kendaraan</option>
   ${vehicles.filter(v=>
    sameUnit(v.unit,currentUnit) ||
    sameUnit(v.unitKerja,currentUnit)
   ).map(v=>`
    <option value="${esc(v.id)}">
     ${esc(v.plate||v.nopol||"Kendaraan")}
    </option>
   `).join("")}
  </select>

  <div id="reportMonthWrap">
   <label>Bulan</label>
   <select id="reportMonth" onchange="generateReport()">
    ${Array.from({length:12},(_,i)=>`
     <option value="${String(i+1).padStart(2,"0")}"
      ${i+1===new Date().getMonth()+1?"selected":""}>
      ${new Date(new Date().getFullYear(),i,1)
       .toLocaleDateString("id-ID",{month:"long"})}
     </option>
    `).join("")}
   </select>
  </div>

  <label>Tahun</label>
  <input type="number" id="reportYear"
   value="${new Date().getFullYear()}"
   onchange="generateReport()">

  <div id="maintenancePresentationAction"
   style="margin-top:18px">
   <button class="primary"
    type="button"
    onclick="generateMaintenancePresentation()">
    🎞️ Buat Presentasi Pemeliharaan
   </button>
  </div>
 </div>

 <div class="panel">
  <h3>Hasil Laporan</h3>
  <div id="reportResult">
   <p class="muted">
    Memuat laporan...
   </p>
  </div>
 </div>
 `;
}


function changeReportType(){
 generateReport();
}


function generateReport(){

 const type=document.getElementById("reportType").value;
 const vehicleId=document.getElementById("reportVehicle").value;
 const month=document.getElementById("reportMonth").value;
 const year=Number(document.getElementById("reportYear").value);
 const result=document.getElementById("reportResult");

 if(!year || year<2000 || year>2100){
  result.innerHTML="<p class='muted'>Masukkan tahun laporan yang benar.</p>";
  return;
 }

 const isFuel=type==="fuel";
 const isToll=type==="toll";

 if(!isFuel && !isToll){
  result.innerHTML=`
   <p class="muted">
    Laporan ini akan kita aktifkan pada tahap berikutnya.
   </p>`;
  return;
 }

 // FUNGSI CETAK LAPORAN
 window.printOperationalReport=function(reportId){

  const reportElement=document.getElementById(reportId);

  if(!reportElement){
   alert("Laporan tidak ditemukan.");
   return;
  }

  const printWindow=window.open("","_blank");

  if(!printWindow){
   alert("Izinkan pop-up pada browser untuk mencetak laporan.");
   return;
  }

  const printContent=reportElement.cloneNode(true);

  printContent.querySelectorAll(".report-actions").forEach(el=>{
   el.remove();
  });

  printWindow.document.open();

  printWindow.document.write(`
   <!DOCTYPE html>
   <html lang="id">
   <head>
    <meta charset="UTF-8">
    <title>Laporan SIMFleet</title>

    <style>
     *{box-sizing:border-box}

     body{
      font-family:Arial,sans-serif;
      color:#222;
      margin:15mm;
      font-size:12px;
     }

     table{
      width:100%;
      border-collapse:collapse;
      table-layout:fixed;
      font-size:11px;
     }

     th,td{
      border:1px solid #b4b4b4;
      padding:9px 6px;
      text-align:center;
     }

     thead th,tfoot th{
      background:#f5f5f5 !important;
      -webkit-print-color-adjust:exact;
      print-color-adjust:exact;
     }

     h2{font-size:18px}
     h3{font-size:14px}

     @page{
      size:A4 portrait;
      margin:15mm;
     }
    </style>
   </head>

   <body>
    ${printContent.outerHTML}

    <script>
     window.onload=function(){
      window.focus();
      window.print();

      window.onafterprint=function(){
       window.close();
      };
     };
    <\/script>
   </body>
   </html>
  `);

  printWindow.document.close();
 };

 // ALIAS FUNGSI CETAK
 window.printFuelReport=window.printOperationalReport;
 window.printTollReport=window.printOperationalReport;

 const allVehicles=vehicles.filter(v=>
  sameUnit(v.unit,currentUnit) ||
  sameUnit(v.unitKerja,currentUnit)
 );

 const selectedVehicles=vehicleId==="all"
  ? allVehicles
  : allVehicles.filter(v=>String(v.id)===String(vehicleId));

 if(!selectedVehicles.length){
  result.innerHTML="<p class='muted'>Data kendaraan tidak ditemukan.</p>";
  return;
 }

 const monthName=new Date(year,Number(month)-1,1)
  .toLocaleDateString("id-ID",{month:"long"});

 const lastDay=new Date(year,Number(month),0).getDate();

 const endDate=new Date(year,Number(month)-1,lastDay)
  .toLocaleDateString("id-ID",{
   day:"numeric",
   month:"long",
   year:"numeric"
  });

 const data=isFuel?getFuelData():getTollData();

 const rupiah=value=>"Rp "+Number(value||0).toLocaleString("id-ID");

 const angka=value=>Number(value||0).toLocaleString("id-ID",{
  minimumFractionDigits:2,
  maximumFractionDigits:2
 });

 window.fuelReportsByVehicle={};
 window.tollReportsByVehicle={};

 let html="";
 let jumlahLaporan=0;

 selectedVehicles.forEach(vehicle=>{

  const id=String(vehicle.id);
  const plate=vehicle.plate||vehicle.nopol||"Kendaraan";
  const reportId=(isFuel?"fuel":"toll")+"-report-"+id;

  const filteredRows=data.filter(r=>
   sameUnit(r.unit,currentUnit) &&
   String(r.vehicleId)===id &&
   String(r.date||"").startsWith(year+"-"+month)
  );

  let rows=[];
  let totalLiters=0;
  let totalVolume=0;
  let totalCost=0;

  if(isFuel){

   rows=filteredRows.sort((a,b)=>
    String(a.date).localeCompare(String(b.date))
   );

   totalLiters=rows.reduce((sum,r)=>
    sum+Number(r.liters||0),0);

   totalCost=rows.reduce((sum,r)=>
    sum+Number(r.totalCost||0),0);

  }else{

   const grouped={};

   filteredRows.forEach(r=>{

    const cost=Number(r.cost||0);
    const key=String(r.date)+"_"+cost;

    if(!grouped[key]){
     grouped[key]={
      date:r.date,
      cost:cost,
      volume:0,
      totalCost:0
     };
    }

    grouped[key].volume++;
    grouped[key].totalCost+=cost;
   });

   rows=Object.values(grouped).sort((a,b)=>
    String(a.date).localeCompare(String(b.date))
   );

   totalVolume=rows.reduce((sum,r)=>
    sum+Number(r.volume||0),0);

   totalCost=rows.reduce((sum,r)=>
    sum+Number(r.totalCost||0),0);
  }

  const picName=getVehiclePICName(id)||
   filteredRows.find(r=>r.picName)?.picName||
   "-";

  const report={
   plate,
   monthName,
   year,
   endDate,
   rows,
   totalLiters,
   totalVolume,
   totalCost,
   picName
  };

  if(isFuel){
   window.fuelReportsByVehicle[id]=report;
  }else{
   window.tollReportsByVehicle[id]=report;
  }

  jumlahLaporan+=filteredRows.length;

  const title=isFuel
   ?"REKAPITULASI BBM KENDARAAN OPERASIONAL"
   :"REKAPITULASI TOL KENDARAAN OPERASIONAL";

  html+=`
   <div id="${esc(reportId)}" style="
    margin-bottom:35px;
    padding:25px;
    background:#fff;
    border:1px solid #e2e2e2;
    border-radius:8px;
   ">

    <div style="
     text-align:center;
     margin-bottom:22px;
     color:#222;
    ">
     <h2 style="
      font-size:18px;
      font-weight:700;
      margin:0 0 8px;
     ">
      ${title}
     </h2>

     <h3 style="
      font-size:14px;
      font-weight:600;
      margin:5px 0;
     ">
      ${esc(plate)} - ${esc(monthName.toUpperCase())} ${year}
     </h3>
    </div>

    ${rows.length?`
     <div style="overflow-x:auto">

      <table style="
       width:100%;
       min-width:${isFuel?"650px":"520px"};
       border-collapse:collapse;
       table-layout:fixed;
       font-size:13px;
       color:#222;
      ">

       ${isFuel?`
        <colgroup>
         <col style="width:20%">
         <col style="width:23%">
         <col style="width:23%">
         <col style="width:14%">
         <col style="width:20%">
        </colgroup>
       `:`
        <colgroup>
         <col style="width:30%">
         <col style="width:30%">
         <col style="width:15%">
         <col style="width:25%">
        </colgroup>
       `}

       <thead>
        <tr>
         ${isFuel?`
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Tanggal</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Jenis BBM</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Harga/Liter</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Liter</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Jumlah</th>
         `:`
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Tanggal</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Biaya Tol</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Volume</th>
          <th style="background:#f5f5f5;border:1px solid #b4b4b4;padding:10px 6px;text-align:center">Jumlah</th>
         `}
        </tr>
       </thead>

       <tbody>
        ${rows.map(r=>`
         <tr>
          <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${esc(r.date ? r.date.split("-").reverse().join("-") : "-")}</td>

          ${isFuel?`
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${esc(r.type)}</td>
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${rupiah(r.pricePerLiter)}</td>
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${angka(r.liters)}</td>
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${rupiah(r.totalCost)}</td>
          `:`
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${rupiah(r.cost)}</td>
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${angka(r.volume)}</td>
           <td style="border:1px solid #b4b4b4;padding:9px 6px;text-align:center">${rupiah(r.totalCost)}</td>
          `}
         </tr>
        `).join("")}
       </tbody>

       <tfoot>
        <tr>
         ${isFuel?`
          <th colspan="3" style="border:1px solid #b4b4b4;padding:10px 6px;text-align:center;background:#f5f5f5">TOTAL</th>
          <th style="border:1px solid #b4b4b4;padding:10px 6px;text-align:center;background:#f5f5f5">${angka(totalLiters)}</th>
          <th style="border:1px solid #b4b4b4;padding:10px 6px;text-align:center;background:#f5f5f5">${rupiah(totalCost)}</th>
         `:`
          <th colspan="2" style="border:1px solid #b4b4b4;padding:10px 6px;text-align:center;background:#f5f5f5">TOTAL</th>
          <th style="border:1px solid #b4b4b4;padding:10px 6px;text-align:center;background:#f5f5f5">${angka(totalVolume)}</th>
          <th style="border:1px solid #b4b4b4;padding:10px 6px;text-align:center;background:#f5f5f5">${rupiah(totalCost)}</th>
         `}
        </tr>
       </tfoot>

      </table>
     </div>

     <div style="
      width:280px;
      margin:35px 0 25px auto;
      text-align:center;
      font-size:13px;
      color:#222;
     ">
      <p style="margin:0 0 12px">Bogor, ${endDate}</p>
      <p style="margin:0">Mengetahui,</p>
      <div style="height:75px"></div>
      <strong style="
       display:block;
       font-size:13px;
       text-decoration:underline;
      ">
       ${esc(picName)}
      </strong>
     </div>

     <div class="report-actions" style="
      display:flex;
      gap:10px;
      flex-wrap:wrap;
      margin-top:20px;
     ">

      ${isFuel?`
       <button class="primary"
        onclick="window.currentFuelReport=window.fuelReportsByVehicle['${esc(id)}'];downloadFuelReportPDF()">
        📄 Unduh PDF
       </button>

       <button class="primary"
        onclick="window.printFuelReport('${esc(reportId)}')">
        🖨️ Print
       </button>
      `:`
       <button class="primary"
        onclick="window.currentTollReport=window.tollReportsByVehicle['${esc(id)}'];downloadTollReportPDF()">
        📄 Unduh PDF
       </button>

       <button class="primary"
        onclick="window.printTollReport('${esc(reportId)}')">
        🖨️ Print
       </button>
      `}

     </div>

    `:`
     <p class="muted" style="text-align:center;padding:20px">
      Belum ada transaksi ${isFuel?"BBM":"Tol"} untuk kendaraan ini
      pada bulan ${esc(monthName)} ${year}.
     </p>
    `}

   </div>

   <hr style="margin:25px 0;border:0;border-top:1px solid #ddd">
  `;
 });

 result.innerHTML=`
  <p class="muted">
   ${selectedVehicles.length} kendaraan diperiksa.
   ${jumlahLaporan} transaksi ${isFuel?"BBM":"Tol"} ditemukan.
  </p>
  ${html}
 `;
}


function printFuelReport(reportId){

 const reportElement=document.getElementById(reportId);

 if(!reportElement){
  alert("Laporan tidak ditemukan.");
  return;
 }

 const printWindow=window.open("","_blank");

 if(!printWindow){
  alert("Izinkan pop-up pada browser untuk mencetak laporan.");
  return;
 }

 const printContent=reportElement.cloneNode(true);

 // Hilangkan tombol unduh dan print dari hasil cetak
 printContent.querySelectorAll("button").forEach(button=>{
  button.remove();
 });

 printWindow.document.open();
 printWindow.document.write(`
  <!DOCTYPE html>
  <html lang="id">
  <head>
   <meta charset="UTF-8">
   <title>Laporan BBM SIMFleet</title>

   <style>
    *{
     box-sizing:border-box;
    }

    body{
     font-family:Arial,sans-serif;
     color:#222;
     margin:20mm 18mm;
     font-size:12px;
    }

    table{
     width:100%;
     border-collapse:collapse;
     table-layout:fixed;
     font-size:11px;
    }

    th,td{
     border:1px solid #b4b4b4;
     padding:9px 6px;
     text-align:center;
    }

    thead th,tfoot th{
     background:#f5f5f5 !important;
     -webkit-print-color-adjust:exact;
     print-color-adjust:exact;
    }

    h2{
     font-size:18px;
    }

    h3{
     font-size:14px;
    }

    @page{
     size:A4 portrait;
     margin:15mm;
    }
   </style>
  </head>

  <body>
   ${printContent.outerHTML}

   <script>
    window.onload=function(){
     window.focus();
     window.print();
     window.onafterprint=function(){
      window.close();
     };
    };
   <\/script>
  </body>
  </html>
 `);
 printWindow.document.close();
}


function downloadFuelReportPDF(){

 const report=window.currentFuelReport;

 if(!report){
  alert("Tampilkan laporan BBM terlebih dahulu.");
  return;
 }

 if(!report.rows || !report.rows.length){
  alert("Tidak ada transaksi BBM untuk dibuatkan PDF.");
  return;
 }

 if(!window.jspdf || !window.jspdf.jsPDF){
  alert("Fitur PDF belum tersedia. Periksa koneksi internet dan library jsPDF.");
  return;
 }

 const {jsPDF}=window.jspdf;
 const doc=new jsPDF("p","mm","a4");

 const rupiah=value=>"Rp "+Number(value||0).toLocaleString("id-ID");

 const angka=value=>Number(value||0).toLocaleString("id-ID",{
  minimumFractionDigits:2,
  maximumFractionDigits:2
 });

 const pageWidth=doc.internal.pageSize.getWidth();
 const pageHeight=doc.internal.pageSize.getHeight();

 const margin=18;
 const tableWidth=pageWidth-(margin*2);

 const widths=[
  34,
  38,
  39,
  25,
  tableWidth-136
 ];

 const headers=[
  "Tanggal",
  "Jenis BBM",
  "Harga/Liter",
  "Liter",
  "Jumlah"
 ];

 const rowHeight=9;
 let y=20;

 // JUDUL
 function drawTitle(){

  doc.setTextColor(0,0,0);
  doc.setFont("helvetica","bold");
  doc.setFontSize(13);

  doc.text(
   "REKAPITULASI BBM KENDARAAN OPERASIONAL",
   pageWidth/2,
   22,
   {align:"center"}
  );

  doc.setFontSize(12);

  doc.text(
   report.plate+" - "+report.monthName.toUpperCase()+" "+report.year,
   pageWidth/2,
   32,
   {align:"center"}
  );
 }

 // HEADER TABEL ABU-ABU MUDA
 function drawHeader(){

  let x=margin;

  doc.setFont("helvetica","bold");
  doc.setFontSize(8);
  doc.setTextColor(0,0,0);
  doc.setLineWidth(0.25);

  headers.forEach((header,i)=>{

   // LANGKAH 1: ISI KOTAK ABU-ABU MUDA
   doc.setFillColor(245,245,245);

   doc.rect(
    x,
    y,
    widths[i],
    rowHeight,
    "F"
   );

   // LANGKAH 2: GARIS TEPI ABU-ABU
   doc.setDrawColor(180,180,180);

   doc.rect(
    x,
    y,
    widths[i],
    rowHeight,
    "S"
   );

   // LANGKAH 3: TULISAN HITAM
   doc.setTextColor(0,0,0);

   doc.text(
    header,
    x+widths[i]/2,
    y+5.8,
    {align:"center"}
   );

   x+=widths[i];
  });

  y+=rowHeight;
 }

 drawTitle();

 y=43;
 drawHeader();

 // ISI TABEL
 doc.setFont("helvetica","normal");
 doc.setFontSize(8);
 doc.setTextColor(0,0,0);
 doc.setDrawColor(180,180,180);
 doc.setLineWidth(0.25);

 report.rows.forEach(r=>{

  if(y>pageHeight-35){

   doc.addPage();
   y=20;
   drawHeader();

   doc.setFont("helvetica","normal");
   doc.setFontSize(8);
   doc.setTextColor(0,0,0);
   doc.setDrawColor(180,180,180);
  }

  const values=[
   r.date ? r.date.split("-").reverse().join("-") : "-",
   r.type||"-",
   rupiah(r.pricePerLiter),
   angka(r.liters),
   rupiah(r.totalCost)
  ];

  let x=margin;

  values.forEach((value,i)=>{

   doc.rect(
    x,
    y,
    widths[i],
    rowHeight,
    "S"
   );

   doc.text(
    String(value),
    x+widths[i]/2,
    y+5.8,
    {align:"center"}
   );

   x+=widths[i];
  });

  y+=rowHeight;
 });

 // BARIS TOTAL
 if(y>pageHeight-60){
  doc.addPage();
  y=25;
 }

 doc.setFont("helvetica","bold");
 doc.setFontSize(8);
 doc.setDrawColor(180,180,180);
 doc.setTextColor(0,0,0);

 const mergedWidth=widths[0]+widths[1]+widths[2];

 // TOTAL GABUNGAN
 doc.rect(
  margin,
  y,
  mergedWidth,
  rowHeight,
  "S"
 );

 doc.text(
  "TOTAL",
  margin+mergedWidth/2,
  y+5.8,
  {align:"center"}
 );

 // TOTAL LITER
 const literX=margin+mergedWidth;

 doc.rect(
  literX,
  y,
  widths[3],
  rowHeight,
  "S"
 );

 doc.text(
  angka(report.totalLiters),
  literX+widths[3]/2,
  y+5.8,
  {align:"center"}
 );

 // TOTAL JUMLAH
 const amountX=literX+widths[3];

 doc.rect(
  amountX,
  y,
  widths[4],
  rowHeight,
  "S"
 );

 doc.text(
  rupiah(report.totalCost),
  amountX+widths[4]/2,
  y+5.8,
  {align:"center"}
 );

 y+=rowHeight+18;

 // TANDA TANGAN SEBELAH KANAN
 const signatureWidth=90;
 const signatureX=pageWidth-margin-signatureWidth;
 const signatureCenter=signatureX+(signatureWidth/2);

 if(y>pageHeight-65){
  doc.addPage();
  y=35;
 }

 doc.setFont("helvetica","normal");
 doc.setFontSize(10);
 doc.setTextColor(0,0,0);

 doc.text(
  "Bogor, "+report.endDate,
  signatureCenter,
  y,
  {align:"center"}
 );

 y+=10;

 doc.text(
  "Mengetahui,",
  signatureCenter,
  y,
  {align:"center"}
 );

 y+=34;

 doc.setFont("helvetica","bold");

 doc.text(
  report.picName||"-",
  signatureCenter,
  y,
  {align:"center"}
 );

 const safePlate=report.plate.replace(/[^a-zA-Z0-9_-]/g,"_");
 const safeMonth=report.monthName.replace(/[^a-zA-Z0-9_-]/g,"_");

 const fileName=
  "Rekapitulasi_BBM_"+safePlate+
  "_"+safeMonth+"_"+report.year+".pdf";

 doc.save(fileName);
}


function downloadTollReportPDF(){

 const report=window.currentTollReport;

 if(!report){
  alert("Tampilkan laporan Tol terlebih dahulu.");
  return;
 }

 if(!window.jspdf || !window.jspdf.jsPDF){
  alert("Fitur PDF belum tersedia. Periksa koneksi internet dan library jsPDF.");
  return;
 }

 const {jsPDF}=window.jspdf;
 const doc=new jsPDF("p","mm","a4");

 const pageWidth=doc.internal.pageSize.getWidth();
 const margin=15;
 const tableWidth=pageWidth-(margin*2);

 const rupiah=value=>"Rp "+Number(value||0).toLocaleString("id-ID");

 const angka=value=>Number(value||0).toLocaleString("id-ID",{
  minimumFractionDigits:2,
  maximumFractionDigits:2
 });

 doc.setFont("helvetica","bold");
 doc.setFontSize(14);
 doc.text("REKAPITULASI TOL KENDARAAN OPERASIONAL",pageWidth/2,22,{align:"center"});

 doc.setFontSize(11);
 doc.text(
  (report.plate+" - "+report.monthName.toUpperCase()+" "+report.year),
  pageWidth/2,
  30,
  {align:"center"}
 );

 const startY=40;
 const rowHeight=9;

 const widths=[
  tableWidth*0.30,
  tableWidth*0.30,
  tableWidth*0.15,
  tableWidth*0.25
 ];

 const headers=["Tanggal","Biaya Tol","Volume","Jumlah"];

 let x=margin;
 let y=startY;

 doc.setFont("helvetica","bold");
 doc.setFontSize(9);

 headers.forEach((header,i)=>{

  doc.setFillColor(245,245,245);
  doc.rect(x,y,widths[i],rowHeight,"F");

  doc.setDrawColor(180,180,180);
  doc.rect(x,y,widths[i],rowHeight,"S");

  doc.text(
   header,
   x+(widths[i]/2),
   y+5.8,
   {align:"center"}
  );

  x+=widths[i];
 });

 y+=rowHeight;

 doc.setFont("helvetica","normal");

 report.rows.forEach(r=>{

  if(y>255){
   doc.addPage();
   y=20;
  }

  const values=[
   r.date ? r.date.split("-").reverse().join("-") : "-",
   rupiah(r.cost),
   angka(r.volume),
   rupiah(r.totalCost)
  ];

  x=margin;

  values.forEach((value,i)=>{

   doc.setDrawColor(180,180,180);
   doc.rect(x,y,widths[i],rowHeight,"S");

   doc.text(
    value,
    x+(widths[i]/2),
    y+5.8,
    {align:"center"}
   );

   x+=widths[i];
  });

  y+=rowHeight;
 });

 if(y>255){
  doc.addPage();
  y=20;
 }

 // BARIS TOTAL
 const totalWidths=[
  widths[0]+widths[1],
  widths[2],
  widths[3]
 ];

 const totalValues=[
  "TOTAL",
  angka(report.totalVolume),
  rupiah(report.totalCost)
 ];

 x=margin;

 doc.setFont("helvetica","bold");

 totalValues.forEach((value,i)=>{

  doc.setFillColor(245,245,245);
  doc.rect(x,y,totalWidths[i],rowHeight,"F");

  doc.setDrawColor(180,180,180);
  doc.rect(x,y,totalWidths[i],rowHeight,"S");

  doc.text(
   value,
   x+(totalWidths[i]/2),
   y+5.8,
   {align:"center"}
  );

  x+=totalWidths[i];
 });

 // TANDA TANGAN
 y+=rowHeight+20;

 if(y>245){
  doc.addPage();
  y=30;
 }

 const signX=pageWidth-margin-45;

 doc.setFont("helvetica","normal");
 doc.setFontSize(10);

 doc.text(
  "Bogor, "+report.endDate,
  signX,
  y,
  {align:"center"}
 );

 doc.text(
  "Mengetahui,",
  signX,
  y+7,
  {align:"center"}
 );

 doc.setFont("helvetica","bold");

 doc.text(
  report.picName||"-",
  signX,
  y+32,
  {align:"center"}
 );

 doc.setDrawColor(40,40,40);

 const nameWidth=doc.getTextWidth(report.picName||"-");

 doc.line(
  signX-(nameWidth/2),
  y+33,
  signX+(nameWidth/2),
  y+33
 );

 const fileName=
  "Laporan_Tol_"+report.plate+"_"+report.monthName+"_"+report.year+".pdf";

 doc.save(fileName);
}


function placeholder(name){
 if(name==="Pemeliharaan"){
  renderMaintenance();
  return;
 }

 if(name==="BBM & Operasional" || name==="BBM & TOL"){
  renderFuelToll();
  return;
 }

 if(name==="Laporan"){
  renderReports();
  return;
 }

 if(name==="Peminjaman"){
  renderBorrowing();
  return;
 }

 setActive();
 document.getElementById("main").innerHTML=
 `<h1>${esc(name)}</h1><div class="panel">Modul ini akan kita bangun pada tahap berikutnya.</div>`;
}


function generateMaintenancePresentation(){

 const month=document.getElementById("reportMonth").value;
 const year=Number(document.getElementById("reportYear").value);
 const vehicleId=document.getElementById("reportVehicle").value;
 const period=document.getElementById("reportPeriod")?.value||"monthly";

 if(!year || year<2000 || year>2100){
  alert("Masukkan tahun laporan yang benar.");
  return;
 }

 const monthly=period==="monthly";
 const monthName=new Date(year,Number(month)-1,1)
  .toLocaleDateString("id-ID",{month:"long"});

 const periodLabel=monthly
  ?monthName+" "+year
  :"Januari - Desember "+year;

 const escHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[c]));

 const rupiah=value=>"Rp "+Number(value||0).toLocaleString("id-ID");

 const angka=value=>Number(value||0).toLocaleString("id-ID",{
  maximumFractionDigits:2
 });

 const tanggal=value=>value
  ?value.split("-").reverse().join("-")
  :"-";

 const inPeriod=date=>{
  const d=String(date||"");
  return monthly
   ?d.startsWith(year+"-"+month)
   :d.startsWith(String(year)+"-");
 };

 const allVehicles=vehicles.filter(v=>
  sameUnit(v.unit,currentUnit) ||
  sameUnit(v.unitKerja,currentUnit)
 );

 const selectedVehicles=vehicleId==="all"
  ?allVehicles
  :allVehicles.filter(v=>String(v.id)===String(vehicleId));

 const selectedIds=new Set(selectedVehicles.map(v=>String(v.id)));

 const maintenanceRows=(Array.isArray(maintenance)?maintenance:[])
  .filter(r=>
   sameUnit(r.unit,currentUnit) &&
   selectedIds.has(String(r.vehicleId)) &&
   inPeriod(r.date)
  )
  .sort((a,b)=>String(a.date).localeCompare(String(b.date)));

 const fuelRows=getFuelData().filter(r=>
  sameUnit(r.unit,currentUnit) &&
  selectedIds.has(String(r.vehicleId)) &&
  inPeriod(r.date)
 );

 const tollRows=getTollData().filter(r=>
  sameUnit(r.unit,currentUnit) &&
  selectedIds.has(String(r.vehicleId)) &&
  inPeriod(r.date)
 );

 if(!maintenanceRows.length && !fuelRows.length && !tollRows.length){
  alert("Belum ada data operasional pada periode ini.");
  return;
 }

 const maintenanceCost=maintenanceRows.reduce((s,r)=>
  s+Number(r.cost||0),0);

 const fuelCost=fuelRows.reduce((s,r)=>
  s+Number(r.totalCost||0),0);

 const fuelLiters=fuelRows.reduce((s,r)=>
  s+Number(r.liters||0),0);

 const tollCost=tollRows.reduce((s,r)=>
  s+Number(r.cost||0),0);

 const totalCost=maintenanceCost+fuelCost+tollCost;

 const transactionCount=
  maintenanceRows.length+fuelRows.length+tollRows.length;

 const vehicleCount=new Set([
  ...maintenanceRows.map(r=>String(r.vehicleId)),
  ...fuelRows.map(r=>String(r.vehicleId)),
  ...tollRows.map(r=>String(r.vehicleId))
 ]).size;

 const monthlyData=Array.from({length:monthly?1:12},(_,i)=>{
  const m=monthly?Number(month):i+1;
  const prefix=year+"-"+String(m).padStart(2,"0");

  const maintenanceTotal=maintenanceRows
   .filter(r=>String(r.date||"").startsWith(prefix))
   .reduce((s,r)=>s+Number(r.cost||0),0);

  const fuelTotal=fuelRows
   .filter(r=>String(r.date||"").startsWith(prefix))
   .reduce((s,r)=>s+Number(r.totalCost||0),0);

  const tollTotal=tollRows
   .filter(r=>String(r.date||"").startsWith(prefix))
   .reduce((s,r)=>s+Number(r.cost||0),0);

  return {
   month:new Date(year,m-1,1).toLocaleDateString("id-ID",{month:"short"}),
   maintenance:maintenanceTotal,
   fuel:fuelTotal,
   toll:tollTotal,
   total:maintenanceTotal+fuelTotal+tollTotal
  };
 });

 const vehicleStats=selectedVehicles.map(v=>{
  const id=String(v.id);
  const m=maintenanceRows.filter(r=>String(r.vehicleId)===id);
  const f=fuelRows.filter(r=>String(r.vehicleId)===id);
  const t=tollRows.filter(r=>String(r.vehicleId)===id);

  const mc=m.reduce((s,r)=>s+Number(r.cost||0),0);
  const fc=f.reduce((s,r)=>s+Number(r.totalCost||0),0);
  const tc=t.reduce((s,r)=>s+Number(r.cost||0),0);

  return {
   plate:v.plate||v.nopol||"Kendaraan",
   maintenance:mc,
   fuel:fc,
   toll:tc,
   total:mc+fc+tc,
   count:m.length+f.length+t.length
  };
 }).filter(v=>v.count>0)
  .sort((a,b)=>b.total-a.total);

 const maxMonthly=Math.max(...monthlyData.map(r=>r.total),1);
 const maxVehicle=Math.max(...vehicleStats.map(r=>r.total),1);

 const slides=[];

 // 1. COVER - IDENTITAS TIM KENDARAAN
 slides.push(`
 <div class="cover">

  <div class="identity-header">

   <div class="bkn-logo">
 <img src="logo-bkn.png" alt="Logo Badan Kepegawaian Negara">
</div>

   <div class="team-identity">
    <h2>TIM KENDARAAN</h2>
    <p>Driven by Service, Powered by Integrity</p>
   </div>

  </div>

  <div class="cover-line"></div>

  <h1>LAPORAN<br>OPERASIONAL<br>KENDARAAN</h1>

  <p>${escHtml(periodLabel.toUpperCase())}</p>

  <div class="cover-bottom">
   <span>PEMELIHARAAN</span>
   <i></i>
   <span>BBM</span>
   <i></i>
   <span>TOL</span>
  </div>

  <div class="cover-decoration"></div>
 </div>
 `);

 // 2. EXECUTIVE SUMMARY
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">EXECUTIVE SUMMARY</div>
  <h1>Ringkasan Operasional</h1>
  <p class="subtitle">${escHtml(periodLabel)}</p>

  <div class="kpis">
   <div class="kpi kpi-blue">
    <small>KENDARAAN TERLAYANI</small>
    <strong>${vehicleCount}</strong>
    <span>Kendaraan</span>
   </div>
   <div class="kpi kpi-magenta">
    <small>JUMLAH TRANSAKSI</small>
    <strong>${transactionCount}</strong>
    <span>Seluruh kategori</span>
   </div>
   <div class="kpi kpi-gray">
    <small>TOTAL BIAYA OPERASIONAL</small>
    <strong>${rupiah(totalCost)}</strong>
    <span>Gabungan tiga kategori</span>
   </div>
   <div class="kpi kpi-blue">
    <small>TOTAL BBM</small>
    <strong>${angka(fuelLiters)} L</strong>
    <span>Volume penggunaan BBM</span>
   </div>
  </div>

  <div class="insight">
   <b>GAMBARAN UMUM</b>
   <p>
    Total biaya operasional tercatat ${rupiah(totalCost)}
    dari ${transactionCount} transaksi pada ${vehicleCount} kendaraan.
   </p>
  </div>
 </div>
 `);

 // 3. BREAKDOWN BIAYA
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">OPERATIONAL COST BREAKDOWN</div>
  <h1>Rincian Biaya Operasional</h1>
  <p class="subtitle">${escHtml(periodLabel)}</p>

  <div class="cost-list">
   <div><span>Pemeliharaan</span><b>${rupiah(maintenanceCost)}</b></div>
   <div><span>BBM</span><b>${rupiah(fuelCost)}</b></div>
   <div><span>Tol</span><b>${rupiah(tollCost)}</b></div>
   <div class="grand-total"><span>TOTAL OPERASIONAL</span><b>${rupiah(totalCost)}</b></div>
  </div>

  <div class="insight">
   <b>KOMPOSISI BIAYA</b>
   <p>
    Pemeliharaan: ${totalCost?angka(maintenanceCost/totalCost*100):0}% |
    BBM: ${totalCost?angka(fuelCost/totalCost*100):0}% |
    Tol: ${totalCost?angka(tollCost/totalCost*100):0}%.
   </p>
  </div>
 </div>
 `);

 // 4. MONTHLY TREND
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">MONTHLY COST ANALYSIS</div>
  <h1>Tren Biaya Operasional</h1>
  <p class="subtitle">${escHtml(periodLabel)}</p>

  <div class="chart">
   ${monthlyData.map(r=>`
    <div class="bar-row">
     <div class="bar-label">${escHtml(r.month)}</div>
     <div class="bar-track">
      <div class="bar-fill" style="width:${r.total/maxMonthly*100}%"></div>
     </div>
     <div class="bar-value">${rupiah(r.total)}</div>
    </div>
   `).join("")}
  </div>

  <div class="insight">
   <b>RINCIAN KATEGORI</b>
   <p>
    Pemeliharaan, BBM, dan Tol ditampilkan dalam
    rekap biaya setiap bulan.
   </p>
  </div>
 </div>
 `);

 // 5. MAINTENANCE
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">MAINTENANCE REPORT</div>
  <h1>Pemeliharaan Kendaraan</h1>
  <p class="subtitle">${escHtml(periodLabel)}</p>

  <div class="kpis">
   <div class="kpi kpi-blue">
    <small>TRANSAKSI</small>
    <strong>${maintenanceRows.length}</strong>
   </div>
   <div class="kpi kpi-magenta">
    <small>TOTAL BIAYA</small>
    <strong>${rupiah(maintenanceCost)}</strong>
   </div>
  </div>

  <div class="insight">
   Data mencakup seluruh catatan pekerjaan pemeliharaan
   yang tersimpan pada periode laporan.
  </div>
 </div>
 `);

 // 6. FUEL
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">FUEL REPORT</div>
  <h1>Penggunaan BBM</h1>
  <p class="subtitle">${escHtml(periodLabel)}</p>

  <div class="kpis">
   <div class="kpi kpi-blue">
    <small>TRANSAKSI BBM</small>
    <strong>${fuelRows.length}</strong>
   </div>
   <div class="kpi kpi-gray">
    <small>TOTAL VOLUME</small>
    <strong>${angka(fuelLiters)} L</strong>
   </div>
   <div class="kpi kpi-magenta">
    <small>TOTAL BIAYA</small>
    <strong>${rupiah(fuelCost)}</strong>
   </div>
  </div>
 </div>
 `);

 // 7. TOLL
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">TOLL REPORT</div>
  <h1>Pengeluaran Tol</h1>
  <p class="subtitle">${escHtml(periodLabel)}</p>

  <div class="kpis">
   <div class="kpi kpi-blue">
    <small>TRANSAKSI TOL</small>
    <strong>${tollRows.length}</strong>
   </div>
   <div class="kpi kpi-magenta">
    <small>TOTAL BIAYA</small>
    <strong>${rupiah(tollCost)}</strong>
   </div>
  </div>
 </div>
 `);

 // 8. VEHICLE COMPARISON
 slides.push(`
 <div class="slide-content">
  <div class="eyebrow">VEHICLE COST COMPARISON</div>
  <h1>Biaya per Kendaraan</h1>
  <p class="subtitle">Gabungan Pemeliharaan, BBM, dan Tol</p>

  <div class="chart">
   ${vehicleStats.map(v=>`
    <div class="bar-row">
     <div class="bar-label">${escHtml(v.plate)}</div>
     <div class="bar-track">
      <div class="bar-fill" style="width:${v.total/maxVehicle*100}%"></div>
     </div>
     <div class="bar-value">${rupiah(v.total)}</div>
    </div>
   `).join("")}
  </div>
 </div>
 `);

 // 9. MAINTENANCE DETAILS
 if(maintenanceRows.length){
  for(let i=0;i<maintenanceRows.length;i+=8){
   const rows=maintenanceRows.slice(i,i+8);

   slides.push(`
   <div class="slide-content">
    <div class="eyebrow">MAINTENANCE DETAILS</div>
    <h1>Detail Pemeliharaan</h1>
    <p class="subtitle">${i+1}–${i+rows.length} dari ${maintenanceRows.length} transaksi</p>

    <table>
     <thead><tr>
      <th>Tanggal</th><th>Kendaraan</th><th>Jenis</th>
      <th>Uraian</th><th>Bengkel</th><th>KM</th><th>Biaya</th>
     </tr></thead>
     <tbody>
      ${rows.map(r=>`
       <tr>
        <td>${tanggal(r.date)}</td>
        <td>${escHtml(r.vehicleName||"-")}</td>
        <td>${escHtml(r.type||"-")}</td>
        <td>${escHtml(r.description||"-")}</td>
        <td>${escHtml(r.workshop||"-")}</td>
        <td>${escHtml(r.km||"-")}</td>
        <td>${rupiah(r.cost)}</td>
       </tr>
      `).join("")}
     </tbody>
    </table>
   </div>
   `);
  }
 }

 // 10. FUEL DETAILS
 if(fuelRows.length){
  for(let i=0;i<fuelRows.length;i+=10){
   const rows=fuelRows.slice(i,i+10);

   slides.push(`
   <div class="slide-content">
    <div class="eyebrow">FUEL DETAILS</div>
    <h1>Detail Penggunaan BBM</h1>
    <p class="subtitle">${i+1}–${i+rows.length} dari ${fuelRows.length} transaksi</p>

    <table>
     <thead><tr>
      <th>Tanggal</th><th>Kendaraan</th><th>Jenis BBM</th>
      <th>Harga/Liter</th><th>Liter</th><th>Jumlah</th>
     </tr></thead>
     <tbody>
      ${rows.map(r=>{
       const v=selectedVehicles.find(x=>String(x.id)===String(r.vehicleId));
       return `
       <tr>
        <td>${tanggal(r.date)}</td>
        <td>${escHtml(v?.plate||v?.nopol||r.vehicleName||"-")}</td>
        <td>${escHtml(r.type||"-")}</td>
        <td>${rupiah(r.pricePerLiter)}</td>
        <td>${angka(r.liters)}</td>
        <td>${rupiah(r.totalCost)}</td>
       </tr>`;
      }).join("")}
     </tbody>
    </table>
   </div>
   `);
  }
 }

 // 11. TOLL DETAILS
 if(tollRows.length){
  for(let i=0;i<tollRows.length;i+=10){
   const rows=tollRows.slice(i,i+10);

   slides.push(`
   <div class="slide-content">
    <div class="eyebrow">TOLL DETAILS</div>
    <h1>Detail Pengeluaran Tol</h1>
    <p class="subtitle">${i+1}–${i+rows.length} dari ${tollRows.length} transaksi</p>

    <table>
     <thead><tr>
      <th>Tanggal</th><th>Kendaraan</th><th>Biaya Tol</th>
     </tr></thead>
     <tbody>
      ${rows.map(r=>{
       const v=selectedVehicles.find(x=>String(x.id)===String(r.vehicleId));
       return `
       <tr>
        <td>${tanggal(r.date)}</td>
        <td>${escHtml(v?.plate||v?.nopol||r.vehicleName||"-")}</td>
        <td>${rupiah(r.cost)}</td>
       </tr>`;
      }).join("")}
     </tbody>
    </table>
   </div>
   `);
  }
 }

 // 12. CLOSING - IDENTITAS TIM KENDARAAN
 slides.push(`
 <div class="closing">

  <div class="eyebrow">CONCLUSION & RECOMMENDATION</div>

  <h1>Kesimpulan dan<br>Rekomendasi</h1>

  <div class="closing-card">
   <b>RINGKASAN OPERASIONAL</b>
   <p>
    Total biaya ${rupiah(totalCost)} dari
    ${transactionCount} transaksi pada ${vehicleCount} kendaraan.
   </p>
  </div>

  <div class="closing-card">
   <b>REKOMENDASI</b>
   <ul>
    <li>Evaluasi biaya pemeliharaan dan konsumsi BBM.</li>
    <li>Pantau pengeluaran tol setiap kendaraan.</li>
    <li>Susun perencanaan anggaran operasional berikutnya.</li>
   </ul>
  </div>

  <div class="closing-identity">
   <strong>TIM KENDARAAN</strong>
   <span>Driven by Service, Powered by Integrity</span>
  </div>

 </div>
 `);

 // OPEN PRESENTATION
 const win=window.open("","_blank");

 if(!win){
  alert("Izinkan pop-up pada browser untuk membuka presentasi.");
  return;
 }

 const slideHtml=slides.map((s,i)=>`
  <section class="presentation-slide ${i===0?"active":""}">
   ${s}
  </section>
 `).join("");

 win.document.open();
 win.document.write(`
 <!DOCTYPE html>
 <html lang="id">
 <head>
 <meta charset="UTF-8">
 <title>Tim Kendaraan - Executive Report</title>

 <style>
 *{box-sizing:border-box}

 :root{
  --bkn-blue:#259DD2;
  --bkn-magenta:#E41458;
  --bkn-gray:#BFC0C2;
  --bkn-light:#F3F5F6;
  --bkn-dark:#343A40;
  --bkn-white:#FFFFFF;
 }

 body{
  margin:0;
  background:#FFFFFF;
  color:var(--bkn-dark);
  font-family:Arial,sans-serif;
 }

 .presentation-slide{
  display:none;
  width:min(96vw,1280px);
  aspect-ratio:16/9;
  margin:25px auto;
  background:#FFFFFF;
  overflow:hidden;
  border:1px solid #E5E7E9;
  box-shadow:0 5px 25px rgba(0,0,0,.07);
 }

 .presentation-slide.active{display:block}

 /* COVER DAN PENUTUP */
 .cover,.closing{
  height:100%;
  padding:7%;
  background:#FFFFFF;
  color:var(--bkn-dark);
  position:relative;
  overflow:hidden;
 }

 /* IDENTITAS TIM KENDARAAN */
 .identity-header{
  display:flex;
  align-items:center;
  gap:22px;
  position:relative;
  z-index:2;
 }

 .bkn-logo-placeholder{
  width:82px;
  height:82px;
  flex-shrink:0;
  border:1.5px dashed var(--bkn-gray);
  border-radius:10px;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  background:#FFFFFF;
  color:var(--bkn-gray);
 }

 .bkn-logo-placeholder span{
  font-size:9px;
  letter-spacing:2px;
  font-weight:bold;
 }

 .bkn-logo-placeholder strong{
  font-size:23px;
  color:var(--bkn-blue);
  letter-spacing:1px;
  margin-top:3px;
 }

 .team-identity h2{
  margin:0;
  font-size:clamp(22px,3vw,34px);
  font-weight:800;
  letter-spacing:2px;
  color:var(--bkn-dark);
 }

 .team-identity p{
  margin:8px 0 0;
  font-size:clamp(11px,1.3vw,16px);
  font-style:italic;
  letter-spacing:.5px;
  color:var(--bkn-blue);
 }

 .cover-line{
  height:5px;
  width:100px;
  background:var(--bkn-blue);
  margin:32px 0;
  position:relative;
 }

 .cover-line:after{
  content:"";
  position:absolute;
  left:100px;
  top:0;
  height:5px;
  width:45px;
  background:var(--bkn-magenta);
 }

 .eyebrow{
  font-size:12px;
  letter-spacing:3px;
  font-weight:bold;
  color:var(--bkn-blue);
  margin-bottom:15px;
 }

 .cover .eyebrow{color:var(--bkn-magenta)}

 h1{
  font-size:clamp(24px,3vw,42px);
  line-height:1.15;
  margin:0 0 15px;
  color:var(--bkn-blue);
 }

 .cover h1,.closing h1{color:var(--bkn-blue)}

 .cover p{
  font-size:22px;
  color:#656B70;
  margin-top:25px;
 }

 .cover-bottom{
  position:absolute;
  bottom:7%;
  display:flex;
  align-items:center;
  gap:13px;
  font-size:12px;
  letter-spacing:2px;
  font-weight:bold;
  color:#666D72;
 }

 .cover-bottom i{
  width:7px;
  height:7px;
  display:inline-block;
  border-radius:50%;
  background:var(--bkn-magenta);
 }

 .cover-decoration{
  position:absolute;
  right:-100px;
  bottom:-170px;
  width:430px;
  height:430px;
  border:35px solid var(--bkn-light);
  border-radius:50%;
  pointer-events:none;
 }

 /* KONTEN SLIDE */
 .slide-content{
  height:100%;
  padding:4% 5%;
  overflow:hidden;
  background:#FFFFFF;
 }

 .subtitle{
  color:#777E83;
  margin:0 0 20px;
  font-size:14px;
 }

 /* KARTU RINGKASAN */
 .kpis{
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:14px;
  margin-top:20px;
 }

 .kpi{
  padding:15px;
  background:#FFFFFF;
  border:1px solid #E1E4E6;
  border-left:5px solid var(--bkn-blue);
  border-radius:7px;
 }

 .kpi-blue{border-left-color:var(--bkn-blue)}
 .kpi-magenta{border-left-color:var(--bkn-magenta)}
 .kpi-gray{border-left-color:var(--bkn-gray)}

 .kpi small{
  display:block;
  font-size:10px;
  color:#777E83;
  font-weight:bold;
 }

 .kpi strong{
  display:block;
  font-size:23px;
  margin:8px 0;
  color:var(--bkn-blue);
 }

 .kpi-magenta strong{color:var(--bkn-magenta)}

 .kpi span{
  font-size:11px;
  color:#7C8388;
 }

 /* PANEL INFORMASI */
 .insight{
  background:#F3F5F6;
  border-left:4px solid var(--bkn-blue);
  border-radius:7px;
  padding:15px 20px;
  margin-top:20px;
  font-size:13px;
  color:var(--bkn-dark);
 }

 .insight b{color:var(--bkn-blue)}
 .insight p{margin-bottom:0;line-height:1.5}

 /* RINCIAN BIAYA */
 .cost-list{margin-top:35px}

 .cost-list div{
  display:flex;
  justify-content:space-between;
  padding:17px;
  border-bottom:1px solid #E1E4E6;
 }

 .cost-list div b{color:var(--bkn-blue)}

 .cost-list .grand-total{
  background:#F0F5F8;
  border-left:5px solid var(--bkn-blue);
  color:var(--bkn-blue);
  font-weight:bold;
  font-size:17px;
  margin-top:12px;
 }

 .cost-list .grand-total b{color:var(--bkn-magenta)}

 /* GRAFIK */
 .chart{margin-top:20px}

 .bar-row{
  display:grid;
  grid-template-columns:20% 1fr 23%;
  gap:10px;
  align-items:center;
  margin:15px 0;
  font-size:11px;
 }

 .bar-label{
  font-weight:bold;
  overflow-wrap:anywhere;
 }

 .bar-track{
  height:17px;
  background:#F0F1F2;
  border-radius:4px;
  overflow:hidden;
 }

 .bar-fill{
  height:100%;
  background:var(--bkn-blue);
  border-radius:4px;
  position:relative;
 }

 .bar-row:nth-child(even) .bar-fill{
  background:var(--bkn-magenta);
 }

 .bar-value{
  text-align:right;
  font-weight:bold;
  color:var(--bkn-dark);
 }

 /* TABEL */
 table{
  width:100%;
  border-collapse:collapse;
  font-size:10px;
  table-layout:fixed;
 }

 th,td{
  border:1px solid #D9DDE0;
  padding:8px 4px;
  text-align:center;
  overflow-wrap:anywhere;
 }

 th{
  background:#EAF4F9;
  color:var(--bkn-blue);
  font-weight:bold;
 }

 tbody tr:nth-child(even){background:#F7F8F9}
 tbody td{color:#454B50}

 /* SLIDE PENUTUP */
 .closing .eyebrow{color:var(--bkn-magenta)}

 .closing-card{
  background:#F3F5F6;
  border:1px solid #E0E3E5;
  border-left:5px solid var(--bkn-blue);
  padding:18px 22px;
  margin:20px 0;
  border-radius:8px;
  line-height:1.6;
  color:var(--bkn-dark);
 }

 .closing-card:nth-of-type(2){
  border-left-color:var(--bkn-magenta);
 }

 .closing-card b{color:var(--bkn-blue)}
 .closing-card p{margin-bottom:0}
 .closing-card ul{margin-bottom:0;padding-left:20px}

 .closing-identity{
  position:absolute;
  bottom:6%;
  display:flex;
  flex-direction:column;
  gap:7px;
 }

 .closing-identity strong{
  font-size:20px;
  letter-spacing:2px;
  color:var(--bkn-blue);
 }

 .closing-identity span{
  font-size:12px;
  font-style:italic;
  color:#777E83;
 }

 /* TOMBOL NAVIGASI */
 .controls{
  position:sticky;
  bottom:0;
  padding:15px;
  display:flex;
  justify-content:center;
  align-items:center;
  gap:10px;
  background:#FFFFFF;
  border-top:1px solid #E2E5E7;
  z-index:10;
  flex-wrap:wrap;
 }

 button{
  border:0;
  padding:11px 17px;
  border-radius:6px;
  background:var(--bkn-blue);
  color:#FFFFFF;
  font-weight:bold;
  cursor:pointer;
 }

 button:hover{background:#1687BB}
 button:nth-of-type(2){background:var(--bkn-magenta)}
 button:nth-of-type(2):hover{background:#C90F4C}

 #counter{
  min-width:75px;
  text-align:center;
  color:var(--bkn-dark);
  font-weight:bold;
 }

 /* CETAK / SIMPAN PDF */
 @media print{
  body{background:#FFFFFF}

  .controls{display:none!important}

  .presentation-slide{
   display:block!important;
   width:100%;
   height:auto;
   aspect-ratio:16/9;
   margin:0;
   box-shadow:none;
   border:0;
   page-break-after:always;
  }

  @page{size:landscape;margin:0}
 }

.bkn-logo{
  width:82px;
  height:82px;
  flex-shrink:0;
  display:flex;
  align-items:center;
  justify-content:center;
}

.bkn-logo img{
  max-width:100%;
  max-height:100%;
  object-fit:contain;
}

:root{
  --bkn-blue:#259DD2;
  --bkn-magenta:#E41458;
  --bkn-gray:#BFC0C2;
  --bkn-light:#F3F5F6;
  --bkn-dark:#343A40;
  --bkn-white:#FFFFFF;
}

 </style>
 </head>
 <body>

 ${slideHtml}

 <div class="controls">
  <button onclick="changeSlide(-1)">◀ Sebelumnya</button>
  <span id="counter"></span>
  <button onclick="changeSlide(1)">Berikutnya ▶</button>
  <button onclick="document.documentElement.requestFullscreen()">⛶ Layar Penuh</button>
  <button onclick="window.print()">📄 Simpan PDF</button>
 </div>

 <script>
  let currentSlide=0;
  const slideElements=document.querySelectorAll(".presentation-slide");

  function changeSlide(direction){
   slideElements[currentSlide].classList.remove("active");
   currentSlide=Math.max(0,Math.min(
    slideElements.length-1,currentSlide+direction
   ));
   slideElements[currentSlide].classList.add("active");
   document.getElementById("counter").textContent=
    (currentSlide+1)+" / "+slideElements.length;
  }

  document.getElementById("counter").textContent=
   "1 / "+slideElements.length;

  document.addEventListener("keydown",function(e){
   if(e.key==="ArrowRight")changeSlide(1);
   if(e.key==="ArrowLeft")changeSlide(-1);
  });
 <\/script>
 </body>
 </html>
 `);

 win.document.close();
}



function renderBorrowing(){
 setActive(4);

 let borrowings = [];

 try{
  borrowings = JSON.parse(
   localStorage.getItem("simfleet_borrowings") || "[]"
  );
  if(!Array.isArray(borrowings)) borrowings = [];
 }catch(error){
  borrowings = [];
 }

 const driverOptions = (pics || []).map(p =>
  `<option value="${esc(p.id)}">${esc(p.name)}</option>`
 ).join("");

 const daftarPengajuan = borrowings.length
  ? `<div class="table-wrap">
      <table style="min-width:1000px">
       <thead>
        <tr>
         <th>No.</th>
         <th>Nama Peminjam</th>
         <th>Tanggal</th>
         <th>Waktu</th>
         <th>Jenis Kendaraan</th>
         <th>Driver</th>
         <th>Keperluan</th>
         <th>Status</th>
         <th>Aksi</th>
        </tr>
       </thead>
       <tbody>
        ${borrowings.slice().reverse().map((b,i)=>`
         <tr>
          <td>${i+1}</td>
          <td><strong>${esc(b.borrower)}</strong></td>
          <td>${esc(b.date)}</td>
          <td>${esc(b.time)}</td>
          <td>${esc(b.vehicleType)}</td>
          <td>${esc(b.driver)}</td>
          <td>${esc(b.purpose)}</td>
          <td>
           <span class="badge ${
            b.status==="Disetujui" ? "success" :
            b.status==="Ditolak" ? "danger" : "warning"
           }">${esc(b.status)}</span>
          </td>
          <td style="min-width:155px">
           ${
            b.status==="Menunggu Persetujuan"
            ? `
             <div style="display:flex;flex-direction:row;gap:6px;align-items:center;white-space:nowrap">
              <button type="button"
               style="width:auto!important;min-width:68px!important;padding:8px 7px!important;background:#259DD2!important;color:white!important;border:0!important;border-radius:6px!important;font-size:11px!important;font-weight:bold!important"
               onclick="updateBorrowingStatus('${esc(b.id)}','Disetujui')">
               ✓ Setujui
              </button>

              <button type="button"
               style="width:auto!important;min-width:58px!important;padding:8px 7px!important;background:#E41458!important;color:white!important;border:0!important;border-radius:6px!important;font-size:11px!important;font-weight:bold!important"
               onclick="updateBorrowingStatus('${esc(b.id)}','Ditolak')">
               ✕ Tolak
              </button>
             </div>
            `
            : `<span class="muted">Selesai diproses</span>`
           }
          </td>
         </tr>
        `).join("")}
       </tbody>
      </table>
     </div>`
  : `<p class="muted">Belum ada pengajuan peminjaman.</p>`;

 document.getElementById("main").innerHTML=`
  <h1>Peminjaman Kendaraan</h1>
  <p class="muted">Formulir pengajuan peminjaman kendaraan operasional.</p>

  <div class="panel">
   <h3>Form Pengajuan Peminjaman</h3>

   <div class="form-grid">

    <label class="field">
     Nama Peminjam
     <input id="borrowerName"
      placeholder="Masukkan nama peminjam" required>
    </label>

    <label class="field">
     Tanggal Peminjaman
     <input id="borrowDate" type="date" required>
    </label>

    <label class="field">
     Waktu Peminjaman
     <input
      id="borrowTime"
      type="text"
      inputmode="numeric"
      maxlength="5"
      placeholder="HH:MM"
      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
      required>
    </label>

    <label class="field">
     Jenis Kendaraan
     <select id="borrowType" required>
      <option value="">Pilih Jenis Kendaraan</option>
      <option value="Mobil">Mobil</option>
      <option value="Motor">Motor</option>
     </select>
    </label>

    <label class="field">
     Driver
     <select id="borrowDriver" required>
      <option value="">Pilih Driver</option>
      ${driverOptions}
      <option value="self">Membawa Sendiri</option>
     </select>
    </label>

    <label class="field">
     Keperluan
     <textarea id="borrowPurpose" rows="3"
      placeholder="Tuliskan keperluan peminjaman"
      required></textarea>
    </label>

   </div>

   <div style="margin-top:20px">
    <button type="button" class="primary"
     onclick="submitBorrowing()">
     <span>✓</span> Submit Pengajuan
    </button>
   </div>
  </div>

  <div class="panel">

   <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
    <div>
     <h3>Daftar Pengajuan Peminjaman</h3>
     <p class="muted">Riwayat pengajuan yang telah disampaikan.</p>
    </div>

    <button type="button" class="primary"
     onclick="openBorrowingReport()">
     📊 Laporan Peminjaman
    </button>
   </div>

   ${daftarPengajuan}
  </div>
 `;
}

function updateBorrowingStatus(id,status){

 if(status !== "Disetujui" && status !== "Ditolak") return;

 const pesan = status === "Disetujui"
  ? "Yakin menyetujui pengajuan ini?"
  : "Yakin menolak pengajuan ini?";

 if(!confirm(pesan)) return;

 let borrowings = [];

 try{
  borrowings = JSON.parse(
   localStorage.getItem("simfleet_borrowings") || "[]"
  );
  if(!Array.isArray(borrowings)) borrowings = [];
 }catch(error){
  alert("Data peminjaman tidak dapat dibaca.");
  return;
 }

 const index = borrowings.findIndex(
  b => String(b.id) === String(id)
 );

 if(index === -1){
  alert("Pengajuan tidak ditemukan.");
  return;
 }

 if(borrowings[index].status !== "Menunggu Persetujuan"){
  alert("Pengajuan sudah diproses.");
  return;
 }

 borrowings[index].status = status;
 borrowings[index].processedAt = new Date().toISOString();

 localStorage.setItem(
  "simfleet_borrowings",
  JSON.stringify(borrowings)
 );

 alert("Pengajuan berhasil " + status.toLowerCase() + ".");
 renderBorrowing();
}


function deleteBorrowing(id){

 if(!confirm("Yakin ingin menghapus pengajuan peminjaman ini?")) return;

 let borrowings = [];

 try{
  borrowings = JSON.parse(
   localStorage.getItem("simfleet_borrowings") || "[]"
  );
  if(!Array.isArray(borrowings)) borrowings = [];
 }catch(error){
  alert("Data peminjaman tidak dapat dibaca.");
  return;
 }

 borrowings = borrowings.filter(
  b => String(b.id) !== String(id)
 );

 localStorage.setItem(
  "simfleet_borrowings",
  JSON.stringify(borrowings)
 );

 alert("Pengajuan berhasil dihapus.");

 renderBorrowing();
}


document.addEventListener("keydown", function(e){

 if(e.key !== "Enter") return;

 const main = document.getElementById("main");
 if(!main || !main.querySelector("#borrowerName")) return;

 const fields = Array.from(
  main.querySelectorAll(
   "#borrowerName, #borrowDate, #borrowTime, #borrowType, #borrowDriver, #borrowPurpose"
  )
 ).filter(el => !el.disabled);

 const current = fields.indexOf(document.activeElement);

 if(current === -1) return;

 e.preventDefault();

 if(current < fields.length - 1){
  fields[current + 1].focus();
 }

});



function submitBorrowing(){

 const name = document.getElementById("borrowerName").value.trim()
 .toLowerCase()
 .replace(/\b\w/g, huruf => huruf.toUpperCase());
 const date = document.getElementById("borrowDate").value;
 const time = document.getElementById("borrowTime").value;
 const type = document.getElementById("borrowType").value;
 const driverId = document.getElementById("borrowDriver").value;
 const purpose = document.getElementById("borrowPurpose").value.trim()
 .toLowerCase()
 .replace(/\b\w/g, huruf => huruf.toUpperCase());

 if(!name || !date || !time || !type || !driverId || !purpose){
  alert("Mohon lengkapi seluruh data peminjaman.");
  return;
 }

 const driver = driverId === "self"
  ? "Membawa Sendiri"
  : (pics.find(p => String(p.id) === String(driverId)) || {}).name;

 if(!driver){
  alert("Data Driver tidak ditemukan. Silakan periksa Data Driver.");
  return;
 }

 let borrowings = [];

 try{
  borrowings = JSON.parse(
   localStorage.getItem("simfleet_borrowings") || "[]"
  );

  if(!Array.isArray(borrowings)) borrowings = [];

 }catch(error){
  alert("Data penyimpanan peminjaman bermasalah.");
  return;
 }

 const borrowing = {
  id: "borrow_" + Date.now(),
  borrower: name,
  date: date,
  time: time,
  vehicleType: type,
  driverId: driverId,
  driver: driver,
  purpose: purpose,
  status: "Menunggu Persetujuan",
  createdAt: new Date().toISOString()
 };

 borrowings.push(borrowing);

 try{
  localStorage.setItem(
   "simfleet_borrowings",
   JSON.stringify(borrowings)
  );
 }catch(error){
  alert("Pengajuan gagal disimpan. Penyimpanan browser mungkin penuh.");
  return;
 }

 alert("Pengajuan peminjaman berhasil disimpan!");

 renderBorrowing();
}
function submitPublicBorrowing(){

 const name = document.getElementById("publicBorrower").value.trim()
  .toLowerCase()
  .replace(/\b\w/g, huruf => huruf.toUpperCase());

 const date = document.getElementById("publicDate").value;
 const time = document.getElementById("publicTime").value.trim();
 const type = document.getElementById("publicType").value;
 const driverId = document.getElementById("publicDriver").value;

 const purpose = document.getElementById("publicPurpose").value.trim()
  .toLowerCase()
  .replace(/\b\w/g, huruf => huruf.toUpperCase());

 const message = document.getElementById("publicMessage");

 if(!name || !date || !time || !type || !driverId || !purpose){
  message.textContent = "Mohon lengkapi seluruh data peminjaman.";
  return;
 }

 if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)){
  message.textContent = "Format waktu harus HH:MM, contoh 08:30.";
  return;
 }

 const driver = driverId === "self"
  ? "Membawa Sendiri"
  : (pics.find(p => String(p.id) === String(driverId)) || {}).name;

 if(!driver){
  message.textContent = "Data Driver tidak ditemukan.";
  return;
 }

 let borrowings = [];

 try{
  borrowings = JSON.parse(
   localStorage.getItem("simfleet_borrowings") || "[]"
  );

  if(!Array.isArray(borrowings)) borrowings = [];

 }catch(error){
  message.textContent = "Data penyimpanan bermasalah.";
  return;
 }

 borrowings.push({
  id: "borrow_" + Date.now(),
  borrower: name,
  date: date,
  time: time,
  vehicleType: type,
  driverId: driverId,
  driver: driver,
  purpose: purpose,
  status: "Menunggu Persetujuan",
  createdAt: new Date().toISOString()
 });

 try{
  localStorage.setItem(
   "simfleet_borrowings",
   JSON.stringify(borrowings)
  );
 }catch(error){
  message.textContent = "Pengajuan gagal disimpan.";
  return;
 }

 alert("Pengajuan peminjaman berhasil dikirim!");

 location.reload();
}

function openBorrowingReport(){

 const oldModal = document.getElementById("borrowingReportModal");
 if(oldModal) oldModal.remove();

 const now = new Date();
 const currentMonth = String(now.getMonth()+1).padStart(2,"0");
 const currentYear = String(now.getFullYear());

 const monthNames = [
  "Januari","Februari","Maret","April",
  "Mei","Juni","Juli","Agustus",
  "September","Oktober","November","Desember"
 ];

 const monthOptions = monthNames.map((name,i)=>
  `<option value="${String(i+1).padStart(2,"0")}">${name}</option>`
 ).join("");

 const yearOptions = Array.from(
  {length:10},
  (_,i)=>Number(currentYear)-i
 ).map(year=>`<option value="${year}">${year}</option>`).join("");

 const modal = document.createElement("div");
 modal.id = "borrowingReportModal";

 modal.style.cssText = `
  position:fixed;inset:0;background:rgba(0,0,0,.55);
  z-index:9999;display:flex;align-items:center;
  justify-content:center;padding:15px;
 `;

 modal.innerHTML = `
  <div style="background:white;width:100%;max-width:1000px;max-height:90vh;overflow:auto;border-radius:12px;padding:22px">

   <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
    <h2 style="margin:0;color:#259DD2">📊 Laporan Peminjaman</h2>
    <button type="button" onclick="document.getElementById('borrowingReportModal').remove()"
     style="border:0;background:#eee;border-radius:6px;padding:8px 12px;cursor:pointer">
     ✕ Tutup
    </button>
   </div>

   <p class="muted">Rekapitulasi peminjaman kendaraan yang telah disetujui.</p>

   <div class="form-grid">
    <label class="field">
     Bulan
     <select id="reportMonth">${monthOptions}</select>
    </label>

    <label class="field">
     Tahun
     <select id="reportYear">${yearOptions}</select>
    </label>
   </div>

   <div class="panel" style="margin-top:15px">
    <span>Total Peminjaman Disetujui</span>
    <strong id="approvedTotal" style="display:block;font-size:28px;color:#259DD2;margin-top:8px">0</strong>
   </div>

   <div id="approvedReportTable" style="margin-top:15px"></div>

   <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:20px">
    <button type="button" class="secondary" onclick="downloadBorrowingPDF()">
     ⬇ Unduh PDF
    </button>
    <button type="button" class="primary" onclick="printBorrowingPDF()">
     🖨 Print
    </button>
   </div>

  </div>
 `;

 document.body.appendChild(modal);

 document.getElementById("reportMonth").value=currentMonth;
 document.getElementById("reportYear").value=currentYear;

 function updateReport(){

  let borrowings=[];

  try{
   borrowings=JSON.parse(localStorage.getItem("simfleet_borrowings") || "[]");
   if(!Array.isArray(borrowings)) borrowings=[];
  }catch(error){
   borrowings=[];
  }

  const month=document.getElementById("reportMonth").value;
  const year=document.getElementById("reportYear").value;

  const filtered=borrowings.filter(b=>
   b.status==="Disetujui" &&
   b.date &&
   b.date.split("-")[0]===year &&
   b.date.split("-")[1]===month
  ).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));

  document.getElementById("approvedTotal").textContent=filtered.length;

  document.getElementById("approvedReportTable").innerHTML=
   filtered.length
   ? `<div class="table-wrap">
       <table style="min-width:850px">
        <thead>
         <tr>
          <th>No.</th>
          <th>Nama Peminjam</th>
          <th>Tanggal</th>
          <th>Waktu</th>
          <th>Jenis Kendaraan</th>
          <th>Driver</th>
          <th>Keperluan</th>
          <th>Status</th>
         </tr>
        </thead>
        <tbody>
         ${filtered.map((b,i)=>`
          <tr>
           <td>${i+1}</td>
           <td>${esc(b.borrower)}</td>
           <td>${esc(b.date)}</td>
           <td>${esc(b.time)}</td>
           <td>${esc(b.vehicleType)}</td>
           <td>${esc(b.driver)}</td>
           <td>${esc(b.purpose)}</td>
           <td>Disetujui</td>
          </tr>
         `).join("")}
        </tbody>
       </table>
      </div>`
   : `<p class="muted">Belum ada peminjaman disetujui pada periode ini.</p>`;
 }

 document.getElementById("reportMonth").addEventListener("change",updateReport);
 document.getElementById("reportYear").addEventListener("change",updateReport);

 updateReport();
}


function downloadBorrowingPDF(){
 printBorrowingPDF();
}


function printBorrowingPDF(){

 const month=document.getElementById("reportMonth").value;
 const year=document.getElementById("reportYear").value;

 const monthNames=[
  "Januari","Februari","Maret","April",
  "Mei","Juni","Juli","Agustus",
  "September","Oktober","November","Desember"
 ];

 let borrowings=[];

 try{
  borrowings=JSON.parse(localStorage.getItem("simfleet_borrowings") || "[]");
  if(!Array.isArray(borrowings)) borrowings=[];
 }catch(error){
  alert("Data peminjaman tidak dapat dibaca.");
  return;
 }

 const rows=borrowings.filter(b=>
  b.status==="Disetujui" &&
  b.date &&
  b.date.split("-")[0]===year &&
  b.date.split("-")[1]===month
 ).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));

 const safe=value=>esc(value || "-");

 const w=window.open("","_blank");

 if(!w){
  alert("Izinkan pop-up browser untuk mencetak atau menyimpan PDF.");
  return;
 }

 w.document.write(`
  <!DOCTYPE html>
  <html>
  <head>
   <title>Laporan Peminjaman Kendaraan</title>
   <style>
    body{font-family:Arial,sans-serif;padding:25px;color:#222}
    h2,h3,p{text-align:center}
    table{width:100%;border-collapse:collapse;margin-top:25px;font-size:11px}
    th,td{border:1px solid #555;padding:8px;text-align:left}
    th{background:#eee}
   </style>
  </head>
  <body>
   <h2>BADAN KEPEGAWAIAN NEGARA</h2>
   <h3>LAPORAN PEMINJAMAN KENDARAAN</h3>
   <p>Periode ${monthNames[Number(month)-1]} ${year}</p>
   <p><strong>Total Peminjaman Disetujui: ${rows.length}</strong></p>

   <table>
    <thead>
     <tr>
      <th>No.</th><th>Nama Peminjam</th><th>Tanggal</th>
      <th>Waktu</th><th>Jenis Kendaraan</th>
      <th>Driver</th><th>Keperluan</th><th>Status</th>
     </tr>
    </thead>
    <tbody>
     ${rows.map((b,i)=>`
      <tr>
       <td>${i+1}</td>
       <td>${safe(b.borrower)}</td>
       <td>${safe(b.date)}</td>
       <td>${safe(b.time)}</td>
       <td>${safe(b.vehicleType)}</td>
       <td>${safe(b.driver)}</td>
       <td>${safe(b.purpose)}</td>
       <td>Disetujui</td>
      </tr>
     `).join("")}
    </tbody>
   </table>

   <br><br>
   <p>Dicetak pada: ${new Date().toLocaleDateString("id-ID")}</p>
   <script>
    window.onload=function(){window.print();}
   <\/script>
  </body>
  </html>
 `);

 w.document.close();
}

async function restoreAdminSession(){

  const { data: { user }, error } =
    await supabaseClient.auth.getUser();

  if(error || !user){
    return;
  }

  const { data: profile, error: profileError } =
    await supabaseClient
      .from("admin_profiles")
      .select("is_active")
      .eq("user_id", user.id)
      .maybeSingle();

  if(profileError || !profile || profile.is_active !== true){
    await supabaseClient.auth.signOut();
    return;
  }

  try {
    await loadVehiclesFromSupabase();
  } catch (err) {
    alert("Gagal memuat kendaraan: " + err.message);
    return;
  }

  document.getElementById("welcomePage").style.display = "none";
  document.getElementById("adminLogoutBar").style.display = "flex";
  document.querySelector("header").style.display = "block";
  document.querySelector(".layout").style.display = "flex";

  dashboard();
}

if(document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", restoreAdminSession);
}else{
  restoreAdminSession();
}