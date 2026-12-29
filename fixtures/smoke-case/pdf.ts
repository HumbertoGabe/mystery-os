type Line = { text: string; y: number; isCovered?: boolean };

/** A PDF written by hand, so that the fixture stays small and always the same. */
export function writePdf(pages: Line[][], info: Record<string, string>): string {
  const streams = pages.map((lines) =>
    lines
      .map(({ text, y, isCovered }) =>
        [
          `BT /F1 18 Tf 40 ${String(y)} Td (${text}) Tj ET`,
          ...(isCovered ? [`0 g 36 ${String(y - 6)} 230 24 re f`] : []),
        ].join("\n"),
      )
      .join("\n"),
  );
  const pageIds = pages.map((_, index) => 4 + index * 2);
  const entries = Object.entries(info).map(([name, value]) => `/${name} (${value})`);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${String(pages.length)} /Kids [${pageIds.map((id) => `${String(id)} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ...streams.flatMap((stream, index) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 300] /Resources << /Font << /F1 3 0 R >> >> /Contents ${String(5 + index * 2)} 0 R >>`,
      `<< /Length ${String(stream.length)} >>\nstream\n${stream}\nendstream`,
    ]),
    `<< ${entries.join(" ")} >>`,
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${String(index + 1)} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  const size = String(objects.length + 1);
  return `${file}xref\n0 ${size}\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size ${size} /Root 1 0 R /Info ${String(objects.length)} 0 R >>\nstartxref\n${String(file.length)}\n%%EOF\n`;
}
