import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface AppBuildInfo {
  version: string;
  buildId: string;
  updatedAt: string;
  title: string;
  message: string;
}

const HASH_ROOT_FILES = ['package.json', 'index.html', 'public/sz-sw-offline.js'];
const HASH_DIRS = ['src'];
const HASH_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.json']);

function walkSortedFiles(dirPath: string, out: string[]): void {
  if (!fs.existsSync(dirPath)) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkSortedFiles(full, out);
    } else if (entry.isFile() && HASH_EXTS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
}

export function computeAppBuildInfo(rootDir: string = process.cwd()): AppBuildInfo {
  let pkgVersion = '1.0.0';
  try {
    const pkgRaw = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
    const pkg = JSON.parse(pkgRaw) as { version?: string };
    if (pkg.version && pkg.version !== '0.0.0') {
      pkgVersion = pkg.version;
    }
  } catch {
    // keep default version
  }

  const hash = crypto.createHash('sha256');
  let latestMtimeMs = 0;

  for (const rel of HASH_ROOT_FILES) {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    try {
      const stat = fs.statSync(abs);
      if (stat.mtimeMs > latestMtimeMs) latestMtimeMs = stat.mtimeMs;
      hash.update(rel + '\0');
      hash.update(fs.readFileSync(abs));
      hash.update('\0');
    } catch {
      // skip unreadable file
    }
  }

  const srcFiles: string[] = [];
  for (const dir of HASH_DIRS) {
    walkSortedFiles(path.join(rootDir, dir), srcFiles);
  }
  srcFiles.sort();

  for (const abs of srcFiles) {
    const rel = path.relative(rootDir, abs).replace(/\\/g, '/');
    try {
      const stat = fs.statSync(abs);
      if (stat.mtimeMs > latestMtimeMs) latestMtimeMs = stat.mtimeMs;
      hash.update(rel + '\0');
      hash.update(fs.readFileSync(abs));
      hash.update('\0');
    } catch {
      // skip unreadable file
    }
  }

  const digest = hash.digest('hex').slice(0, 12);
  const updatedAt = latestMtimeMs > 0 ? new Date(latestMtimeMs).toISOString() : new Date().toISOString();

  return {
    version: `${pkgVersion}+${digest.slice(0, 6)}`,
    buildId: digest,
    updatedAt,
    title: 'Naya Update Aaya Hai!',
    message:
      'Smart Zone ka naya update ready hai. Update karke app dobara on karne ke liye neeche Update button dabayein.',
  };
}
