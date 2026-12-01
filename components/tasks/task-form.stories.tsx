import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { Card } from "@/components/ui/card";
import type { FormState } from "@/lib/constants/task";
import { createTaskFixture } from "@/test/fixtures/tasks";
import { TaskForm } from "./task-form";

// The form receives its Server Action as a prop, so stories pass a fake action
// instead of touching the database.
const succeed = fn(async (): Promise<FormState> => ({ success: true }));

const meta = {
  title: "Tasks/TaskForm",
  component: TaskForm,
  tags: ["autodocs"],
  args: {
    action: succeed,
    submitLabel: "Create task",
  },
  decorators: [
    (Story) => (
      <Card className="max-w-[870px] gap-0 rounded-xl p-6 shadow-sm ring-1 ring-foreground/5">
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof TaskForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Create: Story = {};

export const Edit: Story = {
  args: {
    task: createTaskFixture({
      title: "Plan project launch",
      description: "Prepare the launch checklist and coordinate the release.",
      status: "IN_PROGRESS",
    }),
    submitLabel: "Save changes",
  },
};

export const WithErrors: Story = {
  args: {
    action: fn(
      async (): Promise<FormState> => ({
        success: false,
        errors: {
          _form: ["Failed to create task. Please try again."],
          title: ["Title is required"],
        },
      })
    ),
  },
};
