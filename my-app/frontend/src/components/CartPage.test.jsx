import { fireEvent, render, screen } from "@testing-library/react";
import CartPage from "./CartPage";

const baseProps = {
  cart: [],
  onBack: vi.fn(),
  onRemoveLine: vi.fn(),
  onPlaceOrder: vi.fn(),
  note: "",
  setNote: vi.fn(),
  placing: false,
  error: null,
  orderType: "dine_in",
  tableLabel: "",
  setTableLabel: vi.fn(),
  customerName: "",
  setCustomerName: vi.fn(),
  customerPhone: "",
  setCustomerPhone: vi.fn(),
  deliveryAddress: "",
  setDeliveryAddress: vi.fn(),
  onEditCheckout: vi.fn(),
};

const sampleLine = {
  name: "Hummus",
  total: 7,
  qty: 1,
  removed: [],
  notes: null,
  addOns: [],
  photo: null,
};

function renderCart(overrides = {}) {
  return render(<CartPage {...baseProps} {...overrides} />);
}

describe("CartPage", () => {
  it("shows an empty-cart message and no checkout form when the cart is empty", () => {
    renderCart({ cart: [] });
    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /place order/i })).not.toBeInTheDocument();
  });

  it("renders line items and the correct subtotal", () => {
    renderCart({ cart: [sampleLine, { ...sampleLine, name: "Pepsi", total: 3.5 }] });
    expect(screen.getByText("Hummus")).toBeInTheDocument();
    expect(screen.getByText("Pepsi")).toBeInTheDocument();
    expect(screen.getByText("$10.50")).toBeInTheDocument(); // subtotal
  });

  it("calls onRemoveLine with the right index when the remove button is clicked", () => {
    const onRemoveLine = vi.fn();
    renderCart({
      cart: [sampleLine, { ...sampleLine, name: "Pepsi", total: 3.5 }],
      onRemoveLine,
    });
    fireEvent.click(screen.getByLabelText("Remove Pepsi from cart"));
    expect(onRemoveLine).toHaveBeenCalledWith(1);
  });

  it("calls onPlaceOrder when the place order button is clicked", () => {
    const onPlaceOrder = vi.fn();
    renderCart({ cart: [sampleLine], onPlaceOrder });
    fireEvent.click(screen.getByRole("button", { name: /place order/i }));
    expect(onPlaceOrder).toHaveBeenCalled();
  });

  it("disables the button and shows a placing state while placing=true", () => {
    renderCart({ cart: [sampleLine], placing: true });
    const button = screen.getByRole("button", { name: /placing order/i });
    expect(button).toBeDisabled();
  });

  it("shows the error message when one is present", () => {
    renderCart({ cart: [sampleLine], error: "Couldn't place the order — try again." });
    expect(screen.getByText("Couldn't place the order — try again.")).toBeInTheDocument();
  });

  it("shows a table number field for a dine-in order", () => {
    renderCart({ cart: [sampleLine], orderType: "dine_in" });
    expect(screen.getByPlaceholderText("Table number")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Your name")).not.toBeInTheDocument();
  });

  it("shows name/phone fields for a pickup order, no table number", () => {
    renderCart({ cart: [sampleLine], orderType: "pickup" });
    expect(screen.getByPlaceholderText("Your name")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Phone number")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Table number")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Delivery address")).not.toBeInTheDocument();
  });

  it("shows name/phone/address fields for a delivery order", () => {
    renderCart({ cart: [sampleLine], orderType: "delivery" });
    expect(screen.getByPlaceholderText("Your name")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Phone number")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Delivery address")).toBeInTheDocument();
  });
});
