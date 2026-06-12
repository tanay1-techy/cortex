const fs = require('fs');
const path = require('path');

const srcDir = 'C:\\Users\\DELL\\.gemini\\antigravity-ide\\brain\\dc095862-c2fe-48ef-a632-42fa1f3e2f62';
const destDir = path.join(__dirname, 'frontend', 'public');

const filesToCopy = [
  'media__1781202724340.png',
  'media__1781202731082.png',
  'media__1781202736154.png',
  'media__1781202741171.png',
  'media__1781202745496.png'
];

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

filesToCopy.forEach(file => {
  const srcPath = path.join(srcDir, file);
  const destPath = path.join(destDir, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`Copied ${file} to public/`);
  } else {
    console.warn(`Source file not found: ${srcPath}`);
  }
});

// Also copy landing.html to public/
const landingSrc = path.join(__dirname, 'landing.html');
const landingDest = path.join(destDir, 'landing.html');
if (fs.existsSync(landingSrc)) {
  fs.copyFileSync(landingSrc, landingDest);
  console.log(`Copied landing.html to public/`);
}
