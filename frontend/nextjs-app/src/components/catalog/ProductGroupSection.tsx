import { groupVariants } from "@/lib/catalog";
import type { Product, ProductGroup, UserRole } from "@/types/catalog";
import ProductCard from "./ProductCard";

interface ProductGroupSectionProps {
  group: ProductGroup;
  role: UserRole;
  onAddToCart: (product: Product, quantity: number) => void;
}

export default function ProductGroupSection({ group, role, onAddToCart }: ProductGroupSectionProps) {
  return (
    <section className="mb-11">
      <div className="mb-5 flex flex-wrap items-baseline gap-x-3.5 border-b border-[#e3cdb7] pb-2.5">
        <h2 className="font-serif text-[32px] leading-none">{group.title}</h2>
        <span className="text-[14.5px] text-ink-soft">{group.note}</span>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {groupVariants(group.products).map((variants) => (
          <ProductCard key={variants[0].id} variants={variants} role={role} onAddToCart={onAddToCart} />
        ))}
      </div>
    </section>
  );
}
