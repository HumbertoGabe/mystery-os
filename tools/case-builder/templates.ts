import type { RenderOptions } from "./render.ts";

// Pages for `renderImage`: only the content has to be written. Choose the finish when rendering.
type Page = Pick<RenderOptions, "html" | "width" | "height">;

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const all = (texts: string[], tag: string) =>
  texts.map((text) => `<${tag}>${escape(text)}</${tag}>`).join("");

/** A paper slip from a shop, on a dark surface. Long lists need a larger `height`. */
export function receipt(content: {
  shop: string;
  /** Address, date, number of the sale. */
  lines: string[];
  items: { name: string; price: string }[];
  total: string;
  footer?: string[];
  height?: number;
}): Page {
  const { shop, lines, items, total, footer = [], height = 2000 } = content;
  const row = (name: string, price: string) =>
    `<p class="row"><span>${escape(name)}</span><span>${escape(price)}</span></p>`;
  return {
    width: 1400,
    height,
    html: `<style>
      body { height: 100vh; display: grid; place-items: center;
        background: #3d3a37; }
      main { width: 860px; padding: 70px 60px; background: linear-gradient(97deg, #f4f1e8, #fbf9f3 45%, #ece8dc);
        font: 34px/1.5 "Courier New", monospace; font-weight: 600; color: #35322f; rotate: -1.6deg;
        box-shadow: 0 14px 40px #000a; }
      p { margin: 0; text-align: center; overflow-wrap: anywhere; }
      h1 { margin: 0 0 16px; font-size: 52px; text-align: center; }
      .row { display: flex; justify-content: space-between; gap: 40px; text-align: left; }
      section { margin: 34px 0; padding: 26px 0; border-block: 3px dashed #6b665e; }
      .total { font-size: 46px; font-weight: 800; }
    </style><main><h1>${escape(shop)}</h1>${all(lines, "p")}
    <section>${items.map(({ name, price }) => row(name, price)).join("")}</section>
    <div class="total">${row("TOTAL", total)}</div><br>${all(footer, "p")}</main>`,
  };
}

/** A printed page with a table: bank statement, list of calls, invoice, timesheet. */
export function statement(content: {
  sender: string;
  title: string;
  /** Pairs above the table, such as the name and number of a client. */
  details: [string, string][];
  columns: string[];
  rows: string[][];
  note?: string;
  color?: string;
}): Page {
  const { sender, title, details, columns, rows, note = "", color = "#274b63" } = content;
  return {
    width: 1500,
    height: 2120,
    html: `<style>
      body { height: 100vh; box-sizing: border-box; padding: 130px 120px; background: #fff;
        font: 27px/1.5 Calibri, Arial, sans-serif; color: #26282b; }
      header { display: flex; justify-content: space-between; align-items: end; padding-bottom: 22px;
        border-bottom: 6px solid ${color}; }
      header b { font: 700 46px Georgia, serif; color: ${color}; }
      dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 30px; margin: 44px 0; }
      dt { color: #6a6f75; } dd { margin: 0; }
      table { width: 100%; border-collapse: collapse; }
      th { padding: 12px 14px; text-align: left; color: #fff; background: ${color}; }
      td { padding: 11px 14px; border-bottom: 1px solid #c9ced3; }
      tr > :last-child { text-align: right; }
      tr:nth-child(even) td { background: #f3f5f6; }
      footer { margin-top: 50px; font-size: 21px; color: #6a6f75; }
    </style><header><b>${escape(sender)}</b><span>${escape(title)}</span></header>
    <dl>${details.map(([name, value]) => all([name], "dt") + all([value], "dd")).join("")}</dl>
    <table><tr>${all(columns, "th")}</tr>
    ${rows.map((cells) => `<tr>${all(cells, "td")}</tr>`).join("")}</table>
    <footer>${escape(note)}</footer>`,
  };
}

/** A lined sheet written by hand. Give each person the same font and ink in the whole case. */
export function handwritten(content: {
  text: string;
  font?: "Ink Free" | "Segoe Print" | "Segoe Script";
  ink?: string;
  height?: number;
}): Page {
  const { text, font = "Segoe Print", ink = "#22356e", height = 2000 } = content;
  // Each line leans a little differently, always the same way for the same text.
  const lines = text.split("\n").map((line, index) => {
    const lean = Math.sin(index * 2.4) * 0.5;
    const shift = Math.sin(index * 1.7) * 10;
    return `<p style="transform:translateX(${shift.toFixed(1)}px) rotate(${lean.toFixed(2)}deg)">${escape(line) || "&nbsp;"}</p>`;
  });
  return {
    width: 1500,
    height,
    html: `<style>
      body { height: 100vh; box-sizing: border-box; padding: 176px 110px 80px 250px;
        background: linear-gradient(90deg, #0000 186px, #d58c8c 186px 190px, #0000 190px),
          repeating-linear-gradient(#0000 0 85px, #a9bfd3 85px 88px), #f8f5ea;
        font: 50px/88px "${font}", cursive; color: ${ink}; }
      p { margin: 0; overflow-wrap: anywhere; transform-origin: left; }
    </style>${lines.join("")}`,
  };
}
