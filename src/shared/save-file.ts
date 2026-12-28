/** Offers the bytes as a download. */
export function saveFile(name: string, data: Uint8Array | string, type: string): void {
  const part = typeof data === "string" ? data : data.slice();
  const url = URL.createObjectURL(new Blob([part], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The browser reads the address after this function ends.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** Such as 2026-03-10, in the time zone of the computer. */
export function today(): string {
  return new Date().toLocaleDateString("sv-SE");
}
