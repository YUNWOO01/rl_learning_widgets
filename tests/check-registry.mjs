// data/widgets.json 검증: node tests/check-registry.mjs
// - 필수 필드, id 중복, lecture 정의 여부
// - path 파일 존재 여부, 상대 경로 사용 여부(GitHub Pages 하위 경로 대응)
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'data/widgets.json'), 'utf8'));
const errors = [];
const required = ['id', 'lecture', 'order', 'title', 'description', 'path', 'concepts', 'tags'];

const ids = new Set();
const lectureNums = new Set(data.lectures.map((l) => l.number));

for (const w of data.widgets) {
  for (const f of required) if (w[f] === undefined || w[f] === '') errors.push(`${w.id || '?'}: missing "${f}"`);
  if (ids.has(w.id)) errors.push(`duplicate id: ${w.id}`);
  ids.add(w.id);
  if (w.timestamp !== undefined && !/^\d{1,2}:\d{2}(:\d{2})?–\d{1,2}:\d{2}(:\d{2})?$/.test(w.timestamp)) errors.push(`${w.id}: timestamp must look like "35:30–36:44" (${w.timestamp})`);
  if (!lectureNums.has(w.lecture)) errors.push(`${w.id}: lecture ${w.lecture} not defined in "lectures"`);
  if (w.path.startsWith('/') || /^https?:/.test(w.path)) errors.push(`${w.id}: path must be relative (${w.path})`);
  const file = join(root, w.path);
  if (!existsSync(file)) { errors.push(`${w.id}: file not found ${w.path}`); continue; }

  const html = readFileSync(file, 'utf8');
  // 위젯 위치에서 루트까지의 상대 경로
  const up = relative(dirname(file), root).split('\\').join('/') || '.';
  for (const asset of ['assets/css/common.css', 'assets/js/common.js', 'assets/js/math-utils.js']) {
    if (!html.includes(`${up}/${asset}`)) errors.push(`${w.id}: does not reference ${up}/${asset}`);
  }
  if (/(src|href)="\/(?!\/)/.test(html)) errors.push(`${w.id}: contains root-absolute src/href (breaks on /rl_learning_widgets/ subpath)`);
  if (!html.includes('standalone-only')) errors.push(`${w.id}: no .standalone-only section (embed mode content separation)`);
}

if (errors.length) {
  console.error('widgets.json check FAILED');
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
console.log(`widgets.json OK — ${data.widgets.length} widgets, ${data.lectures.length} lecture(s)`);
