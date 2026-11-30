// Interactive Wardrobe Rail. Runs fully in the browser. Photos are kept in IndexedDB on this device.
const $ = (id) => document.getElementById(id);
const rail = $("rail"), hint = $("hint"), detail = $("detail");
let db, items = [], els = [], hovered = -1, openIdx = -1;

/* ---------- storage ---------- */
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("wardrobe-rail-v2", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("items", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const store = (m) => db.transaction("items", m).objectStore("items");
const getAll = () => new Promise((res) => { const q = store("readonly").getAll(); q.onsuccess = () => res(q.result.sort((a, b) => a.added - b.added)); });
const put = (it) => new Promise((res) => { store("readwrite").put(it).onsuccess = res; });
const del = (id) => new Promise((res) => { store("readwrite").delete(id).onsuccess = res; });
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

/* ---------- hanger ---------- */
const HANGER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 90">
<defs><linearGradient id="w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d9ac78"/><stop offset=".5" stop-color="#b98652"/><stop offset="1" stop-color="#8a5f36"/></linearGradient></defs>
<path d="M150 48 L150 30 Q150 8 170 8 Q190 8 190 26" stroke="#8d8d93" stroke-width="4.5" fill="none" stroke-linecap="round"/>
<path d="M150 48 L150 30 Q150 8 170 8 Q190 8 190 26" stroke="#fff" stroke-opacity=".5" stroke-width="1.3" fill="none" transform="translate(-1 -1)"/>
<path d="M26 84 Q150 28 274 84" stroke="#00000040" stroke-width="10" fill="none" stroke-linecap="round" transform="translate(0 3)"/>
<path d="M26 84 Q150 28 274 84" stroke="url(#w)" stroke-width="9" fill="none" stroke-linecap="round"/>
</svg>`);

/* ---------- seed ---------- */
async function seedIfEmpty() {
  if ((await getAll()).length || localStorage.getItem("wr2-seeded")) return;
  let t = Date.now();
  for (const g of GARMENTS) {
    await put({ id: uid(), cat: g.cat, name: g.name, note: "", desc: g.note, image: garmentSVG(g.spec), added: t++, sample: true });
  }
  localStorage.setItem("wr2-seeded", "1");
}

/* ---------- rail ---------- */
function build() {
  rail.innerHTML = "";
  els = items.map((it, i) => {
    const el = document.createElement("div");
    el.className = "item";
    el.innerHTML = `<div class="swing"><img class="hanger" alt=""><img class="garm" alt=""><div class="tag"></div></div>`;
    el.querySelector(".hanger").src = HANGER;
    el.querySelector(".garm").src = it.image;
    el.querySelector(".tag").textContent = String(i + 1).padStart(2, "0") + " · " + it.cat.toUpperCase();
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") setHover(i); });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") setHover(-1); });
    el.addEventListener("click", () => { setHover(i); openDetail(i); });
    rail.appendChild(el);
    return { el, swing: el.querySelector(".swing"), garm: el.querySelector(".garm"), tag: el.querySelector(".tag"), p: 0, pv: 0 };
  });
  $("capName").textContent = items.length ? "Hover a piece" : "The rail is empty";
  fitWidth();
}
function fitWidth() {
  const w = Math.max(54, Math.min(100, (rail.parentElement.clientWidth - 140) / Math.max(1, items.length)));
  els.forEach((o) => { o.el.style.width = w + "px"; });
}
window.addEventListener("resize", fitWidth);

function setHover(i) {
  hovered = i;
  const it = items[i];
  $("capName").textContent = it ? it.name : "Hover a piece";
  $("capSub").textContent = it ? it.cat + " · click to open" : "Click to open it. Add your own clothes below.";
}

// Spring turn: each piece swings from edge-on to facing you.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function frame() {
  els.forEach((o, i) => {
    const d = hovered < 0 ? 9 : Math.abs(i - hovered);
    const target = d === 0 ? 1 : d === 1 ? 0.2 : 0;
    o.pv = (o.pv + (target - o.p) * 0.08) * 0.72;
    o.p += o.pv;
    const e = clamp(o.p, 0, 1);
    const sway = Math.sin(performance.now() / 900 + i) * (1 - e) * 1.2;
    o.swing.style.transform = `rotateZ(${sway}deg) rotateY(${-(1 - e) * 62}deg) scale(${1 + e * 0.3})`;
    o.garm.style.filter = `brightness(${0.78 + e * 0.22}) drop-shadow(${(1 - e) * 10}px 14px 12px #0004)`;
    o.tag.style.opacity = 0.2 + e * 0.8;
    o.el.style.zIndex = d === 0 ? 10 : 5 - Math.min(d, 4);
  });
  requestAnimationFrame(frame);
}

/* ---------- detail card ---------- */
function openDetail(i) {
  const it = items[i]; if (!it) return;
  openIdx = i;
  $("dType").textContent = it.cat;
  $("dName").textContent = it.name;
  $("dText").textContent = it.desc || "Added from your own photo.";
  $("dDate").textContent = new Date(it.added).toLocaleDateString();
  $("dSrc").textContent = it.sample ? "Sample piece" : it.ai ? "Your photo + AI scan" : "Your photo";
  $("dNote").value = it.note || "";
  $("dImg").src = it.image; $("dHang").src = HANGER;
  detail.classList.add("open");
  detail.setAttribute("aria-hidden", "false");
}
function closeDetail() { detail.classList.remove("open"); detail.setAttribute("aria-hidden", "true"); openIdx = -1; }
$("closeBtn").onclick = closeDetail;
$("prevBtn").onclick = () => openDetail((openIdx - 1 + items.length) % items.length);
$("nextBtn").onclick = () => openDetail((openIdx + 1) % items.length);
$("dNote").addEventListener("change", async () => { const it = items[openIdx]; if (it) { it.note = $("dNote").value; await put(it); } });
$("delBtn").onclick = async () => { const it = items[openIdx]; if (!it) return; await del(it.id); closeDetail(); await refresh(); };
document.addEventListener("keydown", (e) => {
  if (openIdx < 0) return;
  if (e.key === "Escape") closeDetail();
  if (e.key === "ArrowRight") $("nextBtn").click();
  if (e.key === "ArrowLeft") $("prevBtn").click();
});

async function refresh() { items = await getAll(); build(); }

/* ---------- photo processing ---------- */
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
function toCanvas(img, max = 640) {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}
// Flood fill from the edges over pixels close to the border colour (plain wall, bed, floor or white studio background).
function removeBackground(c, tol = 44) {
  const ctx = c.getContext("2d"), w = c.width, h = c.height;
  const d = ctx.getImageData(0, 0, w, h), px = d.data;
  const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1], [w >> 1, 0], [w >> 1, h - 1]].map(([x, y]) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; });
  const bg = cs.reduce((a, v) => a.map((n, k) => n + v[k] / cs.length), [0, 0, 0]);
  const near = (i) => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]) < tol;
  const seen = new Uint8Array(w * h), st = [];
  const push = (x, y) => { const p = y * w + x; if (!seen[p] && near(p * 4)) { seen[p] = 1; st.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  let n = 0;
  while (st.length) {
    const p = st.pop(); px[p * 4 + 3] = 0; n++;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  if (n < w * h * 0.08 || n > w * h * 0.92) return false;
  // soften the cut edge by one pixel
  const a = new Uint8ClampedArray(w * h); for (let p = 0; p < w * h; p++) a[p] = px[p * 4 + 3];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (a[p] && (!a[p - 1] || !a[p + 1] || !a[p - w] || !a[p + w])) px[p * 4 + 3] = 140; }
  ctx.putImageData(d, 0, 0);
  return true;
}
// Fit the cut-out into the same frame the sample garments use, so it hangs the same way.
function fitToFrame(c, cut) {
  const out = document.createElement("canvas"); out.width = 300; out.height = 392;
  const o = out.getContext("2d");
  let sx = 0, sy = 0, sw = c.width, sh = c.height;
  if (cut) {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 > x0 && y1 > y0) { sx = x0; sy = y0; sw = x1 - x0 + 1; sh = y1 - y0 + 1; }
  }
  const s = Math.min(250 / sw, 330 / sh), dw = sw * s, dh = sh * s;
  const dx = (300 - dw) / 2, dy = 30;
  if (!cut) { o.save(); o.beginPath(); o.roundRect(dx, dy, dw, dh, 14); o.clip(); }
  o.drawImage(c, sx, sy, sw, sh, dx, dy, dw, dh);
  if (!cut) o.restore();
  return out;
}

/* ---------- AI scan (optional, Gemini via the user's own key) ---------- */
const MODEL = "gemini-2.5-flash-image";
const getKey = () => localStorage.getItem("wr2-gemini-key") || "";
function paintAI() { const on = !!getKey(); $("aiBtn").textContent = on ? "AI scan: on" : "AI scan: off"; $("aiBtn").classList.toggle("on", on); }
async function aiScan(canvas) {
  const b64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": getKey() },
    body: JSON.stringify({ contents: [{ parts: [
      { text: "Scan the garment in this photo. Output one clean product image of only that garment, laid flat or hanging, front view, centered, on a pure white background. Keep its exact colour, fabric, shape and details. No person, no hanger, no text, no shadow on the background." },
      { inline_data: { mime_type: "image/jpeg", data: b64 } } ] }] })
  });
  if (!r.ok) throw new Error("Gemini " + r.status);
  const j = await r.json();
  const part = (j.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData || p.inline_data);
  const d = part && (part.inlineData || part.inline_data);
  if (!d) throw new Error("no image returned");
  return loadImage(`data:${d.mimeType || d.mime_type || "image/png"};base64,${d.data}`);
}
$("aiBtn").onclick = () => { $("apiKey").value = ""; $("aiModal").classList.add("open"); };
$("aiCancel").onclick = () => $("aiModal").classList.remove("open");
$("aiClear").onclick = () => { localStorage.removeItem("wr2-gemini-key"); paintAI(); $("aiModal").classList.remove("open"); };
$("aiSave").onclick = () => { const k = $("apiKey").value.trim(); if (k) localStorage.setItem("wr2-gemini-key", k); paintAI(); $("aiModal").classList.remove("open"); };

/* ---------- add a photo ---------- */
async function addFile(file) {
  if (!file) return;
  hint.textContent = "Scanning your photo...";
  let img = await loadImage(URL.createObjectURL(file));
  let c = toCanvas(img), usedAI = false;
  if (getKey()) {
    try { hint.textContent = "AI is scanning the garment..."; c = toCanvas(await aiScan(c)); usedAI = true; }
    catch (err) { hint.textContent = "AI scan failed (" + err.message + "). Using the built-in cut-out."; }
  }
  const cut = removeBackground(c, usedAI ? 30 : 44);
  const out = fitToFrame(c, cut);
  const cat = $("category").value, name = $("label").value.trim() || cat;
  await put({ id: uid(), cat, name, note: "", desc: "", image: out.toDataURL("image/png"), added: Date.now(), ai: usedAI });
  $("label").value = "";
  await refresh();
  hint.textContent = (usedAI ? "AI scan done. " : "") + (cut ? "Background removed." : "Background kept (it was not plain enough to cut out).");
  setHover(items.length - 1);
}
["cam", "pick"].forEach((id) => { const f = $(id); f.addEventListener("change", async () => { try { await addFile(f.files[0]); } catch (e) { hint.textContent = "Could not read that photo."; } f.value = ""; }); });

/* ---------- start ---------- */
(async () => {
  paintAI();
  try { db = await openDB(); await seedIfEmpty(); await refresh(); }
  catch (err) { hint.textContent = "Storage error: " + err; }
  requestAnimationFrame(frame);
})();
