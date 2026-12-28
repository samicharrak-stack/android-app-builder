import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelfRecitation } from "@/components/SelfRecitation";

afterEach(cleanup);
describe("Self recitation", () => {
  it("hides, reveals and plays the selected ayah for self recitation only", () => {
    const listen = vi.fn();
    render(<SelfRecitation text="قُلْ هُوَ اللَّهُ أَحَدٌ" label="الإخلاص" onListen={listen} />);
    expect(screen.queryByText("قُلْ هُوَ اللَّهُ أَحَدٌ")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "كشف الآية" }));
    expect(screen.getByText("قُلْ هُوَ اللَّهُ أَحَدٌ")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "استمع" }));
    expect(listen).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "تسميع بالصوت" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "إخفاء الآية" }));
    expect(screen.queryByText("قُلْ هُوَ اللَّهُ أَحَدٌ")).not.toBeInTheDocument();
  });
});
