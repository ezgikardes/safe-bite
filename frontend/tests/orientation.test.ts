import { describe, expect, it } from "vitest";
import { removeExif, uprightRotation } from "../scripts/orientation.js";

type ByteOrder = "MM" | "II";

// Hand-built JPEG segments. The segment length counts its own two bytes, not the marker.
const SOI = [0xff, 0xd8];
const APP0_JFIF = [
  0xff, 0xe0, 0x00, 0x10,
  0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
  0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
];
const APP1_XMP = [
  0xff, 0xe1, 0x00, 0x08,
  0x68, 0x74, 0x74, 0x70, 0x3a, 0x00, // "http:\0", an APP1 that is not EXIF
];
const SCAN_AND_EOI = [
  0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, // SOS header
  0x12, 0x34, 0xff, 0x00, 0x56, // image data
  0xff, 0xd9, // EOI
];

// APP1 with a TIFF header and IFD0 holding two entries: Make, then Orientation (0x0112, SHORT).
function exifSegment(byteOrder: ByteOrder, orientation: number): number[] {
  const tiff =
    byteOrder === "MM"
      ? [
          0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // header, IFD0 at offset 8
          0x00, 0x02, // two entries
          0x01, 0x0f, 0x00, 0x02, 0x00, 0x00, 0x00, 0x04, 0x61, 0x62, 0x63, 0x00, // Make "abc"
          0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00,
          0x00, 0x00, 0x00, 0x00, // no next IFD
        ]
      : [
          0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
          0x02, 0x00,
          0x0f, 0x01, 0x02, 0x00, 0x04, 0x00, 0x00, 0x00, 0x61, 0x62, 0x63, 0x00,
          0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
          0x00, 0x00, 0x00, 0x00,
        ];
  return [
    0xff, 0xe1, 0x00, 0x2e, // 2 + 6 + 38 bytes
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    ...tiff,
  ];
}

function jpeg(...segments: number[][]): Uint8Array {
  return new Uint8Array([...SOI, ...segments.flat(), ...SCAN_AND_EOI]);
}

// The file ends in the middle of the orientation entry: 4 + 6 + 8 + 2 + 12 + 6 bytes of APP1.
function cutOffFile(byteOrder: ByteOrder): Uint8Array {
  return new Uint8Array([...SOI, ...exifSegment(byteOrder, 6).slice(0, 38)]);
}

// The segment is well formed, but its TIFF data stops before the orientation entry.
function cutOffIfd(byteOrder: ByteOrder): Uint8Array {
  const kept = exifSegment(byteOrder, 6).slice(4, 32);
  return jpeg([0xff, 0xe1, 0x00, kept.length + 2, ...kept]);
}

describe("photo orientation", () => {
  describe.each<ByteOrder>(["MM", "II"])("byte order %s", (byteOrder) => {
    it.each([
      [1, 0],
      [3, 180],
      [6, 90],
      [8, 270],
    ])("B37 turns EXIF orientation %i by %i degrees", (orientation, degrees) => {
      expect(uprightRotation(jpeg(APP0_JFIF, exifSegment(byteOrder, orientation)))).toBe(degrees);
      expect(uprightRotation(jpeg(exifSegment(byteOrder, orientation)))).toBe(degrees);
    });

    it("B37 does not turn a photo with cut off EXIF", () => {
      expect(uprightRotation(cutOffFile(byteOrder))).toBe(0);
      expect(uprightRotation(cutOffIfd(byteOrder))).toBe(0);
    });
  });

  it("B37 does not turn a photo without EXIF", () => {
    expect(uprightRotation(jpeg(APP0_JFIF))).toBe(0);
    expect(uprightRotation(jpeg())).toBe(0);
  });

  it.each<ByteOrder>(["MM", "II"])("B38 removes only the EXIF segment (%s)", (byteOrder) => {
    const photo = jpeg(APP0_JFIF, exifSegment(byteOrder, 6), APP1_XMP);

    expect(Array.from(removeExif(photo))).toEqual([...SOI, ...APP0_JFIF, ...APP1_XMP, ...SCAN_AND_EOI]);
  });

  it("B38 leaves a photo without EXIF unchanged", () => {
    const photo = jpeg(APP0_JFIF, APP1_XMP);

    expect(Array.from(removeExif(photo))).toEqual([...SOI, ...APP0_JFIF, ...APP1_XMP, ...SCAN_AND_EOI]);
  });
});
