import { Badge } from "@/components/ui/badge";
import { TASK_STATUS_COLORS, TASK_STATUS_LABELS } from "@/lib/constants/task";
import type { TaskStatus } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "border-0 px-2 py-1 text-[10px]",
        TASK_STATUS_COLORS[status]
      )}
    >
      {TASK_STATUS_LABELS[status]}
    </Badge>
  );
}
