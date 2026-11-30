import React from "react";

interface CypherTableProps {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  dark?: boolean;
}

export const CypherTable: React.FC<CypherTableProps> = ({
  columns,
  rows,
  dark = false,
}) => {
  if (columns.length === 0) return null;

  const wrapperClass = dark
    ? "mt-4 overflow-x-auto border border-stage-border bg-stage"
    : "mt-4 overflow-x-auto border border-hairline bg-surface";
  const headClass = dark
    ? "border-b border-stage-border bg-stage-elevated text-stage-ink"
    : "border-b border-hairline bg-stone-warm text-ink";
  const rowClass = dark
    ? "border-b border-stage-border/80 last:border-b-0 text-stage-ink"
    : "border-b border-hairline last:border-b-0 text-ink";

  return (
    <div className={wrapperClass}>
      <table className="w-full border-collapse text-start font-mono-tabular text-xs">
        <thead className={headClass}>
          <tr>
            {columns.map((col) => (
              <th key={col} className="px-3 py-2 font-semibold whitespace-nowrap">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={idx} className={rowClass}>
              {columns.map((col) => (
                <td key={col} className="px-3 py-2 align-top">
                  {typeof row[col] === "object"
                    ? JSON.stringify(row[col])
                    : String(row[col] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
