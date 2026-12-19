import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUTPUT_ZIP = path.join(ROOT, 'public/Itqan_Project.zip');
const TOP_FOLDER = 'Itqan_Project';

const ROOT_FILES = [
  '.env.example',
  '.gitignore',
  'README.md',
  'eslint.config.mjs',
  'firebase-applet-config.json',
  'firebase-blueprint.json',
  'firestore.rules',
  'firestore.rules.test.ts',
  'index.html',
  'metadata.json',
  'package.json',
  'security_spec.md',
  'tsconfig.json',
  'vite.config.ts',
];

const INCLUDE_DIRS = ['src', 'scripts'];

function addDirectoryRecursive(zipFolder, absDir) {
  const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const absPath = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.git'].includes(entry.name)) continue;
      addDirectoryRecursive(zipFolder.folder(entry.name), absPath);
    } else if (entry.isFile()) {
      if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
      if (entry.name === 'pack-project.mjs') continue;
      zipFolder.file(entry.name, fs.readFileSync(absPath));
    }
  }
}

async function pack() {
  const zip = new JSZip();
  const rootFolder = zip.folder(TOP_FOLDER);

  for (const file of ROOT_FILES) {
    const absPath = path.join(ROOT, file);
    if (fs.existsSync(absPath)) {
      rootFolder.file(file, fs.readFileSync(absPath));
    }
  }

  for (const dir of INCLUDE_DIRS) {
    const absDir = path.join(ROOT, dir);
    if (fs.existsSync(absDir)) {
      addDirectoryRecursive(rootFolder.folder(dir), absDir);
    }
  }

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  fs.mkdirSync(path.dirname(OUTPUT_ZIP), { recursive: true });
  fs.writeFileSync(OUTPUT_ZIP, buffer);

  const fileCount = Object.values(zip.files).filter((f) => !f.dir).length;
  console.log(`Packed ${fileCount} files -> ${OUTPUT_ZIP} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`);
}

pack().catch((err) => {
  console.error(err);
  process.exit(1);
});
