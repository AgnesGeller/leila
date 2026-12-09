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
  const png=await sharp(path.join(root,'icon.png')).resize(256,256).png().toBuffer(),header=Buffer.alloc(22);
  header.writeUInt16LE(1,2);header.writeUInt16LE(1,4);header.writeUInt16LE(1,10);header.writeUInt16LE(32,12);header.writeUInt32LE(png.length,14);header.writeUInt32LE(22,18);
  await fs.writeFile(path.join(root,'favicon.ico'),Buffer.concat([header,png]));
})();
