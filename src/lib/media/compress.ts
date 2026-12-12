const DEFAULT_MAX_DIMENSION = 1600;
const DEFAULT_QUALITY = 0.82;

function getOutputExtension(mimeType: string): string {
  if (mimeType === "image/webp") {
    return "webp";
  }
  return "jpg";
}

function replaceFileExtension(fileName: string, extension: string): string {
  const baseName = fileName.replace(/\.[^.]+$/, "") || "upload";
  return `${baseName}.${extension}`;
}

function loadImageElement(file: File): Promise<{
  image: HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        image: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image decode failed"));
    };
    img.src = objectUrl;
  });
}

/**
 * Resizes and compresses browser-selected image files via HTMLCanvasElement,
 * safely returning the original File if Canvas APIs are unavailable or decoding fails.
 */
export async function compressImageFile(
  file: File,
  maxDimension = DEFAULT_MAX_DIMENSION,
  quality = DEFAULT_QUALITY
): Promise<File> {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    !file.type.startsWith("image/")
  ) {
    return file;
  }

  let cleanup: (() => void) | null = null;

  try {
    const loaded = await loadImageElement(file);
    cleanup = loaded.cleanup;

    const { width, height, image } = loaded;
    if (width <= 0 || height <= 0) {
      return file;
    }

    const largestSide = Math.max(width, height);
    const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      return file;
    }

    context.drawImage(image, 0, 0, targetWidth, targetHeight);

    const outputMime =
      file.type === "image/webp" ? "image/webp" : "image/jpeg";

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), outputMime, quality);
    });

    if (!blob) {
      return file;
    }

    if (scale === 1 && blob.size >= file.size) {
      return file;
    }

    const outputName = replaceFileExtension(
      file.name,
      getOutputExtension(outputMime)
    );

    return new File([blob], outputName, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    cleanup?.();
  }
}
