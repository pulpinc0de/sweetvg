import { CakeIcon } from "./Icons";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-[20px] border border-line bg-paper px-8 py-14 text-center">
      <div className="flex size-[84px] items-center justify-center rounded-full bg-rose text-terracotta-text">
        <CakeIcon size={40} />
      </div>
      <h3 className="max-w-[20ch] font-serif text-[26px] leading-[1.15]">{title}</h3>
      <p className="max-w-[36ch] text-ink-soft">{description}</p>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1.5 min-h-12 rounded-full border-[1.5px] border-terracotta px-6 text-[15px] font-semibold text-terracotta-text hover:bg-blush"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
