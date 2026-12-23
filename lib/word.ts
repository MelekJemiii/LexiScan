// Runs in the browser. Changed clauses become real tracked changes, so the other side sees them in Word.
export interface Edit {
  start: number;
  end: number;
  replacement: string;
}

export async function toWord(title: string, text: string, edits: Edit[] = []): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, InsertedTextRun, DeletedTextRun } = await import('docx');
  const date = new Date().toISOString();
  const track = { author: 'LexiScan', date };
  const sorted = [...edits].sort((a, b) => a.start - b.start).filter((e, i, all) => i === 0 || e.start >= all[i - 1].end);

  let id = 1;
  let at = 0;
  const paragraphs: InstanceType<typeof Paragraph>[] = [];
  for (const line of text.split('\n')) {
    const lineEnd = at + line.length;
    const runs: (InstanceType<typeof TextRun> | InstanceType<typeof InsertedTextRun> | InstanceType<typeof DeletedTextRun>)[] = [];
    let cursor = at;
    for (const e of sorted.filter((x) => x.start < lineEnd && x.end > at)) {
      const from = Math.max(e.start, at);
      const to = Math.min(e.end, lineEnd);
      if (from > cursor) runs.push(new TextRun(text.slice(cursor, from)));
      runs.push(new DeletedTextRun({ text: text.slice(from, to), id: id++, ...track }));
      if (e.start >= at) runs.push(new InsertedTextRun({ text: e.replacement, id: id++, ...track }));
      cursor = to;
    }
    if (cursor < lineEnd) runs.push(new TextRun(text.slice(cursor, lineEnd)));
    paragraphs.push(new Paragraph({ children: runs, spacing: { after: 80 } }));
    at = lineEnd + 1;
  }
  return Packer.toBlob(new Document({ title, creator: 'LexiScan', sections: [{ children: paragraphs }] }));
}

export function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
