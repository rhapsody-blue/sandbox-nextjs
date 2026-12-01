import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { TaskDetail } from "@/components/tasks/task-detail";
import { createTaskFixture } from "@/test/fixtures/tasks";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => "/",
}));

// Mock deleteTask action
vi.mock("@/lib/actions/tasks", () => ({
  deleteTask: vi.fn(),
}));

describe("TaskDetail", () => {
  it("renders task title", () => {
    const task = createTaskFixture({ title: "My Important Task" });
    render(<TaskDetail task={task} />);
    expect(
      screen.getByRole("heading", { name: "My Important Task" })
    ).toBeInTheDocument();
  });

  it("renders task description", () => {
    const task = createTaskFixture({
      description: "This is a detailed description",
    });
    render(<TaskDetail task={task} />);
    expect(screen.getByText("This is a detailed description")).toBeInTheDocument();
  });

  it("renders placeholder when description is null", () => {
    const task = createTaskFixture({ description: null });
    render(<TaskDetail task={task} />);
    expect(
      screen.getByText("No description has been added.")
    ).toBeInTheDocument();
  });

  it("renders placeholder when description is empty string", () => {
    const task = createTaskFixture({ description: "" });
    render(<TaskDetail task={task} />);
    expect(
      screen.getByText("No description has been added.")
    ).toBeInTheDocument();
  });

  it("renders status badge with correct status", () => {
    const task = createTaskFixture({ status: "IN_PROGRESS" });
    render(<TaskDetail task={task} />);
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });

  it("renders back to tasks link", () => {
    const task = createTaskFixture();
    render(<TaskDetail task={task} />);
    const backLink = screen.getByRole("link", { name: /Back to tasks/ });
    expect(backLink).toHaveAttribute("href", "/");
  });

  it("renders edit task button with correct link", () => {
    const task = createTaskFixture({ id: "task-123" });
    render(<TaskDetail task={task} />);
    const editLink = screen.getByRole("link", { name: "Edit task" });
    expect(editLink).toHaveAttribute("href", "/tasks/task-123/edit");
  });

  it("renders delete button", () => {
    const task = createTaskFixture({ title: "Task to Delete" });
    render(<TaskDetail task={task} />);
    expect(
      screen.getByRole("button", { name: "Delete Task to Delete" })
    ).toBeInTheDocument();
  });

  it("renders all status types correctly", () => {
    const todoTask = createTaskFixture({ status: "TODO" });
    const { rerender } = render(<TaskDetail task={todoTask} />);
    expect(screen.getByText("To do")).toBeInTheDocument();

    const inProgressTask = createTaskFixture({ status: "IN_PROGRESS" });
    rerender(<TaskDetail task={inProgressTask} />);
    expect(screen.getByText("In progress")).toBeInTheDocument();

    const doneTask = createTaskFixture({ status: "DONE" });
    rerender(<TaskDetail task={doneTask} />);
    expect(screen.getByText("Done")).toBeInTheDocument();
  });

  it("preserves whitespace in description", () => {
    const task = createTaskFixture({
      description: "Line 1\nLine 2\n\nLine 4",
    });
    const { container } = render(<TaskDetail task={task} />);
    const description = container.querySelector(".whitespace-pre-wrap");
    expect(description).toBeInTheDocument();
    expect(description?.textContent).toBe("Line 1\nLine 2\n\nLine 4");
  });
});
