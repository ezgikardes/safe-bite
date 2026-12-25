type Segment = { start: number; end: number };

const APP1 = 0xe1;
const START_OF_SCAN = 0xda;
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"
const ORIENTATION_TAG = 0x0112;

// The EXIF segment from its 0xff marker to its last byte. Stops at the image data or at a broken segment.
function findExif(jpeg: Uint8Array): Segment | undefined {
  let start = 2;
  while (start + 4 <= jpeg.length && jpeg[start] === 0xff && jpeg[start + 1] !== START_OF_SCAN) {
    const end = start + 2 + ((jpeg[start + 2] << 8) | jpeg[start + 3]);
    if (end > jpeg.length) return undefined;
    if (jpeg[start + 1] === APP1 && EXIF_HEADER.every((byte, i) => jpeg[start + 4 + i] === byte)) return { start, end };
    start = end;
  }
  return undefined;
}

// Clockwise degrees that make the photo upright. 0 when there is no readable orientation.
export function uprightRotation(jpeg: Uint8Array): 0 | 90 | 180 | 270 {
  const exif = findExif(jpeg);
  if (!exif) return 0;
  const tiff = jpeg.subarray(exif.start + 4 + EXIF_HEADER.length, exif.end);
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  try {
    const littleEndian = view.getUint16(0) === 0x4949; // "II", otherwise "MM"
    const directory = view.getUint32(4, littleEndian);
    const count = view.getUint16(directory, littleEndian);
    for (let i = 0; i < count; i++) {
      const entry = directory + 2 + i * 12;
      if (view.getUint16(entry, littleEndian) !== ORIENTATION_TAG) continue;
      const orientation = view.getUint16(entry + 8, littleEndian);
      return orientation === 3 ? 180 : orientation === 6 ? 90 : orientation === 8 ? 270 : 0;
    }
  } catch (error) {
    // DataView throws a RangeError when the EXIF data is cut off.
    if (!(error instanceof RangeError)) throw error;
  }
  return 0;
}

export function removeExif(jpeg: Uint8Array): Uint8Array {
  const exif = findExif(jpeg);
  if (!exif) return jpeg;
  return new Uint8Array([...jpeg.subarray(0, exif.start), ...jpeg.subarray(exif.end)]);
}
