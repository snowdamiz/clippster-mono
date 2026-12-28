function isDesktopRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const candidate = window as unknown as Record<string, unknown>;
  return '__TAURI_INTERNALS__' in candidate || '__TAURI__' in candidate;
}

export async function writeBytesToDisk(
  bytes: Uint8Array | Blob,
  defaultPath: string,
  filters: { name: string; extensions: string[] }[]
) {
  if (isDesktopRuntime()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const path = await save({
      title: 'Save file',
      defaultPath,
      filters,
    });
    if (!path) return null;
    await writeFile(
      path,
      bytes instanceof Blob ? new Uint8Array(await bytes.arrayBuffer()) : bytes
    );
    return path;
  }

  const blobForBrowser = bytes instanceof Blob ? bytes : new Blob([bytes]);
  const objectUrl = URL.createObjectURL(blobForBrowser);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = defaultPath;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
  return defaultPath;
}
