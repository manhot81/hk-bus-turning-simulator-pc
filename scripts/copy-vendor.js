const fs = require('fs');
const path = require('path');

const destDir = path.join(__dirname, '..', 'src', 'renderer', 'vendor');
fs.mkdirSync(destDir, { recursive: true });

const files = [
  {
    src: path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.min.js'),
    dest: path.join(destDir, 'three.min.js'),
    label: 'Three.js r128'
  },
  {
    src: path.join(__dirname, '..', 'node_modules', 'three', 'examples', 'js', 'loaders', 'GLTFLoader.js'),
    dest: path.join(destDir, 'GLTFLoader.js'),
    label: 'Three.js r128 GLTFLoader'
  }
];

for (const f of files) {
  if (!fs.existsSync(f.src)) {
    console.error('Could not find vendor file at:', f.src);
    process.exit(1);
  }
  fs.copyFileSync(f.src, f.dest);
  console.log('Copied', f.label, 'to', f.dest);
}
