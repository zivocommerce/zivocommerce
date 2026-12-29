"use client";

interface ProductSpecificationsProps {
  specifications: Record<string, string>;
  title: string;
}

export default function ProductSpecifications({
  specifications,
  title,
}: ProductSpecificationsProps) {
  return (
    <div className="zivo-shelf-attrs">
      <h3>{title}</h3>
      <table className="zivo-attr-gridtable">
        <tbody>
          {Object.entries(specifications).map(([key, value]) => (
            <tr key={key} className="zivo-attr-rank">
              <td className="zivo-attr-tokenkey">{key}</td>
              <td className="zivo-attr-datum">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
