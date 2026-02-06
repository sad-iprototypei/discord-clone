const fs = require('fs');
const path = require('path');

/**
 * Simple ICO file generator
 * Creates a minimal valid ICO file with a simple colored square
 */
function createSimpleICO(outputPath) {
  // ICO file header
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(1, 4); // Count: 1 image

  // ICO directory entry (16x16 icon)
  const entry = Buffer.alloc(16);
  entry.writeUInt8(16, 0);   // Width
  entry.writeUInt8(16, 1);   // Height
  entry.writeUInt8(0, 2);    // Colors (0 = >256)
  entry.writeUInt8(0, 3);    // Reserved
  entry.writeUInt16LE(1, 4); // Color planes
  entry.writeUInt16LE(32, 6); // Bits per pixel
  entry.writeUInt32LE(40 + 16 * 16 * 4, 8); // Size of image data
  entry.writeUInt32LE(22, 12); // Offset to image data

  // BMP Info Header
  const infoHeader = Buffer.alloc(40);
  infoHeader.writeUInt32LE(40, 0);   // Header size
  infoHeader.writeInt32LE(16, 4);    // Width
  infoHeader.writeInt32LE(32, 8);    // Height (double for XOR and AND masks)
  infoHeader.writeUInt16LE(1, 12);   // Planes
  infoHeader.writeUInt16LE(32, 14);  // Bits per pixel
  infoHeader.writeUInt32LE(0, 16);   // Compression
  infoHeader.writeUInt32LE(16 * 16 * 4, 20); // Image size
  infoHeader.writeInt32LE(0, 24);    // X pixels per meter
  infoHeader.writeInt32LE(0, 28);    // Y pixels per meter
  infoHeader.writeUInt32LE(0, 32);   // Colors used
  infoHeader.writeUInt32LE(0, 36);   // Important colors

  // Create 16x16 pixel data (BGRA format) - Blue/Purple gradient
  const pixelData = Buffer.alloc(16 * 16 * 4);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const offset = (y * 16 + x) * 4;
      // Create a Discord-like blurple gradient
      pixelData[offset] = Math.floor(88 + (y / 16) * 50);     // B
      pixelData[offset + 1] = Math.floor(101 + (x / 16) * 30); // G
      pixelData[offset + 2] = Math.floor(242 - (y / 16) * 50); // R
      pixelData[offset + 3] = 255; // A (fully opaque)
    }
  }

  // Combine all parts
  const icoFile = Buffer.concat([header, entry, infoHeader, pixelData]);
  
  fs.writeFileSync(outputPath, icoFile);
  console.log(`Created icon: ${outputPath}`);
}

// Create the icon
const assetsDir = path.join(__dirname, 'assets');
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

createSimpleICO(path.join(assetsDir, 'icon.ico'));
console.log('Icon created successfully!');
