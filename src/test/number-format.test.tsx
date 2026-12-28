import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  formatDigits,
  NUMBER_STYLE_KEY,
  NumberFormatProvider,
  useNumberFormat,
} from "@/lib/number-format";

afterEach(() => {
  cleanup();
  localStorage.removeItem(NUMBER_STYLE_KEY);
});

function Example() {
  const { formatNumber, setNumberStyle } = useNumberFormat();
  return (
    <>
      <output data-testid="digits">{formatNumber("١٩ رجب 1448 · 05:35")}</output>
      <button onClick={() => setNumberStyle("arabic")}>عربية</button>
      <button onClick={() => setNumberStyle("hindi")}>هندية</button>
    </>
  );
}

describe("number style preference", () => {
  it("shows Arabic 123 digits in times and existing Hindi dates when selected", () => {
    expect(formatDigits("١٩ رجب ١٤٤٨ · 05:35", "arabic")).toBe("19 رجب 1448 · 05:35");
  });
  it("shows Hindi digits when selected without changing the numeric values", () => {
    expect(formatDigits("19 رجب 1448 · 05:35", "hindi")).toBe("١٩ رجب ١٤٤٨ · ٠٥:٣٥");
  });
  it("updates displayed digits immediately and restores the choice after reopening", async () => {
    const view = render(
      <NumberFormatProvider>
        <Example />
      </NumberFormatProvider>,
    );
    fireEvent.click(screen.getByText("عربية"));
    expect(screen.getByTestId("digits")).toHaveTextContent("19 رجب 1448 · 05:35");
    expect(localStorage.getItem(NUMBER_STYLE_KEY)).toBe("arabic");
    view.unmount();
    render(
      <NumberFormatProvider>
        <Example />
      </NumberFormatProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("digits")).toHaveTextContent("19 رجب 1448 · 05:35"),
    );
    fireEvent.click(screen.getByText("هندية"));
    expect(screen.getByTestId("digits")).toHaveTextContent("١٩ رجب ١٤٤٨ · ٠٥:٣٥");
    expect(localStorage.getItem(NUMBER_STYLE_KEY)).toBe("hindi");
  });
});
