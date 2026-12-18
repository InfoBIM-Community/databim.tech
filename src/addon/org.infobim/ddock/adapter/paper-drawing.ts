import { openPdf } from '@/ontobdc/shared/adapter/pdf-pages';

/** The files that are drawings on paper: a page of a PDF, or an image. */
export type PaperKind = 'pdf' | 'image';

export const PDF_EXTENSIONS = ['.pdf'];
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];
export const PAPER_EXTENSIONS = [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS];

const MM_PER_INCH = 25.4;
/** How many points a PDF has in an inch. */
const POINTS_PER_INCH = 72;
/** The longest side, in pixels, of what a page or an image is drawn as in the 3D view: the size a texture can safely have. */
const MAX_SIDE_PX = 4096;

/** What a path is drawn from, by its extension; none when it is not a drawing on paper. */
export function paperKindOf(path: string): PaperKind | null {
  const name = path.toLowerCase();
  if (PDF_EXTENSIONS.some((extension) => name.endsWith(extension))) return 'pdf';
  if (IMAGE_EXTENSIONS.some((extension) => name.endsWith(extension))) return 'image';
  return null;
}

/** How many pages the PDF has. */
export async function pdfPageCount(file: Blob): Promise<number> {
  const pdf = await openPdf(file);
  try {
    return pdf.numPages;
  } finally {
    void pdf.destroy();
  }
}

/** The size of a page of the PDF, in millimetres of paper. */
export async function pdfPageSizeMm(file: Blob, page: number): Promise<{ width: number; height: number }> {
  const pdf = await openPdf(file);
  try {
    const { width, height } = (await pdf.getPage(page)).getViewport({ scale: 1 });
    return { width: (width * MM_PER_INCH) / POINTS_PER_INCH, height: (height * MM_PER_INCH) / POINTS_PER_INCH };
  } finally {
    void pdf.destroy();
  }
}

/** The size of an image in pixels. */
export async function imageSizePx(file: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

/** The size of an image in millimetres of paper, from its pixels and the resolution it was made at (dots per inch). */
export function imageSizeMm(pixels: { width: number; height: number }, dpi: number): { width: number; height: number } {
  return { width: (pixels.width * MM_PER_INCH) / dpi, height: (pixels.height * MM_PER_INCH) / dpi };
}

/** Draws the page of the PDF, or the image, on a canvas whose longest side is as long as a texture can be, over white: paper is not transparent. */
export async function renderPaper(file: Blob, kind: PaperKind, page: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser gave no canvas to draw the drawing on.');
  if (kind === 'image') {
    const bitmap = await createImageBitmap(file);
    try {
      const ratio = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
      bitmap.close();
    }
    return canvas;
  }

  const pdf = await openPdf(file);
  try {
    const sheet = await pdf.getPage(page);
    const base = sheet.getViewport({ scale: 1 });
    const viewport = sheet.getViewport({ scale: MAX_SIDE_PX / Math.max(base.width, base.height) });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await sheet.render({ canvasContext: context, viewport }).promise;
  } finally {
    void pdf.destroy();
  }
  return canvas;
}
