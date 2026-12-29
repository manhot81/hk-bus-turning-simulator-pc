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
  if (f.label === 'Three.js r128 GLTFLoader') {
    let code = fs.readFileSync(f.src, 'utf8');
    // Three.js r128 GLTFLoader uses ImageBitmapLoader -> fetch('blob:null/...') which fails on Electron file:// origin.
    // Force TextureLoader (HTML <img> decode) so embedded GLB JPEG/PNG textures load 100% reliably offline!
    const needle = 'if ( typeof createImageBitmap !== \'undefined\' && /Firefox/.test( navigator.userAgent ) === false )';
    if (!code.includes(needle)) {
      console.error('Could not find ImageBitmapLoader branch in GLTFLoader.js to patch!');
      process.exit(1);
    }
    code = code.replace(needle, 'if ( false /* patched for Electron file:// offline GLB support */ )');
    fs.writeFileSync(f.dest, code, 'utf8');
    console.log('Copied & patched', f.label, '(TextureLoader offline mode) to', f.dest);
  } else {
    fs.copyFileSync(f.src, f.dest);
    console.log('Copied', f.label, 'to', f.dest);
  }
}
