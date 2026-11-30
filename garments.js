// Draws garments as SVG with gradients, folds, stitching and fabric grain.
// Everything is generated in code, so there are no image files to load.
const SHAPES = {
  tee: "M104 38 Q150 66 196 38 L256 66 L288 128 L240 150 L224 116 L224 336 Q150 348 76 336 L76 116 L60 150 L12 128 L44 66 Z",
  long: "M104 38 Q150 64 196 38 L238 56 L276 318 L246 326 L224 140 L224 336 Q150 346 76 336 L76 140 L54 326 L24 318 L62 56 Z",
  jacket: "M100 40 L150 62 L200 40 L246 58 L282 330 L252 338 L226 140 L226 362 Q150 374 74 362 L74 140 L48 338 L18 330 L54 58 Z",
  hoodie: "M96 52 Q82 -4 150 -6 Q218 -4 204 52 L242 68 L276 330 L242 340 L224 160 L224 345 Q150 358 76 345 L76 160 L58 340 L24 330 L58 68 Z",
  pants: "M82 40 L218 40 L232 350 L160 354 L150 140 L140 354 L68 350 Z"
};

function foldStrokes(kind) {
  const r = (n) => { let s = n * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
  const rnd = r(kind.length + 7);
  let out = "";
  for (let i = 0; i < 9; i++) {
    const x = 70 + rnd() * 160, w = (rnd() - 0.5) * 26;
    const y1 = 70 + rnd() * 60, y2 = 250 + rnd() * 90;
    const dark = i % 2 === 0;
    out += `<path d="M${x} ${y1} Q${x + w} ${(y1 + y2) / 2} ${x - w / 2} ${y2}" stroke="${dark ? "#000" : "#fff"}" stroke-opacity="${dark ? 0.2 : 0.16}" stroke-width="${6 + rnd() * 9}" fill="none" stroke-linecap="round"/>`;
  }
  // wrinkles at the armpits and shoulders
  out += `<path d="M76 118 Q110 150 130 120" stroke="#000" stroke-opacity=".22" stroke-width="7" fill="none"/><path d="M224 118 Q190 150 170 120" stroke="#000" stroke-opacity=".22" stroke-width="7" fill="none"/>`;
  return out;
}

function garmentSVG(spec) {
  const { shape, color, dark, light, details = "", stripes } = spec;
  const P = SHAPES[shape];
  const stripePat = stripes ? Array.from({ length: 36 }, (_, i) => `<rect x="0" y="${i * 11 + 4}" width="300" height="5" fill="${stripes}"/>`).join("") : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -12 300 392">
<defs>
<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${dark}"/><stop offset=".22" stop-color="${color}"/><stop offset=".5" stop-color="${light}"/><stop offset=".78" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<linearGradient id="v" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<clipPath id="c"><path d="${P}"/></clipPath>
<filter id="b"><feGaussianBlur stdDeviation="3.2"/></filter>
<filter id="b2"><feGaussianBlur stdDeviation="1.2"/></filter>
<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 0"/></filter>
</defs>
<path d="${P}" fill="url(#g)"/>
<g clip-path="url(#c)">
${stripePat}
<g filter="url(#b)">${foldStrokes(shape + color)}</g>
<rect width="300" height="380" fill="url(#v)"/>
<rect width="300" height="380" filter="url(#n)" opacity=".07"/>
<path d="${P}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="9" filter="url(#b)"/>
${details}
</g>
<path d="${P}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.2"/>
</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

const rib = (d, c) => `<path d="${d}" fill="${c}" opacity=".55"/>`;
const stitch = (d) => `<path d="${d}" stroke="#fff" stroke-opacity=".35" stroke-width="1" stroke-dasharray="3 3" fill="none"/>`;
const buttons = (x, y0, y1, n, c = "#f4efe6") => Array.from({ length: n }, (_, i) => { const y = y0 + (y1 - y0) * i / (n - 1); return `<circle cx="${x}" cy="${y}" r="3.4" fill="${c}"/><circle cx="${x}" cy="${y}" r="1.2" fill="#0006"/>`; }).join("");

const GARMENTS = [
  { name: "Heavyweight Tee", cat: "T-shirt", note: "Thick cotton, relaxed fit.",
    spec: { shape: "tee", color: "#ece6d8", dark: "#bdb6a4", light: "#f8f4ea",
      details: rib("M104 38 Q150 70 196 38 L190 35 Q150 58 110 35 Z", "#8f897a") + `<path d="M108 38 Q150 60 192 38" stroke="#000" stroke-opacity=".3" stroke-width="3" fill="none" filter="url(#b2)"/>` + stitch("M76 328 Q150 340 224 328") + stitch("M30 134 L60 148") + stitch("M270 134 L240 148") } },
  { name: "Breton Stripe Top", cat: "T-shirt", note: "Navy and white stripes.",
    spec: { shape: "long", color: "#f1f1ee", dark: "#b9bbbd", light: "#ffffff", stripes: "#1d2a4a",
      details: rib("M104 38 Q150 68 196 38 L190 35 Q150 56 110 35 Z", "#1d2a4a") + stitch("M76 328 Q150 338 224 328") } },
  { name: "Oxford Shirt", cat: "Shirt", note: "Light blue, button-down collar.",
    spec: { shape: "long", color: "#9fbcf0", dark: "#6e8dc4", light: "#c6d9fb",
      details: `<path d="M150 70 L150 336" stroke="#000" stroke-opacity=".3" stroke-width="1.4"/>` + buttons(150, 98, 322, 7) +
        `<path d="M104 36 L150 84 L118 98 L88 54 Z" fill="#b6cdf6" stroke="#000" stroke-opacity=".35"/><path d="M196 36 L150 84 L182 98 L212 54 Z" fill="#b6cdf6" stroke="#000" stroke-opacity=".35"/>` +
        `<rect x="164" y="130" width="38" height="42" fill="none" stroke="#000" stroke-opacity=".3"/>` + stitch("M76 328 Q150 338 224 328") } },
  { name: "Field Jacket", cat: "Jacket", note: "Olive cotton, four pockets.",
    spec: { shape: "jacket", color: "#5d6742", dark: "#3b4229", light: "#7d8a5a",
      details: `<path d="M150 62 L150 362" stroke="#000" stroke-opacity=".4" stroke-width="2"/>` + buttons(158, 120, 340, 5, "#2c3120") +
        `<path d="M100 40 L150 100 L118 116 L82 62 Z" fill="#4c5636" stroke="#000" stroke-opacity=".4"/><path d="M200 40 L150 100 L182 116 L218 62 Z" fill="#4c5636" stroke="#000" stroke-opacity=".4"/>` +
        `<rect x="88" y="170" width="44" height="46" fill="#00000018" stroke="#000" stroke-opacity=".35"/><rect x="168" y="170" width="44" height="46" fill="#00000018" stroke="#000" stroke-opacity=".35"/>` +
        `<rect x="86" y="270" width="48" height="52" fill="#00000018" stroke="#000" stroke-opacity=".35"/><rect x="166" y="270" width="48" height="52" fill="#00000018" stroke="#000" stroke-opacity=".35"/>` } },
  { name: "Rust Overshirt", cat: "Jacket", note: "Heavy twill in burnt orange.",
    spec: { shape: "jacket", color: "#a9512c", dark: "#6e3217", light: "#c97848",
      details: `<path d="M150 62 L150 362" stroke="#000" stroke-opacity=".4" stroke-width="2"/>` + buttons(142, 120, 340, 5, "#3a1b0c") +
        `<path d="M100 40 L150 100 L118 116 L82 62 Z" fill="#8c4220" stroke="#000" stroke-opacity=".4"/><path d="M200 40 L150 100 L182 116 L218 62 Z" fill="#8c4220" stroke="#000" stroke-opacity=".4"/>` +
        `<rect x="164" y="190" width="44" height="50" fill="#00000018" stroke="#000" stroke-opacity=".35"/>` } },
  { name: "Fleece Hoodie", cat: "Hoodie", note: "Soft grey fleece with a kangaroo pocket.",
    spec: { shape: "hoodie", color: "#a8aaae", dark: "#76787d", light: "#c9cbce",
      details: `<path d="M112 50 Q150 -2 188 50 Q150 86 112 50 Z" fill="#000" fill-opacity=".45"/><path d="M112 50 Q150 -2 188 50" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>` + rib("M24 322 L58 332 L58 342 L24 332 Z", "#5e6066") + rib("M276 322 L242 332 L242 342 L276 332 Z", "#5e6066") + rib("M76 336 Q150 348 224 336 L224 346 Q150 358 76 346 Z", "#5e6066") +
        `<path d="M96 250 L204 250 L216 322 L84 322 Z" fill="#00000012" stroke="#000" stroke-opacity=".35" stroke-width="1.4"/>` + `<path d="M96 250 L84 322 M204 250 L216 322" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>` +
        `<path d="M130 86 L126 156" stroke="#e9e6df" stroke-width="3.2" stroke-linecap="round"/><path d="M170 86 L174 156" stroke="#e9e6df" stroke-width="3.2" stroke-linecap="round"/>` } },
  { name: "Sage Sweatshirt", cat: "Hoodie", note: "Garment-dyed, ribbed cuffs.",
    spec: { shape: "long", color: "#a4ad98", dark: "#6f7866", light: "#c3cab8",
      details: rib("M104 38 Q150 72 196 38 L190 35 Q150 62 110 35 Z", "#6a7360") + rib("M24 308 L54 316 L56 326 L24 318 Z", "#6a7360") + rib("M276 308 L246 316 L244 326 L276 318 Z", "#6a7360") + rib("M76 328 Q150 340 224 328 L224 338 Q150 348 76 338 Z", "#6a7360") + `<path d="M120 50 L150 100 L180 50" stroke="#000" stroke-opacity=".25" stroke-width="2" fill="none"/>` } },
  { name: "Wool Coat", cat: "Jacket", note: "Black, long cut.",
    spec: { shape: "jacket", color: "#2a2b2e", dark: "#121214", light: "#4a4c52",
      details: `<path d="M150 62 L150 362" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>` + buttons(160, 130, 330, 4, "#0b0b0c") +
        `<path d="M100 40 L150 120 L112 130 L80 64 Z" fill="#1b1c1e" stroke="#fff" stroke-opacity=".14"/><path d="M200 40 L150 120 L188 130 L220 64 Z" fill="#1b1c1e" stroke="#fff" stroke-opacity=".14"/>` +
        `<path d="M84 250 L130 250" stroke="#fff" stroke-opacity=".2" stroke-width="2"/><path d="M170 250 L216 250" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>` } },
  { name: "Straight Jeans", cat: "Pants", note: "Mid-wash denim.",
    spec: { shape: "pants", color: "#41608f", dark: "#25395a", light: "#5d82b8",
      details: rib("M82 40 L218 40 L219 58 L81 58 Z", "#1c2c48") + `<path d="M150 58 L150 140" stroke="#000" stroke-opacity=".4" stroke-width="1.6"/>` + stitch("M150 62 Q136 70 134 120") +
        `<path d="M86 60 Q112 90 120 112" stroke="#000" stroke-opacity=".4" stroke-width="1.6" fill="none"/><path d="M214 60 Q188 90 180 112" stroke="#000" stroke-opacity=".4" stroke-width="1.6" fill="none"/>` + stitch("M70 338 L158 342") + stitch("M232 338 L142 342") +
        `<circle cx="150" cy="70" r="3.5" fill="#d3b36a"/>` } }
];
