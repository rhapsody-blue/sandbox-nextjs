import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskList } from "@/components/tasks/task-list";
import { createTaskFixture, mockTasks } from "@/test/fixtures/tasks";

// Mock the deleteTask action
vi.mock("@/lib/actions/tasks", () => ({
  deleteTask: vi.fn(),
}));

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const { deleteTask } = await import("@/lib/actions/tasks");

describe("TaskList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders list of tasks", () => {
    render(<TaskList tasks={mockTasks} />);
    expect(screen.getByText("First Task")).toBeInTheDocument();
    expect(screen.getByText("Second Task")).toBeInTheDocument();
    expect(screen.getByText("Third Task")).toBeInTheDocument();
  });

  it("renders task descriptions", () => {
    render(<TaskList tasks={mockTasks} />);
    expect(screen.getByText("Description for first task")).toBeInTheDocument();
  });

  it("renders status badges for each task", () => {
    render(<TaskList tasks={mockTasks} />);
    expect(screen.getByText("To do")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Done")).toBeInTheDocument();
  });

  it("renders links to task detail pages", () => {
    render(<TaskList tasks={mockTasks} />);
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute(
      "href",
      "/tasks/00000000-0000-4000-8000-000000000001"
    );
  });

  it("renders delete button for each task", () => {
    render(<TaskList tasks={mockTasks} />);
    const deleteButtons = screen.getAllByRole("button", { name: /Delete/ });
    expect(deleteButtons).toHaveLength(3);
  });

  it("shows empty state when no tasks", () => {
    render(<TaskList tasks={[]} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(
      screen.getByText("Create a task to get started.")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create task" })).toHaveAttribute(
      "href",
      "/tasks/new"
    );
  });

  it("opens delete confirmation dialog on delete button click", async () => {
    const user = userEvent.setup();
    const task = createTaskFixture({ title: "Task to Delete" });
    render(<TaskList tasks={[task]} />);

    await user.click(screen.getByRole("button", { name: "Delete Task to Delete" }));

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Delete task?")).toBeInTheDocument();
    expect(
      screen.getByText(/Delete "Task to Delete"/)
    ).toBeInTheDocument();
  });

  it("closes dialog on cancel", async () => {
    const user = userEvent.setup();
    const task = createTaskFixture();
    render(<TaskList tasks={[task]} />);

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("calls deleteTask on confirmation", async () => {
    const user = userEvent.setup();
    const mockDeleteTask = vi.mocked(deleteTask);
    mockDeleteTask.mockResolvedValue({ success: true });

    const task = createTaskFixture({ id: "task-to-delete" });
    render(<TaskList tasks={[task]} />);

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    await waitFor(() => {
      expect(mockDeleteTask).toHaveBeenCalledWith("task-to-delete");
    });
  });

  it("displays error message on delete failure", async () => {
    const user = userEvent.setup();
    const mockDeleteTask = vi.mocked(deleteTask);
    mockDeleteTask.mockResolvedValue({
      success: false,
      errors: { _form: "Failed to delete task" },
    });

    const task = createTaskFixture();
    render(<TaskList tasks={[task]} />);

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    expect(await screen.findByText("Failed to delete task")).toBeInTheDocument();
  });

  it("displays error when delete action returns array of errors", async () => {
    const user = userEvent.setup();
    const mockDeleteTask = vi.mocked(deleteTask);
    mockDeleteTask.mockResolvedValue({
      success: false,
      errors: { _form: ["Error 1", "Error 2"] },
    });

    const task = createTaskFixture();
    render(<TaskList tasks={[task]} />);

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));

    expect(await screen.findByText("Error 1, Error 2")).toBeInTheDocument();
  });

  it("clears previous error when opening new delete dialog", async () => {
    const user = userEvent.setup();
    const mockDeleteTask = vi.mocked(deleteTask);
    mockDeleteTask.mockResolvedValue({
      success: false,
      errors: { _form: "Delete error" },
    });

    const tasks = [
      createTaskFixture({ id: "task-1", title: "Task 1" }),
      createTaskFixture({ id: "task-2", title: "Task 2" }),
    ];
    render(<TaskList tasks={tasks} />);

    // First delete attempt with error
    await user.click(screen.getByRole("button", { name: "Delete Task 1" }));
    await user.click(screen.getByRole("button", { name: "Delete task" }));
    expect(await screen.findByText("Delete error")).toBeInTheDocument();

    // Second delete attempt should clear previous error
    await user.click(screen.getByRole("button", { name: "Delete Task 2" }));
    expect(screen.queryByText("Delete error")).not.toBeInTheDocument();
  });
});
