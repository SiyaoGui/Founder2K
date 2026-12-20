// Extract every user-visible string candidate that contains CJK from the app source and data.
const root = process.argv[2];
const ts = require(require.resolve('typescript', { paths: [root] }));
const fs = require('fs'), path = require('path');
const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
const out = new Map(); // key -> {kind, files:Set}
const add = (s, kind, file) => {
  if (!s || !CJK.test(s)) return;
  const k = kind + '\u0001' + s;
  if (!out.has(k)) out.set(k, { s, kind, files: new Set() });
  out.get(k).files.add(file);
};
const jsxText = (raw) => {
  // React JSX whitespace rules: trim lines, drop empty lines, join with single space.
  const lines = raw.split(/\r?\n/);
  const parts = lines.map((l, i) => {
    let t = l.replace(/\t/g, ' ');
    if (i !== 0) t = t.replace(/^\s+/, '');
    if (i !== lines.length - 1) t = t.replace(/\s+$/, '');
    return t;
  }).filter(Boolean);
  return parts.join(' ').trim();
};
function flattenPlus(node, sf, parts) {
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    flattenPlus(node.left, sf, parts); flattenPlus(node.right, sf, parts); return;
  }
  if (ts.isParenthesizedExpression(node)) { flattenPlus(node.expression, sf, parts); return; }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) parts.push({ t: node.text });
  else parts.push({ e: true });
}
const SKIP_FILES = /(api\/factory\/steps\.ts|api\/mcp\/route\.ts|app\/mail-text\.ts)$/;
const insideProp = (node, names) => { for (let p = node.parent; p; p = p.parent) { if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && names.includes(p.name.text)) return true; } return false; };
function walkFile(file) {
  if (SKIP_FILES.test(file)) return;
  const src = fs.readFileSync(file, 'utf8');
  const isTemplates = /api\/factory\/templates\.ts$/.test(file);
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rel = path.relative(root, file);
  const visit = (node) => {
    if (isTemplates && insideProp(node, ['instruction', 'format'])) return;
    if (ts.isJsxText(node)) add(jsxText(node.text), 'exact', rel);
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      // Plus-chains are handled at the chain root
      const p = node.parent;
      if (!(ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.PlusToken)) add(node.text.trim(), 'exact', rel);
    } else if (ts.isTemplateExpression(node)) {
      let pat = node.head.text, i = 0;
      for (const span of node.templateSpans) { pat += '{' + (i++) + '}' + span.literal.text; }
      add(pat.trim(), 'pattern', rel);
      // also the literal pieces alone (they may render separately)
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken &&
      !(ts.isBinaryExpression(node.parent) && node.parent.operatorToken.kind === ts.SyntaxKind.PlusToken)) {
      const parts = []; flattenPlus(node, sf, parts);
      if (parts.some(p => p.t && CJK.test(p.t))) {
        let pat = '', i = 0;
        for (const p of parts) pat += p.e ? '{' + (i++) + '}' : p.t;
        add(pat.trim(), i ? 'pattern' : 'exact', rel);
        for (const p of parts) if (p.t) add(p.t.trim(), 'exact', rel);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
function walkJson(file) {
  const rel = path.relative(root, file);
  const go = (x) => { if (typeof x === 'string') add(x.trim(), 'exact', rel); else if (Array.isArray(x)) x.forEach(go); else if (x && typeof x === 'object') Object.values(x).forEach(go); };
  go(JSON.parse(fs.readFileSync(file, 'utf8')));
}
const files = [];
const scan = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) { if (!/node_modules|dist|\.git/.test(f)) scan(p); } else files.push(p); } };
['app', 'components', 'lib'].forEach(d => fs.existsSync(path.join(root, d)) && scan(path.join(root, d)));
for (const f of files) {
  if (/\.(tsx?|mts)$/.test(f) && !f.endsWith('.d.ts')) walkFile(f);
  else if (f.endsWith('.json')) walkJson(f);
}
const rows = [...out.values()].map(v => ({ s: v.s, kind: v.kind, files: [...v.files] }));
fs.writeFileSync(process.argv[3], JSON.stringify(rows, null, 0));
const by = {};
for (const r of rows) for (const f of r.files) { by[f] = by[f] || [0, 0]; by[f][0]++; by[f][1] += [...r.s].filter(c => CJK.test(c)).length; }
console.log('unique strings', rows.length, 'patterns', rows.filter(r => r.kind === 'pattern').length);
console.log('total CJK chars', rows.reduce((a, r) => a + [...r.s].filter(c => CJK.test(c)).length, 0));
Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).forEach(([f, [n, c]]) => console.log(String(n).padStart(5), String(c).padStart(7), f));
