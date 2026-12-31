// Expo's single-page web export ignores +html.tsx, so add the install manifest links here.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'dist', 'index.html');
let html = fs.readFileSync(file, 'utf8');
if (!html.includes('rel="manifest"')) {
  html = html.replace(
    '</head>',
    '<link rel="manifest" href="/manifest.webmanifest">\n<link rel="apple-touch-icon" href="/icon-192.png">\n</head>',
  );
  fs.writeFileSync(file, html);
}
console.log('web-postbuild: manifest linked');
