import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "@/components/tasks/status-badge";

describe("StatusBadge", () => {
  it("renders TODO status with correct label and styling", () => {
    render(<StatusBadge status="TODO" />);
    const badge = screen.getByText("To do");
    expect(badge).toBeInTheDocument();
  });

  it("renders IN_PROGRESS status with correct label and styling", () => {
    render(<StatusBadge status="IN_PROGRESS" />);
    const badge = screen.getByText("In progress");
    expect(badge).toBeInTheDocument();
  });

  it("renders DONE status with correct label and styling", () => {
    render(<StatusBadge status="DONE" />);
    const badge = screen.getByText("Done");
    expect(badge).toBeInTheDocument();
  });

  it("applies correct variant for each status", () => {
    const { rerender } = render(<StatusBadge status="TODO" />);
    let badge = screen.getByText("To do");
    expect(badge).toHaveClass("bg-secondary");

    rerender(<StatusBadge status="IN_PROGRESS" />);
    badge = screen.getByText("In progress");
    expect(badge).toHaveClass("bg-orange-50");

    rerender(<StatusBadge status="DONE" />);
    badge = screen.getByText("Done");
    expect(badge).toHaveClass("bg-emerald-50");
  });
});
