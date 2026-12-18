// Nested JSON flattener to dotted CSV, fresh contingency build.
// Rules implemented: JS default sort for columns, dotted keys join
// as-is (a.b key and a:{b} share a column), empty object names no
// column, null is an empty cell that still names its column, arrays
// are JSON.stringify text, numbers/booleans exact, LF line ends,
// quote only fields holding comma, quote, LF or CR (quotes doubled).
// Exact-pass candidate: every public example byte-exact locally.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

function cell(v) {
  if (v === null) return '';
  const t = typeof v;
  if (t === 'string') return v;
  if (t === 'number' || t === 'boolean') return String(v);
  return JSON.stringify(v); // arrays only reach here
}

function quote(s) {
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0 &&
      s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return '"' + s.replaceAll('"', '""') + '"';
}

function solve(text) {
  const rows = JSON.parse(text);
  const colSet = new Set();
  const flatRows = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const pairs = [];
    const stack = [[rows[i], '']];
    while (stack.length) {
      const [obj, prefix] = stack.pop();
      for (const k of Object.keys(obj)) {
        const name = prefix ? prefix + '.' + k : k;
        const v = obj[k];
        if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
          if (Object.keys(v).length) stack.push([v, name]);
        } else {
          colSet.add(name);
          pairs.push(name, cell(v));
        }
      }
    }
    flatRows[i] = pairs;
  }
  const cols = [...colSet].sort();
  const index = new Map();
  for (let i = 0; i < cols.length; i++) index.set(cols[i], i);
  const lines = new Array(rows.length + 1);
  lines[0] = cols.map(quote).join(',');
  const cells = new Array(cols.length);
  for (let i = 0; i < rows.length; i++) {
    cells.fill('');
    const pairs = flatRows[i];
    for (let j = 0; j < pairs.length; j += 2) {
      cells[index.get(pairs[j])] = quote(pairs[j + 1]);
    }
    lines[i + 1] = cells.join(',');
  }
  return lines.join('\n') + '\n';
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
let files = [];
try { files = readdirSync(inDir); } catch { files = []; }
for (const f of files) {
  if (!f.endsWith('.in')) continue;
  const text = readFileSync(join(inDir, f), 'utf8');
  writeFileSync(join(outDir, f.slice(0, -3) + '.out'), solve(text));
}
