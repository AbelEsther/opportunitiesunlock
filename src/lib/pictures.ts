export const PICTURE_TYPES = "image/jpeg,image/png,image/webp";
export const MAX_PICTURES = 3;
/** The database takes at most 900,000 characters for one picture. */
const MOST = 880_000;
const MAX_MB = 25;

export class PictureProblem extends Error {}

async function openPicture(file: File) {
  if (!PICTURE_TYPES.split(",").includes(file.type))
    throw new PictureProblem("Choose a JPG, PNG or WebP picture.");
  if (file.size > MAX_MB * 1024 * 1024)
    throw new PictureProblem(`This picture is bigger than ${MAX_MB} MB. Choose a smaller one.`);
  return createImageBitmap(file).catch(() => {
    throw new PictureProblem("We could not open this picture. Try a screenshot or a JPG.");
  });
}

function drawJpeg(
  picture: ImageBitmap,
  [width, height]: [number, number],
  [x, y, w, h]: [number, number, number, number],
  quality: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

/**
 * Makes a picture small enough to send on a phone connection. Drawing it again as a new JPEG also
 * leaves out hidden details, such as where a photo was taken.
 */
export async function preparePicture(file: File): Promise<string> {
  const picture = await openPicture(file);
  for (const [side, quality] of [
    [1600, 0.82],
    [1400, 0.7],
    [1100, 0.6],
    [800, 0.5],
  ] as const) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const result = drawJpeg(
      picture,
      [picture.width * scale, picture.height * scale],
      [0, 0, picture.width, picture.height],
      quality,
    );
    if (!result) break;
    if (result.length <= MOST) return result;
  }
  throw new PictureProblem("We could not make this picture small enough. Choose another one.");
}

/** The middle square of a photo, for a mentor's profile. The database takes up to 250,000 characters. */
export async function prepareProfilePhoto(file: File): Promise<string> {
  const picture = await openPicture(file);
  const side = Math.min(picture.width, picture.height);
  if (side < 150) throw new PictureProblem("This photo is too small. Choose a bigger one.");
  for (const quality of [0.85, 0.7, 0.5]) {
    const result = drawJpeg(
      picture,
      [400, 400],
      // A little above the middle, where a face usually is in a tall photo.
      [(picture.width - side) / 2, (picture.height - side) / 3, side, side],
      quality,
    );
    if (result && result.length <= 240_000) return result;
  }
  throw new PictureProblem("We could not use this photo. Choose another one.");
}

/** A whole logo on a white square, with nothing cut off. */
export async function prepareLogo(file: File): Promise<string> {
  const picture = await openPicture(file);
  const longest = Math.max(picture.width, picture.height);
  if (longest < 100) throw new PictureProblem("This logo is too small. Choose a bigger one.");
  for (const quality of [0.9, 0.75, 0.55]) {
    const result = drawJpeg(
      picture,
      [400, 400],
      // Starts outside the picture where it is not square, so the space around it stays white.
      [(picture.width - longest) / 2, (picture.height - longest) / 2, longest, longest],
      quality,
    );
    if (result && result.length <= 240_000) return result;
  }
  throw new PictureProblem("We could not use this logo. Choose another one.");
}

const CV_MB = 2;
/** A mentor's CV, as a data address. Only a real PDF is taken. */
export async function readCvFile(file: File): Promise<string> {
  if (file.size > CV_MB * 1024 * 1024)
    throw new PictureProblem(`This file is bigger than ${CV_MB} MB. Choose a smaller one.`);
  const start = await file.slice(0, 5).text();
  if (start !== "%PDF-")
    throw new PictureProblem("Choose a PDF. In Word, use Save as and choose PDF.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new PictureProblem("We could not open this file."));
    reader.readAsDataURL(file.slice(0, file.size, "application/pdf"));
  });
  return data;
}
