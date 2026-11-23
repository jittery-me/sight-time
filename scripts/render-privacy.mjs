import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const escape = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const source = readFileSync(new URL('PRIVACY_POLICY.md', root), 'utf8');
const content = source
  .trim()
  .split(/\n\n+/)
  .map((block) => {
    if (block === '<!-- privacy-contact -->') return block;
    if (block.startsWith('# ')) return `<h1>${escape(block.slice(2))}</h1>`;
    if (block.startsWith('## ')) return `<h2>${escape(block.slice(3))}</h2>`;
    return `<p>${escape(block.replaceAll('\n', ' '))}</p>`;
  })
  .join('\n');
writeFileSync(
  new URL('dashboard/public/privacy.html', root),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Privacy policy · Sight Time</title><style>body{font:16px/1.7 system-ui;color:#203e35;background:#f5f6f0;max-width:780px;padding:40px 24px;margin:auto}h1{line-height:1.2}h2{margin-top:36px}a{color:inherit}</style></head><body><a href="/">← Sight Time</a><main>${content}</main></body></html>\n`,
);
