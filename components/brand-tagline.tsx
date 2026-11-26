// Edit this list to change the public brand tagline.
export const brandTaglines = [
  "Research with context.",
  "Understand the signal.",
  "Decide with clarity.",
];
export function BrandTagline() {
  const text = brandTaglines.join("   ·   ");
  return (
    <div className="brand-tagline" aria-label={brandTaglines.join(" ")}>
      <div aria-hidden="true">
        <span>{text} · </span>
        <span>{text} · </span>
      </div>
    </div>
  );
}
