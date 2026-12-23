export const PICTURE_TYPES = "image/jpeg,image/png,image/webp";
export const MAX_PICTURES = 3;
/** The database takes at most 900,000 characters for one picture. */
const MOST = 880_000;
const MAX_MB = 25;

export class PictureProblem extends Error {}

/**
 * Makes a picture small enough to send on a phone connection. Drawing it again as a new JPEG also
 * leaves out hidden details, such as where a photo was taken.
 */
export async function preparePicture(file: File): Promise<string> {
  if (!PICTURE_TYPES.split(",").includes(file.type))
    throw new PictureProblem("Choose a JPG, PNG or WebP picture.");
  if (file.size > MAX_MB * 1024 * 1024)
    throw new PictureProblem(`This picture is bigger than ${MAX_MB} MB. Choose a smaller one.`);
  const picture = await createImageBitmap(file).catch(() => {
    throw new PictureProblem("We could not open this picture. Try a screenshot or a JPG.");
  });
  for (const [side, quality] of [
    [1600, 0.82],
    [1400, 0.7],
    [1100, 0.6],
    [800, 0.5],
  ] as const) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext("2d");
    if (!context) break;
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", quality);
    if (result.length <= MOST) return result;
  }
  throw new PictureProblem("We could not make this picture small enough. Choose another one.");
}
