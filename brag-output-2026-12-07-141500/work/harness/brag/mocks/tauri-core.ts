export async function invoke(cmd: string, args: any = {}): Promise<any> {
  if (cmd === 'read_file_as_data_url') {
    const p: string = args.filePath || '';
    if (p.startsWith('/brag/')) return p;
    const m = p.match(/([^/\\]+?)(_thumb)?\.(mp4|jpg)$/);
    return m ? `/brag/th_${m[1]}.jpg` : '';
  }
  if (cmd === 'check_file_exists') return true;
  return null;
}
