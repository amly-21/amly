import Image from "next/image";

export default function BrandBadge({ size, decorative = false }) {
  return (
    <Image
      className="brand-badge"
      src="/images/amly.png"
      width={size}
      height={size}
      alt={decorative ? "" : "AMLY Moroccan Heritage"}
    />
  );
}
