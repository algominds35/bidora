import Image from "next/image";

/**
 * Exact approved product mockup art for the marketing hero (right panel only).
 * Left-side CTAs stay real HTML — this is visual chrome only.
 */
export function HeroProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[640px]">
      <Image
        src="/marketing/hero-product-preview.png"
        alt="Bidora Opportunity Analysis product preview"
        width={997}
        height={837}
        priority
        sizes="(max-width: 1024px) 100vw, 640px"
        className="h-auto w-full drop-shadow-[0_40px_80px_rgba(0,0,0,0.45)]"
      />
    </div>
  );
}
