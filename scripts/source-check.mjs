import { readdirSync, readFileSync, lstatSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
// Match reviewed public graphics byte for byte. Keep historical digests
// when replacing an image so that history checks still cover earlier versions.
const publicImages = new Map([
  ['assets/app-icon.png', ['1ec0d39696bdd13bb1c8a581f187bcf8232eb87f453c2cd584748dbd9c16e660']],
  ['assets/adaptive-icon-foreground.png', ['0e78271500b8f5a2399f207a0960327952bbd8ee93e419dc4abf35fc21de6f5f']],
  ['assets/adaptive-icon-monochrome.png', ['750ad32f498eb06734947d4de39f07863a36a1cce2b34454101f299ce8689876']],
  ['docs/images/mobile-preview.png', ['63f5e765a00f82dbe3d5bddc2aa78390f3cb4738c246801acac3fb7989b1068f']],
]);
export const roots = ['src', 'plugins', 'scripts', 'tests', 'docs', 'fixtures', '.github', 'modules', 'server'];
export const files = ['AGENTS.md', 'README.md', 'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', 'package.json', 'package-lock.json', 'app.config.js', 'fingerprint.config.js', 'tsconfig.json', 'tsconfig.tests.json', 'eslint.config.js', '.gitignore', '.env.example', ...publicImages.keys()];
export function publicFiles() {
  const found = new Set(files.filter(f => { try { return lstatSync(path.join(root, f)).isFile(); } catch { return false; } }));
  for (const file of publicImages.keys()) {
    if (!found.has(file)) throw Error(`Missing or unsafe public image: ${file}`);
  }
  const visit = dir => { for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const relative = `${dir}/${entry.name}`;
    if (entry.isDirectory() && ['__pycache__', 'build', '.gradle'].includes(entry.name)) continue;
    if (['src/features/chart-runtime.ts', 'src/features/mermaid-runtime.ts', 'src/features/katex-style.ts'].includes(relative)) continue;
    if (entry.isSymbolicLink()) throw Error(`Symlink forbidden: ${relative}`);
    if (entry.isDirectory()) visit(relative); else found.add(relative);
  } };
  for (const dir of roots) { try { lstatSync(path.join(root, dir)); } catch { continue; } visit(dir); }
  return [...found].sort();
}
// Personal deny terms belong in the caller's environment, never in this source.
// A source archive can be checked without Git; --history additionally checks
// every reachable commit and its author/committer metadata before publication.
const privateTerms = JSON.parse(process.env.SOURCE_PRIVATE_TERMS_JSON || '[]');
if (!Array.isArray(privateTerms) || privateTerms.some(value => typeof value !== 'string' || !value))
  throw Error('SOURCE_PRIVATE_TERMS_JSON must be a JSON array of nonempty strings.');
const forbidden = [/(?:\/Users\/|\/home\/)[^/\s]+\//, /[A-Z]:\\Users\\[^\\\s]+\\/i,
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
  /(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{20,}/, /sk-[A-Za-z0-9_-]{20,}/,
  /AKIA[A-Z0-9]{16}/];
const noticeFiles = new Set(['docs/third-party-license-texts.txt', 'docs/dependency-licenses.json', 'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', 'package-lock.json', 'src/features/chart-LICENSE.txt', 'src/features/mermaid-LICENSE.txt', 'src/features/katex-LICENSE.txt']);
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const publicEmail = value => /@(?:users\.noreply\.github\.com|[^@]+\.(?:invalid|test)|example\.(?:com|org|net))$/i.test(value);
export function assertPublicText(file, text) {
  if (/\.(?:png|jpe?g|pdf|docx|p12|keystore|jks|mobileprovision|ipa|apk|aab)$/i.test(file)) throw Error(`Private/binary file: ${file}`);
  if (text.includes('\0') || forbidden.some(pattern => pattern.test(text)) || privateTerms.some(term => text.toLowerCase().includes(term.toLowerCase())))
    throw Error(`Potential private material: ${file}`);
  if (!noticeFiles.has(file) && [...text.matchAll(emailPattern)].some(match => !publicEmail(match[0])))
    throw Error(`Non-example contact address: ${file}`);
}
function assertPublicFile(file, bytes) {
  const approvedDigests = publicImages.get(file);
  if (!approvedDigests) return assertPublicText(file, bytes.toString('utf8'));
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (!approvedDigests.includes(digest)) throw Error(`Unexpected public image content: ${file}`);
}
for (const file of publicFiles()) assertPublicFile(file, readFileSync(path.join(root, file)));
export function auditHistory() {
  // Collected dependency notices can exceed Node's default 1 MiB output limit.
  const git = (args, encoding = 'utf8') => execFileSync('git', args, { cwd: root, encoding, maxBuffer: 32 * 1024 * 1024 });
  if (path.resolve(git(['rev-parse', '--show-toplevel']).trim()) !== path.resolve(root)) throw Error('Run history checks in this repository.');
  if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') throw Error('History scan requires a full clone (git fetch --unshallow).');
  const commits = git(['rev-list', '--all']).trim().split('\n').filter(Boolean);
  const seen = new Set();
  for (const commit of commits) {
    const metadata = git(['show', '-s', '--format=%an%x00%ae%x00%cn%x00%ce%x00%B', commit]);
    assertPublicText('commit metadata', metadata.replaceAll('\0', '\n'));
    const fields = metadata.split('\0');
    if (!publicEmail(fields[1]) || !publicEmail(fields[3])) throw Error(`Non-public commit identity: ${commit}`);
    for (const entry of git(['ls-tree', '-rz', commit]).split('\0').filter(Boolean)) {
      const [info, file] = entry.split('\t'); const [mode, type, sha] = info.split(' ');
      if (type !== 'blob' || !['100644', '100755'].includes(mode)) throw Error(`Unsupported history entry: ${file}`);
      if (!files.includes(file) && !roots.some(dir => file.startsWith(dir + '/'))) throw Error(`Unlisted history file: ${file}`);
      const key = `${sha}:${file}`;
      if (!seen.has(key)) { assertPublicFile(file, git(['cat-file', 'blob', sha], 'buffer')); seen.add(key); }
    }
  }
  return { commits: commits.length, entries: seen.size };
}
if (process.argv[1]?.endsWith('source-check.mjs')) {
  console.log(`Source privacy check: ${publicFiles().length} allowlisted files passed.`);
  if (process.argv.includes('--history')) console.log('History privacy check:', auditHistory());
}
