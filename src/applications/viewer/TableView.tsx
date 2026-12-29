import { useState } from "react";
import { compareCells, parseCsv } from "./csv.ts";

export function TableView({ text }: { text: string }) {
  const [sort, setSort] = useState<{ column: number; isDescending: boolean }>();
  const [header = [], ...rows] = parseCsv(text);
  if (sort) {
    const direction = sort.isDescending ? -1 : 1;
    rows.sort((a, b) => compareCells(a[sort.column] ?? "", b[sort.column] ?? "") * direction);
  }
  return (
    <div className="h-full p-4">
      <div className="paper h-full overflow-auto rounded-sm shadow-lg shadow-black/30">
        <table className="min-w-full text-left text-sm tabular-nums select-text">
          <thead className="sticky top-0 bg-[#7fa58f]">
            <tr>
              {header.map((title, column) => {
                const isSorted = sort?.column === column;
                return (
                  <th
                    key={column}
                    aria-sort={isSorted ? (sort.isDescending ? "descending" : "ascending") : "none"}
                    className="p-0 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSort({ column, isDescending: isSorted && !sort.isDescending });
                      }}
                      className="w-full px-3 py-2 text-left whitespace-nowrap hover:bg-black/10"
                    >
                      {title}
                      {isSorted && (
                        <span aria-hidden="true">{sort.isDescending ? " ↓" : " ↑"}</span>
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, index) => (
              <tr key={index} className="border-t border-border hover:bg-elevated/60">
                {cells.map((cell, column) => (
                  <td
                    key={column}
                    className="max-w-md border-r border-border px-3 last:border-r-0 py-1.5 wrap-anywhere whitespace-pre-wrap"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
