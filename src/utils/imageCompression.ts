const MAX_IMAGE_BYTES = 300 * 1024;
const MAX_IMAGE_SIDE = 4096;
const MIN_IMAGE_SIDE = 256;
const WEBP_QUALITIES = [0.98, 0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7, 0.66, 0.62, 0.58, 0.54, 0.5];

export async function compressImageToWebp(file: File): Promise<File> {
  if (file.type === 'image/webp' && file.size <= MAX_IMAGE_BYTES) {
    return file.name.toLowerCase().endsWith('.webp')
      ? file
      : new File([file], `${file.name.replace(/\.[^.]+$/, '') || 'image'}.webp`, {
          type: 'image/webp',
          lastModified: file.lastModified,
        });
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('এই ছবিটি পড়া যায়নি। অন্য ফরম্যাটের ছবি দিয়ে চেষ্টা করুন।');
  }

  try {
    if (bitmap.width < 1 || bitmap.height < 1) {
      throw new Error('ছবির আকার সঠিক নয়।');
    }

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('ছবি প্রসেস করা যাচ্ছে না।');

    let scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    while (true) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of WEBP_QUALITIES) {
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => {
              if (!result) {
                reject(new Error('ছবিটি WebP ফরম্যাটে রূপান্তর করা যায়নি।'));
                return;
              }
              resolve(result);
            },
            'image/webp',
            quality,
          );
        });

        if (blob.type !== 'image/webp') {
          throw new Error('এই ব্রাউজারে WebP ছবি তৈরি করা যাচ্ছে না।');
        }
        if (blob.size <= MAX_IMAGE_BYTES) {
          const name = file.name.replace(/\.[^.]+$/, '') || 'image';
          return new File([blob], `${name}.webp`, {
            type: 'image/webp',
            lastModified: file.lastModified,
          });
        }
      }

      if (Math.max(canvas.width, canvas.height) <= MIN_IMAGE_SIDE) break;
      scale *= 0.85;
    }
  } finally {
    bitmap.close();
  }

  throw new Error('ছবিটিকে ৩০০ KB-এর মধ্যে আনা যায়নি। ছোট বা অন্য ছবি দিয়ে চেষ্টা করুন।');
}
