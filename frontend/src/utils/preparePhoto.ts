const MAX_SIDE = 1540;
const JPEG_QUALITY = 0.9; // keeps the request well under the backend's 4 MB limit

// Returns the photo as a JPEG data URL without EXIF. Rejects if the browser cannot open the file.
export async function preparePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> applies the EXIF orientation, and unlike createImageBitmap it also opens HEIC in Safari.
    const image = new Image();
    image.src = url;
    await image.decode();

    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);

    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ffffff"; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high"; // keep small label text readable
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    // An empty canvas gives "data:," instead of throwing.
    if (!dataUrl.startsWith("data:image/jpeg")) throw new Error("Could not prepare the photo");
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}
