import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CATEGORIES } from "@/config/categories";
import { CategoryPicker } from "./CategoryPicker";

describe("CategoryPicker", () => {
  it("shows every category with the current one checked", () => {
    render(<CategoryPicker value="sweep" onChange={() => {}} />);
    expect(screen.getAllByRole("radio")).toHaveLength(CATEGORIES.length);
    expect(screen.getByRole("radio", { name: "Sweep" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("reports the picked category", async () => {
    const onChange = jest.fn();
    render(<CategoryPicker value="sweep" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Submission" }));
    expect(onChange).toHaveBeenCalledWith("sub");
  });
});
