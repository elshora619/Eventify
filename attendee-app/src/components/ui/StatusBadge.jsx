import Badge from "./Badge";
import { getStatusInfo } from "../../utils/status";

// kind: event | booking | checkout | ticket | flag
export default function StatusBadge({ kind, value, className }) {
  const { label, color } = getStatusInfo(kind, value);
  return (
    <Badge color={color} className={className}>
      {label}
    </Badge>
  );
}
