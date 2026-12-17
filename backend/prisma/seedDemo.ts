// Demo logins + 10 demo restaurants. Runs on every deploy (scripts/build-site.mjs).
// Add-only and safe to re-run: it never deletes anything, and skips restaurants
// that already exist. Demo passwords are reset to the values below each run.
import { PrismaClient, type UserRole } from "@prisma/client";
import { buildSeedData } from "./seedData";
import { hashPassword } from "../src/lib/password";

const DEMO_PASSWORD = "Demo1234!";

const RESTAURANT_NAMES = [
  "Karahi Khaas", "Nihari House 1964", "Biryani Adda", "Angeethi BBQ", "Forno Napoli",
  "Bun Kabab Bros", "Smash Junction", "Dragon Bowl", "Shawarma Stop", "Meetha Mahal",
];

// role -> [email prefix, display name, phone prefix]
const ROLES: [UserRole, string, string, string][] = [
  ["customer", "customer", "Demo Customer", "0311100000"],
  ["restaurant", "owner", "Demo Owner", "0311200000"],
  ["delivery_partner", "rider", "Demo Rider", "0311300000"],
  ["admin", "admin", "Demo Admin", "0311400000"],
];

async function main() {
  const prisma = new PrismaClient();
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const now = new Date();

  // 1) Restaurants with their menus and reviews.
  const wanted = buildSeedData(now).filter((r) => RESTAURANT_NAMES.includes(r.name));
  for (const { menuItems, reviews, ...profile } of wanted) {
    const exists = await prisma.restaurantProfile.findFirst({ where: { name: profile.name } });
    if (exists) continue;
    await prisma.restaurantProfile.create({
      data: {
        ...profile,
        opensAt: "00:00", closesAt: "23:59", // open all day so a demo never hits "closed"
        isDemo: true, isActive: true, approvalStatus: "approved",
        menuItems: { create: menuItems },
        ratings: { create: reviews },
      },
    });
  }

  // 2) Four accounts per role: customer1..4, owner1..4, rider1..4, admin1..4.
  for (const [role, prefix, label, phonePrefix] of ROLES) {
    for (let n = 1; n <= 4; n++) {
      const email = `${prefix}${n}@demo.feastnow.pk`;
      const user = await prisma.user.upsert({
        where: { email },
        update: { passwordHash, role, suspendedAt: null, suspensionReason: null },
        create: { name: `${label} ${n}`, email, phone: `${phonePrefix}${n}`, passwordHash, role },
      });

      if (role === "delivery_partner") {
        await prisma.deliveryPartnerProfile.upsert({
          where: { userId: user.id },
          update: { approvedAt: now },
          create: { userId: user.id, vehicleType: "motorcycle", approvedAt: now },
        });
      }

      if (role === "restaurant") {
        const owned = await prisma.restaurantProfile.findFirst({ where: { userId: user.id } });
        if (owned) continue;
        const free = await prisma.restaurantProfile.findFirst({
          where: { userId: null, name: { in: RESTAURANT_NAMES } },
          orderBy: { name: "asc" },
        });
        if (free) {
          await prisma.restaurantProfile.update({ where: { id: free.id }, data: { userId: user.id } });
        }
      }
    }
  }

  console.log(`Demo data ready: ${wanted.length} restaurants, 16 accounts.`);
  await prisma.$disconnect();
}

main().catch((err) => { console.error(err); process.exit(1); });
