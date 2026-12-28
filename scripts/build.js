const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', 'public');
for (const file of ['app.js', 'data.js', 'sw.js']) {
  new vm.Script(fs.readFileSync(path.join(root, file), 'utf8'), { filename: file });
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
for (const icon of manifest.icons) {
  if (!fs.existsSync(path.join(root, icon.src))) throw new Error(`Missing icon: ${icon.src}`);
}
console.log('Camp Checklist is ready to serve from public/.');
