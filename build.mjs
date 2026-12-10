// Builds index.html from src/template.html + src/core.cjs.  Usage: node build.mjs [lite|full] [out]
import { readFileSync, writeFileSync } from 'node:fs';
const edition = process.argv[2] || 'lite';
const out = process.argv[3] || 'index.html';
const dir = new URL('.', import.meta.url);
const tpl = readFileSync(new URL('src/template.html', dir), 'utf8');
const core = readFileSync(new URL('src/core.cjs', dir), 'utf8');
const full = edition === 'full';
const banner = full ? '' :
  '<div class="banner"><b>Free version.</b> One product at a time, Etsy and cash pricing, nothing is saved. The full version adds a product library, Shopify, Amazon Handmade and craft-fair fee profiles, batch costing, CSV import/export and a printable price sheet: <a href="https://frostiv-labs.pages.dev">frostiv-labs.pages.dev</a></div>';
const lib = full ? '<aside class="card lib" id="lib"></aside>' : '';
const html = tpl
  .replace('__TITLE__', full ? '' : '(free)')
  .replace('__EDITION_LABEL__', full ? 'Full' : 'Free')
  .replace('__EDITION__', edition)
  .replace('__COLS__', full ? '200px 1fr 1.3fr' : '1fr 1.3fr')
  .replace('__BANNER__', banner)
  .replace('__LIB__', lib)
  .replace('/*__CORE__*/', () => core);
writeFileSync(out, html);
console.log(`built ${edition} -> ${out} (${html.length} bytes)`);
