import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EmptyState } from "./empty-state";

afterEach(cleanup);

describe("EmptyState", () => {
  it("renders the message as a state line, with no button when there is no action", () => {
    const { container } = render(<EmptyState message="No scripts yet." />);

    const line = container.querySelector("p.state-line");
    expect(line).not.toBeNull();
    expect(line!.textContent).toBe("No scripts yet.");
    expect(line!.getAttribute("data-empty")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is not an alert: an empty view is not an error", () => {
    render(<EmptyState message="Nothing here." action={{ label: "Do it", onClick: () => {} }} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers the next step as a button that runs the action", () => {
    const onClick = vi.fn();
    render(<EmptyState message="No realms match “zzz”." action={{ label: "Clear filter", onClick }} />);

    const button = screen.getByRole("button", { name: "Clear filter" });
    // type="button", so dropping one inside a lookup form never submits it.
    expect(button.getAttribute("type")).toBe("button");
    expect(button.classList.contains("state-line__action")).toBe(true);

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not submit an enclosing form", () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <EmptyState message="No user matches." action={{ label: "Clear search", onClick: () => {} }} />
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("accepts rich content as the message", () => {
    render(
      <EmptyState
        message={
          <>
            No user matches <strong>moul</strong>.
          </>
        }
      />,
    );
    expect(screen.getByText("moul").tagName).toBe("STRONG");
  });
});
