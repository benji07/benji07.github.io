// Enregistre les images : feuille de partage sur téléphone (« Enregistrer
// les images »), téléchargement ailleurs.

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

/** Archive ZIP sans compression (les JPEG le sont déjà). Noms en ASCII. */
export async function zip(files: File[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  // Date MS-DOS, commune à tous les fichiers.
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  const record = (fields: [size: 2 | 4, value: number][]) => {
    const view = new DataView(new ArrayBuffer(fields.reduce((total, [size]) => total + size, 0)));
    let at = 0;
    for (const [size, value] of fields) {
      if (size === 2) view.setUint16(at, value, true);
      else view.setUint32(at, value, true);
      at += size;
    }
    return view.buffer;
  };

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const name = new TextEncoder().encode(file.name);
    // Champs communs à l'en-tête du fichier et à son entrée d'annuaire.
    const common: [2 | 4, number][] = [
      [2, 20], [2, 0], [2, 0], [2, time], [2, date], [4, crc32(bytes)],
      [4, bytes.length], [4, bytes.length], [2, name.length], [2, 0],
    ];
    parts.push(record([[4, 0x04034b50], ...common]), name, bytes);
    directory.push(
      record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]),
      name,
    );
    offset += 30 + name.length + bytes.length;
    directorySize += 46 + name.length;
  }
  const end = record([
    [4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, directorySize], [4, offset], [2, 0],
  ]);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}

/** Vrai si l'appareil peut enregistrer ces fichiers par la feuille de partage. */
export const canShare = (files: File[]) =>
  matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files });

/** À appeler directement au clic : le partage exige un geste de l'utilisateur. */
export async function saveFiles(files: File[], archiveName: string): Promise<void> {
  if (canShare(files)) {
    try {
      await navigator.share({ files });
      return;
    } catch (error) {
      // Feuille de partage fermée sans rien choisir.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  if (files.length === 1) download(files[0], files[0].name);
  else download(await zip(files), archiveName);
}
