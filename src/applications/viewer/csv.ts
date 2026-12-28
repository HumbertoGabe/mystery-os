const DELIMITERS = [",", ";", "\t"];

function detectDelimiter(text: string): string {
  const [firstLine = ""] = text.replace(/"[^"]*"/g, "").split(/\r?\n/, 1);
  const count = (delimiter: string) => firstLine.split(delimiter).length;
  return DELIMITERS.reduce((best, next) => (count(next) > count(best) ? next : best));
}

/** Rows of cells, all with the same number of columns. */
export function parseCsv(source: string, delimiter = detectDelimiter(source)): string[][] {
  const text = source.replace(/^\ufeff/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;
  let hasContent = false;

  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = "";
    hasContent = false;
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (text.charAt(index + 1) === '"') {
        cell += '"';
        index += 1;
      } else isQuoted = false;
    } else if (char === '"' && cell === "") {
      isQuoted = true;
      hasContent = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
      hasContent = true;
    } else if (char === "\n") endRow();
    else if (char !== "\r" || text.charAt(index + 1) !== "\n") {
      cell += char;
      hasContent = true;
    }
  }
  if (hasContent) endRow();

  const width = Math.max(0, ...rows.map((cells) => cells.length));
  return rows.map((cells) => [...cells, ...Array<string>(width - cells.length).fill("")]);
}

/** Understands "1.234,56" and "1,234.56": the last separator is the decimal one. */
function parseNumber(cell: string): number | null {
  const text = cell.replace(/^(-?)\s*(?:R\$|US\$|\$|€)\s*/, "$1").replace(/%$/, "");
  if (!/^-?\d[\d.,]*$/.test(text)) return null;
  const decimal = text.lastIndexOf(",") > text.lastIndexOf(".") ? "," : ".";
  const isThousands = decimal === "." && /^-?\d{1,3}(\.\d{3})+$/.test(text);
  const digits = isThousands
    ? text.replaceAll(".", "")
    : text.replaceAll(decimal === "," ? "." : ",", "").replace(decimal, ".");
  const number = Number(digits);
  return Number.isNaN(number) ? null : number;
}

function sortableDate(cell: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})(.*)$/.exec(cell);
  if (!match) return null;
  const [, day = "", month = "", year = "", rest = ""] = match;
  return `${year}-${month}-${day}${rest}`;
}

const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

export function compareCells(a: string, b: string): number {
  const numbers = [parseNumber(a.trim()), parseNumber(b.trim())] as const;
  if (numbers[0] !== null && numbers[1] !== null) return numbers[0] - numbers[1];
  return collator.compare(sortableDate(a) ?? a, sortableDate(b) ?? b);
}
