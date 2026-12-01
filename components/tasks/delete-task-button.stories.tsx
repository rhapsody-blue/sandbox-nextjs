import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import type { FormState } from "@/lib/constants/task";
import { DeleteTaskButton } from "./delete-task-button";

const meta = {
  title: "Tasks/DeleteTaskButton",
  component: DeleteTaskButton,
  tags: ["autodocs"],
  args: {
    taskId: "00000000-0000-4000-8000-000000000001",
    taskTitle: "Plan project launch",
    onDelete: fn(async (): Promise<FormState> => ({ success: true })),
  },
} satisfies Meta<typeof DeleteTaskButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const DeleteFails: Story = {
  args: {
    onDelete: fn(
      async (): Promise<FormState> => ({
        success: false,
        errors: { _form: ["Failed to delete task. Please try again."] },
      })
    ),
  },
};
