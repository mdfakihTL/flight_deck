/** Save text as a file in the browser. Returns false if the browser refused. */
export function downloadText(filename: string, text: string, mime = 'text/plain'): boolean {
  try {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** Save a value as a pretty-printed .json file. */
export function downloadJson(filename: string, value: unknown): boolean {
  return downloadText(filename, `${JSON.stringify(value, null, 2)}\n`, 'application/json');
}

export const MAX_CARD_BYTES = 200 * 1024;

/** Read a small text file chosen by the user. Rejects big files and unknown endings with a plain message. */
export function readCardFile(file: File, extensions: string[] = ['.json']): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_CARD_BYTES) {
      reject(new Error(`That file is ${Math.round(file.size / 1024)} KB. Agent cards are small: the limit is 200 KB.`));
      return;
    }
    const lower = file.name.toLowerCase();
    if (!extensions.some((ext) => lower.endsWith(ext))) {
      reject(new Error(`Please choose a ${extensions.join(' or ')} file.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('The browser could not read that file.'));
    reader.readAsText(file);
  });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
