function calculateTotal(price, quantity) {
  // TODO: Add input validation
  // BUG: Negative quantities are not handled
  return price * quantity;
}

console.log(calculateTotal(100, 2));