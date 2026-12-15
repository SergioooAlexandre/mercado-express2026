import { Image } from "@/components/ui/image";
import { CategoryIcon } from "@/components/site/CategoryIcon";
import { CATEGORY_SEED } from "@/lib/categories";
import { resolveProductImage } from "@/lib/product-images";

const iconFor = (category) =>
  CATEGORY_SEED.find((item) => item.slug === category)?.icon || "shopping-basket";

export default function ProductPhoto({ product, className = "h-full w-full object-contain p-4", alt }) {
  const src = resolveProductImage(product);

  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-cream to-sand/60 ${className}`}>
        <CategoryIcon name={iconFor(product?.category)} className="h-1/3 w-1/3 max-h-16 max-w-16 text-brand/35" />
      </div>
    );
  }

  return <Image src={src} alt={alt || product?.name || "Produto"} fittingType="fit" className={className} />;
}