// Wardrobe Rail: everything stays in the browser (IndexedDB). No server.
const rail = document.getElementById("rail");
const hint = document.getElementById("hint");
const DB_NAME = "wardrobe-rail";
let db;

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("items", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function tx(mode) { return db.transaction("items", mode).objectStore("items"); }
function getAll() {
  return new Promise(res => { const q = tx("readonly").getAll(); q.onsuccess = () => res(q.result.sort((a, b) => a.added - b.added)); });
}
function put(item) { return new Promise(res => { tx("readwrite").put(item).onsuccess = res; }); }
function del(id) { return new Promise(res => { tx("readwrite").delete(id).onsuccess = res; }); }

function loadImage(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

// Shrink the photo so many items fit in browser storage.
function toCanvas(img, max = 520) {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Simple background removal: flood fill from the edges over pixels close to the border colour.
// Works for a plain wall, bed or floor. It will not work for busy backgrounds.
function removeBackground(c, tol = 42) {
  const ctx = c.getContext("2d");
  const { width: w, height: h } = c;
  const d = ctx.getImageData(0, 0, w, h);
  const px = d.data;
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; });
  const bg = corners.reduce((a, c2) => a.map((v, k) => v + c2[k] / 4), [0, 0, 0]);
  const near = i => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]) < tol;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => { const p = y * w + x; if (!seen[p] && near(p * 4)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  let cleared = 0;
  while (stack.length) {
    const p = stack.pop();
    px[p * 4 + 3] = 0; cleared++;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  // If almost everything or almost nothing was removed, keep the original photo.
  if (cleared < w * h * 0.08 || cleared > w * h * 0.92) return false;
  ctx.putImageData(d, 0, 0);
  return true;
}

function sampleSVG(kind, color) {
  const paths = {
    "T-shirt": "M60 20 L90 10 Q120 40 150 10 L180 20 L215 60 L185 85 L170 70 L170 200 L70 200 L70 70 L55 85 L25 60 Z",
    "Hoodie": "M65 25 Q120 -5 175 25 L215 65 L190 215 L170 215 L170 100 L70 100 L70 215 L50 215 L25 65 Z M95 18 Q120 50 145 18",
    "Shirt": "M60 18 L105 8 L120 40 L135 8 L180 18 L218 62 L188 90 L172 72 L172 205 L68 205 L68 72 L52 90 L22 62 Z",
    "Pants": "M70 10 L170 10 L180 205 L130 205 L120 80 L110 205 L60 205 Z"
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220"><path d="${paths[kind]}" fill="${color}" stroke="#ffffff55" stroke-width="3"/></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

async function seedIfEmpty() {
  const items = await getAll();
  if (items.length || localStorage.getItem("seeded")) return;
  const demo = [["T-shirt", "#3f8fe0", "Blue tee"], ["Hoodie", "#8a5cf0", "Purple hoodie"], ["Shirt", "#e6e0d0", "White shirt"], ["Pants", "#2b3a55", "Dark pants"]];
  for (const [cat, col, name] of demo) {
    await put({ id: crypto.randomUUID(), cat, name, note: "", image: sampleSVG(cat, col), added: Date.now() + Math.random() });
  }
  localStorage.setItem("seeded", "1");
}

function render(items) {
  rail.innerHTML = "";
  if (!items.length) { hint.textContent = "The rail is empty. Add your first piece with the buttons above."; return; }
  items.forEach(it => {
    const el = document.createElement("div");
    el.className = "item";
    el.innerHTML = `
      <div class="card">
        <div class="face front"><img class="photo" alt=""><div class="name"></div><div class="tag"></div></div>
        <div class="face back"><h3></h3>
          <dl><dt>Type</dt><dd class="c"></dd><dt>Added</dt><dd class="d"></dd><dt>Note</dt></dl>
          <textarea placeholder="Size, colour, where it is..."></textarea>
          <button class="del">Remove from rail</button>
        </div>
      </div>`;
    el.querySelector(".photo").src = it.image;
    el.querySelector(".name").textContent = it.name;
    el.querySelector(".tag").textContent = it.cat;
    el.querySelector("h3").textContent = it.name;
    el.querySelector(".c").textContent = it.cat;
    el.querySelector(".d").textContent = new Date(it.added).toLocaleDateString();
    const ta = el.querySelector("textarea");
    ta.value = it.note || "";
    ta.addEventListener("click", e => e.stopPropagation());
    ta.addEventListener("change", () => put({ ...it, note: ta.value }));
    el.querySelector(".del").addEventListener("click", async e => { e.stopPropagation(); await del(it.id); refresh(); });
    el.addEventListener("click", () => el.classList.toggle("flipped"));
    rail.appendChild(el);
  });
}

async function refresh() { const items = await getAll(); render(items); if (items.length) hint.textContent = "Photos stay in this browser only."; }

async function addFile(file) {
  if (!file) return;
  hint.textContent = "Adding...";
  const img = await loadImage(file);
  const c = toCanvas(img);
  let cut = false;
  if (document.getElementById("cutout").checked) cut = removeBackground(c);
  const cat = document.getElementById("category").value;
  const name = document.getElementById("label").value.trim() || cat;
  await put({ id: crypto.randomUUID(), cat, name, note: "", image: c.toDataURL(cut ? "image/png" : "image/jpeg", 0.85), added: Date.now() });
  document.getElementById("label").value = "";
  await refresh();
  hint.textContent = cut ? "Added with the background removed." : "Added. Background kept (it was not plain enough to cut out).";
}

["cam", "pick"].forEach(id => {
  const inp = document.getElementById(id);
  inp.addEventListener("change", async () => { await addFile(inp.files[0]); inp.value = ""; });
});

(async () => {
  try { db = await openDB(); await seedIfEmpty(); await refresh(); }
  catch (err) { hint.textContent = "Storage error: " + err; }
})();
