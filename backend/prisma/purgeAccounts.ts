import "dotenv/config";
import { PrismaClient } from "@prisma/client";

// One-off cleanup: remove every previously-entered account (customer, admin,
// restaurant owner, delivery/rider) and all data that hangs off them, giving a
// clean slate. Promo codes are catalogue config, not accounts, so they are kept.
//
// Deletion order respects the foreign keys in schema.prisma (children first).
async function main() {
  const prisma = new PrismaClient();
  try {
    const orderItems = await prisma.orderItem.deleteMany();
    const orders = await prisma.order.deleteMany();
    const ratings = await prisma.rating.deleteMany();
    const menuItems = await prisma.menuItem.deleteMany();
    const restaurants = await prisma.restaurantProfile.deleteMany();
    const offers = await prisma.deliveryOffer.deleteMany();
    const partners = await prisma.deliveryPartnerProfile.deleteMany();
    const otps = await prisma.otpChallenge.deleteMany();
    const users = await prisma.user.deleteMany();

    console.log(
      `Purged accounts and related data:\n` +
        `  users:            ${users.count}\n` +
        `  restaurants:      ${restaurants.count}\n` +
        `  delivery partners:${partners.count}\n` +
        `  menu items:       ${menuItems.count}\n` +
        `  orders:           ${orders.count} (items: ${orderItems.count})\n` +
        `  ratings:          ${ratings.count}\n` +
        `  delivery offers:  ${offers.count}\n` +
        `  otp challenges:   ${otps.count}`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});