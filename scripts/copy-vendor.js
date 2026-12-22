const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.min.js');
const destDir = path.join(__dirname, '..', 'src', 'renderer', 'vendor');
const dest = path.join(destDir, 'three.min.js');

if (!fs.existsSync(src)) {
  console.error('Could not find three.min.js at:', src);
  process.exit(1);
}

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log('Copied Three.js r128 to', dest);
