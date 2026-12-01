import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import type { FormState } from "@/lib/constants/task";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => "/",
}));

describe("DeleteTaskButton", () => {
  const mockOnDelete = vi.fn<(id: string) => Promise<FormState>>();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders delete button with correct label", () => {
    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );
    expect(
      screen.getByRole("button", { name: "Delete Test Task" })
    ).toBeInTheDocument();
  });

  it("opens confirmation dialog on button click", async () => {
    const user = userEvent.setup();
    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Delete task?")).toBeInTheDocument();
    expect(
      screen.getByText(/Delete “Test Task”/)
    ).toBeInTheDocument();
  });

  it("closes dialog on cancel", async () => {
    const user = userEvent.setup();
    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    expect(mockOnDelete).not.toHaveBeenCalled();
  });

  it("calls onDelete with correct taskId on confirmation", async () => {
    const user = userEvent.setup();
    mockOnDelete.mockResolvedValue({ success: true });

    render(
      <DeleteTaskButton
        taskId="task-123"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    await waitFor(() => {
      expect(mockOnDelete).toHaveBeenCalledWith("task-123");
    });
  });

  it("displays pending state during deletion", async () => {
    const user = userEvent.setup();
    let resolveDelete: (value: FormState) => void;
    const deletePromise = new Promise<FormState>((resolve) => {
      resolveDelete = resolve;
    });
    mockOnDelete.mockReturnValue(deletePromise);

    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    await waitFor(() => {
      expect(screen.getByText("Deleting…")).toBeInTheDocument();
    });

    const cancelButton = screen.getByRole("button", { name: "Cancel" });
    expect(cancelButton).toBeDisabled();

    // Resolve the promise to cleanup
    resolveDelete!({ success: true });
    await waitFor(() => {
      expect(screen.queryByText("Deleting…")).not.toBeInTheDocument();
    });
  });

  it("displays error message on delete failure", async () => {
    const user = userEvent.setup();
    mockOnDelete.mockResolvedValue({
      success: false,
      errors: { _form: "Failed to delete task. Please try again." },
    });

    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    expect(
      await screen.findByText("Failed to delete task. Please try again.")
    ).toBeInTheDocument();
  });

  it("displays error when onDelete returns array of errors", async () => {
    const user = userEvent.setup();
    mockOnDelete.mockResolvedValue({
      success: false,
      errors: { _form: ["Error 1", "Error 2"] },
    });

    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    expect(await screen.findByText("Error 1, Error 2")).toBeInTheDocument();
  });

  it("dialog stays open when delete fails", async () => {
    const user = userEvent.setup();
    mockOnDelete.mockResolvedValue({
      success: false,
      errors: { _form: "Delete failed" },
    });

    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle="Test Task"
        onDelete={mockOnDelete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Delete Test Task" }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    await screen.findByText("Delete failed");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("renders with special characters in task title", () => {
    render(
      <DeleteTaskButton
        taskId="task-1"
        taskTitle='Task with "quotes" & special <characters>'
        onDelete={mockOnDelete}
      />
    );

    expect(
      screen.getByRole("button", {
        name: 'Delete Task with "quotes" & special <characters>',
      })
    ).toBeInTheDocument();
  });
});
