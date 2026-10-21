interface CategoryChipsProps {
  categories: string[];
  selected: string;
  onSelect: (category: string) => void;
}

export default function CategoryChips({ categories, selected, onSelect }: CategoryChipsProps) {
  return (
    <nav aria-label="Categorías" className="mb-9 flex flex-wrap gap-2.5">
      {categories.map((category) => {
        const active = category === selected;
        return (
          <button
            key={category}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(category)}
            className={`min-h-[46px] rounded-full border-[1.5px] px-5 text-[15.5px] font-medium hover:border-terracotta ${
              active ? "border-ink bg-ink text-cream" : "border-line-strong bg-transparent text-ink"
            }`}
          >
            {category}
          </button>
        );
      })}
    </nav>
  );
}
