import { useState } from "react";
import { compareCells, parseCsv } from "./csv.ts";

export function TableView({ text }: { text: string }) {
  const [sort, setSort] = useState<{ column: number; isDescending: boolean }>();
  const [header = [], ...rows] = parseCsv(text);
  if (sort) {
    const direction = sort.isDescending ? -1 : 1;
    rows.sort(
      (a, b) => compareCells(a[sort.column] ?? "", b[sort.column] ?? "") * direction,
    );
  }
  return (
    <div className="h-full overflow-auto">
      <table className="min-w-full text-left text-sm tabular-nums select-text">
        <thead className="sticky top-0 bg-elevated">
          <tr>
            {header.map((title, column) => {
              const isSorted = sort?.column === column;
              return (
                <th
                  key={column}
                  aria-sort={isSorted ? (sort.isDescending ? "descending" : "ascending") : "none"}
                  className="p-0 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSort({ column, isDescending: isSorted && !sort.isDescending });
                    }}
                    className="w-full px-3 py-2 text-left whitespace-nowrap hover:bg-border"
                  >
                    {title}
                    {isSorted && <span aria-hidden="true">{sort.isDescending ? " ↓" : " ↑"}</span>}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, index) => (
            <tr key={index} className="border-t border-border hover:bg-elevated/50">
              {cells.map((cell, column) => (
                <td key={column} className="max-w-md px-3 py-1.5 wrap-anywhere whitespace-pre-wrap">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
