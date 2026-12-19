import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(ROOT, 'projects/wathiqa');
const OUTPUT_ZIP = path.join(ROOT, 'public/Wathiqa_Project.zip');
const TOP_FOLDER = 'Wathiqa_Project';

const EXCLUDED_DIRS = new Set(['node_modules', 'dist', '.git', '.vite']);

function addDirectoryRecursive(zipFolder, absDir) {
  const entries = fs
    .readdirSync(absDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const absPath = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      addDirectoryRecursive(zipFolder.folder(entry.name), absPath);
    } else if (entry.isFile()) {
      if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
      if (entry.name.endsWith('.zip') || entry.name.endsWith('.pptx')) continue;
      if (entry.name === '.DS_Store') continue;
      zipFolder.file(entry.name, fs.readFileSync(absPath));
    }
  }
}

async function pack() {
  if (!fs.existsSync(SOURCE_DIR)) {
    throw new Error(`Missing source directory: ${SOURCE_DIR}`);
  }

  const zip = new JSZip();
  const rootFolder = zip.folder(TOP_FOLDER);
  addDirectoryRecursive(rootFolder, SOURCE_DIR);

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  fs.mkdirSync(path.dirname(OUTPUT_ZIP), { recursive: true });
  fs.writeFileSync(OUTPUT_ZIP, buffer);

  const fileList = Object.values(zip.files)
    .filter((f) => !f.dir)
    .map((f) => f.name);
  console.log(
    `Packed ${fileList.length} files -> ${OUTPUT_ZIP} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`,
  );
  console.log(fileList.join('\n'));
}

pack().catch((err) => {
  console.error(err);
  process.exit(1);
});
