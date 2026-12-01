import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskForm } from "@/components/tasks/task-form";
import { createTaskFixture } from "@/test/fixtures/tasks";
import type { FormState } from "@/lib/constants/task";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => "/",
}));

// The title input is `required`, so jsdom's constraint validation blocks
// submission while it is empty. Fill it in so the mocked action is invoked.
async function submitCreateForm() {
  await userEvent.type(screen.getByLabelText(/Task name/), "Test");
  await userEvent.click(screen.getByRole("button", { name: "Create task" }));
}

describe("TaskForm", () => {
  const mockAction = vi.fn<
    (prevState: FormState, formData: FormData) => Promise<FormState>
  >();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Create Mode", () => {
    it("renders empty form for new task", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      expect(screen.getByLabelText(/Task name/)).toHaveValue("");
      expect(screen.getByLabelText(/Description/)).toHaveValue("");
      expect(
        screen.getByRole("button", { name: "Create task" })
      ).toBeInTheDocument();
    });

    it("does not render status selector in create mode", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      expect(screen.queryByLabelText("Status")).not.toBeInTheDocument();
      expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    });

    it("renders cancel button with link to home", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      const cancelLink = screen.getByRole("link", { name: "Cancel" });
      expect(cancelLink).toHaveAttribute("href", "/");
    });

    it("submits form with valid data", async () => {
      const user = userEvent.setup();
      mockAction.mockResolvedValue({ success: true });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await user.type(screen.getByLabelText(/Task name/), "New Task");
      await user.type(
        screen.getByLabelText(/Description/),
        "Task description"
      );
      await user.click(screen.getByRole("button", { name: "Create task" }));

      await waitFor(() => {
        expect(mockAction).toHaveBeenCalled();
      });

      const formData = mockAction.mock.calls[0][1];
      expect(formData.get("title")).toBe("New Task");
      expect(formData.get("description")).toBe("Task description");
    });
  });

  describe("Edit Mode", () => {
    it("renders pre-filled form with task data", () => {
      const task = createTaskFixture({
        title: "Existing Task",
        description: "Existing description",
        status: "IN_PROGRESS",
      });

      render(
        <TaskForm
          task={task}
          action={mockAction}
          submitLabel="Save changes"
        />
      );

      expect(screen.getByLabelText(/Task name/)).toHaveValue("Existing Task");
      expect(screen.getByLabelText(/Description/)).toHaveValue(
        "Existing description"
      );
      expect(
        screen.getByRole("button", { name: "Save changes" })
      ).toBeInTheDocument();
    });

    it("renders status selector in edit mode", () => {
      const task = createTaskFixture({ status: "TODO" });

      render(
        <TaskForm
          task={task}
          action={mockAction}
          submitLabel="Save changes"
        />
      );

      expect(screen.getByText("Status")).toBeInTheDocument();
      expect(screen.getByRole("combobox")).toBeInTheDocument();
    });

    it("renders cancel button with link to task detail", () => {
      const task = createTaskFixture({ id: "task-123" });

      render(
        <TaskForm
          task={task}
          action={mockAction}
          submitLabel="Save changes"
        />
      );

      const cancelLink = screen.getByRole("link", { name: "Cancel" });
      expect(cancelLink).toHaveAttribute("href", "/tasks/task-123");
    });

    it("renders with null description", () => {
      const task = createTaskFixture({ description: null });

      render(
        <TaskForm
          task={task}
          action={mockAction}
          submitLabel="Save changes"
        />
      );

      expect(screen.getByLabelText(/Description/)).toHaveValue("");
    });
  });

  describe("Validation Errors", () => {
    it("displays title error", async () => {
      mockAction.mockResolvedValue({
        success: false,
        errors: { title: "Title is required" },
      });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await submitCreateForm();

      expect(await screen.findByText("Title is required")).toBeInTheDocument();
    });

    it("displays description error", async () => {
      mockAction.mockResolvedValue({
        success: false,
        errors: {
          description: "Description must be 2000 characters or less",
        },
      });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await submitCreateForm();

      expect(
        await screen.findByText("Description must be 2000 characters or less")
      ).toBeInTheDocument();
    });

    it("displays status error", async () => {
      const task = createTaskFixture();
      mockAction.mockResolvedValue({
        success: false,
        errors: { status: "Invalid status" },
      });

      render(
        <TaskForm
          task={task}
          action={mockAction}
          submitLabel="Save changes"
        />
      );

      await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

      expect(await screen.findByText("Invalid status")).toBeInTheDocument();
    });

    it("displays form-level error", async () => {
      mockAction.mockResolvedValue({
        success: false,
        errors: { _form: "Failed to save task. Please try again." },
      });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await submitCreateForm();

      expect(
        await screen.findByText("Failed to save task. Please try again.")
      ).toBeInTheDocument();
    });

    it("displays form-level error as array", async () => {
      mockAction.mockResolvedValue({
        success: false,
        errors: { _form: ["Error 1", "Error 2"] },
      });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await submitCreateForm();

      expect(await screen.findByText("Error 1, Error 2")).toBeInTheDocument();
    });

    it("displays multiple field errors simultaneously", async () => {
      mockAction.mockResolvedValue({
        success: false,
        errors: {
          title: "Title is required",
          description: "Description is too long",
        },
      });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await submitCreateForm();

      expect(await screen.findByText("Title is required")).toBeInTheDocument();
      expect(screen.getByText("Description is too long")).toBeInTheDocument();
    });
  });

  describe("Form State", () => {
    it("disables submit button while pending", async () => {
      const user = userEvent.setup();
      let resolveAction: (value: FormState) => void;
      const actionPromise = new Promise<FormState>((resolve) => {
        resolveAction = resolve;
      });
      mockAction.mockReturnValue(actionPromise);

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await user.type(screen.getByLabelText(/Task name/), "Test");
      await user.click(screen.getByRole("button", { name: "Create task" }));

      await waitFor(() => {
        const submitButton = screen.getByRole("button", { name: "Saving…" });
        expect(submitButton).toBeDisabled();
      });

      // Cleanup
      resolveAction!({ success: true });
      await waitFor(() => {
        expect(screen.queryByText("Saving…")).not.toBeInTheDocument();
      });
    });

    it("shows pending text during submission", async () => {
      const user = userEvent.setup();
      let resolveAction: (value: FormState) => void;
      const actionPromise = new Promise<FormState>((resolve) => {
        resolveAction = resolve;
      });
      mockAction.mockReturnValue(actionPromise);

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await user.type(screen.getByLabelText(/Task name/), "Test");
      await user.click(screen.getByRole("button", { name: "Create task" }));

      expect(await screen.findByText("Saving…")).toBeInTheDocument();

      // Cleanup
      resolveAction!({ success: true });
      await waitFor(() => {
        expect(screen.queryByText("Saving…")).not.toBeInTheDocument();
      });
    });
  });

  describe("Input Constraints", () => {
    it("limits title to 200 characters", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      const titleInput = screen.getByLabelText(/Task name/);
      expect(titleInput).toHaveAttribute("maxLength", "200");
    });

    it("marks title as required", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      const titleInput = screen.getByLabelText(/Task name/);
      expect(titleInput).toBeRequired();
    });

    it("marks description as optional", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      expect(screen.getByText("Optional")).toBeInTheDocument();
      const descriptionInput = screen.getByLabelText(/Description/);
      expect(descriptionInput).not.toBeRequired();
    });
  });

  describe("Accessibility", () => {
    it("associates labels with inputs", () => {
      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      const titleInput = screen.getByLabelText(/Task name/);
      const descriptionInput = screen.getByLabelText(/Description/);

      expect(titleInput).toHaveAccessibleName();
      expect(descriptionInput).toHaveAccessibleName();
    });

    it("marks invalid fields with aria-invalid", async () => {
      mockAction.mockResolvedValue({
        success: false,
        errors: { title: "Title is required" },
      });

      render(
        <TaskForm
          action={mockAction}
          submitLabel="Create task"
        />
      );

      await submitCreateForm();

      await waitFor(() => {
        const titleInput = screen.getByLabelText(/Task name/);
        expect(titleInput).toHaveAttribute("aria-invalid", "true");
      });
    });
  });
});
