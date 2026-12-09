// Development utility; sharp is only needed to regenerate the checked-in PNG files.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
(async () => {
  const root = path.join(__dirname, '..', 'assets');
  for (const name of ['icon','share']) {
    await sharp(await fs.readFile(path.join(root, name+'.svg'))).png().toFile(path.join(root,name+'.png'));
  }
  console.log('PNG assets generated.');
  await sharp(path.join(root,'icon.png')).resize(192,192).png().toFile(path.join(root,'icon-192.png'));
})();
