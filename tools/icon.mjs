import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { shipSvg } from '../public/bataille/ships.js';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.setContent(`<body style="margin:0;height:512px;background:linear-gradient(160deg,#43b5b9,#0b6a7d);display:grid;place-items:center;overflow:hidden"><div style="position:absolute;width:300px;height:300px;border-radius:50%;border:16px solid #fff3d6"></div><div style="position:absolute;width:420px;transform:rotate(-45deg)">${shipSvg(2, 3)}</div><div style="position:absolute;width:74px;height:74px;border-radius:50%;background:#e8452c;border:8px solid #fff3d6;left:330px;top:330px"></div>`);
const s = await p.screenshot({ path: 'public/icons/512.png' });
for (const n of [192, 180]) { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<body style="margin:0"><img style="display:block" width=${n} src="data:image/png;base64,${s.toString('base64')}">`); await p.screenshot({ path: `public/icons/${n}.png` }); }
await b.close();
