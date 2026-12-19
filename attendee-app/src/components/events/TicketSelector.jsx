import { Minus, Plus } from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import { formatCurrency } from "../../utils/format";

// quantities: { [ticketTypeId]: number }
export default function TicketSelector({ ticketTypes, quantities, onChange }) {
  const set = (id, value, max) => onChange({ ...quantities, [id]: Math.max(0, Math.min(max, value)) });
  return (
    <div className="space-y-3">
      {ticketTypes.map((t) => {
        const qty = quantities[t._id] || 0;
        return (
          <Card key={t._id} className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium text-slate-900">{t.name}</p>
              <p className="text-sm text-slate-500">
                <span className="tabular-nums font-medium text-accent-500">{formatCurrency(t.price)}</span> · {t.availableQuantity} left
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" aria-label={`Decrease ${t.name}`} disabled={qty <= 0} onClick={() => set(t._id, qty - 1, t.availableQuantity)}>
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-6 text-center tabular-nums">{qty}</span>
              <Button variant="secondary" size="sm" aria-label={`Increase ${t.name}`} disabled={qty >= t.availableQuantity} onClick={() => set(t._id, qty + 1, t.availableQuantity)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
