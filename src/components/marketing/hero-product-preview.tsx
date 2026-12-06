import Image from "next/image";

/**
 * Approved Opportunity Analysis mockup (cleaned: no OS chrome / no baked bg).
 */
export function HeroProductPreview() {
  return (
    <div className="hero-product-stage relative w-full">
      <div className="hero-product-preview relative">
        <Image
          src="/marketing/hero-product-preview.png"
          alt="Bidora Opportunity Analysis — qualification fit, recommended projects and personnel"
          width={1888}
          height={1616}
          priority
          quality={95}
          sizes="(max-width: 1024px) 92vw, 56vw"
          className="h-auto w-full"
        />
      </div>
    </div>
  );
}
