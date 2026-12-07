export default function Rating({ average, count }: { average: number; count: number }) {
  const filled = Math.round(average);
  return (
    <span
      className="inline-flex items-center gap-1.5 text-sm text-bone-300"
      role="img"
      aria-label={`Rated ${average.toFixed(1)} out of 5 from ${count} reviews`}
    >
      <span aria-hidden="true" className="tracking-tight text-gold-500">
        {"★".repeat(filled)}
        <span className="text-bone-300/25">{"★".repeat(5 - filled)}</span>
      </span>
      <span aria-hidden="true">
        {average.toFixed(1)} <span className="text-bone-300/60">({count})</span>
      </span>
    </span>
  );
}
