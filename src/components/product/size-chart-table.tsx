import { sizeChart, sizeChartNote } from "@/config/size-chart";

export function SizeChartTable({ sizes }: { sizes?: string[] }) {
  const rows = sizes?.length ? sizeChart.filter((r) => sizes.includes(r.size)) : sizeChart;
  return (
    <div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <caption className="sr-only">Body measurements in inches by size</caption>
          <thead className="bg-secondary text-left">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Size
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Bust (in)
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Waist (in)
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Hip (in)
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Shoulder (in)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.size}>
                <th scope="row" className="px-4 py-3 font-semibold">
                  {r.size}
                </th>
                <td className="px-4 py-3">{r.bust}</td>
                <td className="px-4 py-3">{r.waist}</td>
                <td className="px-4 py-3">{r.hip}</td>
                <td className="px-4 py-3">{r.shoulder}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{sizeChartNote}</p>
    </div>
  );
}
