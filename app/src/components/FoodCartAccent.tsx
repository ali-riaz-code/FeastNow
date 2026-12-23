import cart from "../../../landing/assets/svg/cart.svg?raw";

// Keep the landing artwork inline for its fonts and scope its root class away from checkout.
const artwork = cart.replace('class="cart"', 'class="food-cart-accent__art"');

export function FoodCartAccent() {
  return <div className="food-cart-accent" aria-hidden="true" dangerouslySetInnerHTML={{ __html: artwork }} />;
}
