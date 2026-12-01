import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { TASK_STATUSES } from "@/lib/db/schema";
import { StatusBadge } from "./status-badge";

const meta = {
  title: "Tasks/StatusBadge",
  component: StatusBadge,
  tags: ["autodocs"],
  args: {
    status: "TODO",
  },
  argTypes: {
    status: {
      control: "select",
      options: TASK_STATUSES,
    },
  },
} satisfies Meta<typeof StatusBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Todo: Story = {};

export const AllStatuses: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      {TASK_STATUSES.map((status) => (
        <StatusBadge key={status} status={status} />
      ))}
    </div>
  ),
};
