import { closedPeriodMessage } from "@/data/products";

export default function ClosedBanner() {
  return (
    <div role="status" className="bg-ink px-5 py-2.5 text-center text-[14.5px] text-cream">
      {closedPeriodMessage}
    </div>
  );
}
