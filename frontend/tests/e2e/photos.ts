import type { Page } from "@playwright/test";

// Test photos are drawn in the browser: four coloured quarters, so a turned or mirrored photo is noticed.

type Color = "red" | "green" | "blue" | "yellow";
export type Quarters = { topLeft: Color; topRight: Color; bottomLeft: Color; bottomRight: Color };

export const STORED_QUARTERS: Quarters = { topLeft: "red", topRight: "green", bottomLeft: "blue", bottomRight: "yellow" };

// STORED_QUARTERS turned 90 degrees clockwise (EXIF orientation 6): the stored left edge is on top.
export const TURNED_QUARTERS: Quarters = { topLeft: "blue", topRight: "red", bottomLeft: "yellow", bottomRight: "green" };

export type PhotoFile = { name: string; mimeType: string; buffer: Buffer };

export async function makePhoto(
  page: Page,
  {
    width = 400,
    height = 300,
    type = "image/jpeg",
    name = "label.jpg",
  }: { width?: number; height?: number; type?: "image/jpeg" | "image/png"; name?: string } = {},
): Promise<PhotoFile> {
  const base64 = await page.evaluate(
    ({ width, height, type, quarters }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      const places = [
        [quarters.topLeft, 0, 0],
        [quarters.topRight, 1, 0],
        [quarters.bottomLeft, 0, 1],
        [quarters.bottomRight, 1, 1],
      ] as const;
      // Pure colours, so that they can be recognised after JPEG compression.
      const fills = { red: "#ff0000", green: "#00ff00", blue: "#0000ff", yellow: "#ffff00" };
      for (const [color, column, row] of places) {
        context.fillStyle = fills[color];
        context.fillRect((column * width) / 2, (row * height) / 2, width / 2, height / 2);
      }
      return canvas.toDataURL(type, 0.95).split(",")[1];
    },
    { width, height, type, quarters: STORED_QUARTERS },
  );
  return { name, mimeType: type, buffer: Buffer.from(base64, "base64") };
}

// Puts an APP1 EXIF segment with only the orientation tag right after the JPEG start marker.
export function withExifOrientation(photo: PhotoFile, orientation: number): PhotoFile {
  const exif = Buffer.from([
    0xff, 0xe1, 0x00, 0x22, // APP1, 2 + 6 + 26 bytes
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // TIFF header, IFD0 at offset 8
    0x00, 0x01, // one entry
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, // Orientation, SHORT
    0x00, 0x00, 0x00, 0x00, // no next IFD
  ]);
  return { ...photo, buffer: Buffer.concat([photo.buffer.subarray(0, 2), exif, photo.buffer.subarray(2)]) };
}

export function isJpeg(bytes: Buffer): boolean {
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

// Walks the segments before the image data and looks for an APP1 that starts with "Exif\0\0".
export function hasExif(bytes: Buffer): boolean {
  let offset = 2;
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff && bytes[offset + 1] !== 0xda) {
    if (bytes[offset + 1] === 0xe1 && bytes.toString("latin1", offset + 4, offset + 10) === "Exif\0\0") return true;
    offset += 2 + bytes.readUInt16BE(offset + 2);
  }
  return false;
}

// Decodes a JPEG in the browser and names the colour in the middle of each quarter.
export async function readPhoto(
  page: Page,
  base64: string,
): Promise<{ width: number; height: number; quarters: Record<keyof Quarters, string> }> {
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);

    function colorAt(x: number, y: number): string {
      const [red, green, blue] = context.getImageData(bitmap.width * x, bitmap.height * y, 1, 1).data;
      // Each channel must be clearly on or clearly off. Anything in between is reported as it is.
      const channels = [red, green, blue].map((value) => (value > 190 ? "1" : value < 65 ? "0" : "?")).join("");
      const names: Record<string, string> = { "100": "red", "010": "green", "001": "blue", "110": "yellow" };
      return names[channels] ?? `rgb(${red}, ${green}, ${blue})`;
    }

    return {
      width: bitmap.width,
      height: bitmap.height,
      quarters: {
        topLeft: colorAt(0.25, 0.25),
        topRight: colorAt(0.75, 0.25),
        bottomLeft: colorAt(0.25, 0.75),
        bottomRight: colorAt(0.75, 0.75),
      },
    };
  }, base64);
}
