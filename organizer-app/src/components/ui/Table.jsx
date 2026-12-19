// columns: [{ key, header, render?(row), className?, hideOnCard? }]
// Desktop: table. Below md: stacked cards.
export default function Table({ columns, rows, rowKey = (r) => r._id, onRowClick }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
        <table className="min-w-full text-left text-sm">
          <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`px-4 py-3 font-medium ${c.className || ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`odd:bg-white even:bg-slate-50/60 ${onRowClick ? "cursor-pointer hover:bg-brand-50" : ""}`}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 align-middle ${c.className || ""}`}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            {columns
              .filter((c) => !c.hideOnCard)
              .map((c) => (
                <div key={c.key} className="flex items-start justify-between gap-3 py-1 text-sm">
                  <span className="text-slate-500">{c.header}</span>
                  <span className="text-right text-slate-900">{c.render ? c.render(row) : row[c.key]}</span>
                </div>
              ))}
          </div>
        ))}
      </div>
    </>
  );
}
