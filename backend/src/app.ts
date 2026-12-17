import express from "express";
import cors from "cors";
import type { PrismaClient } from "@prisma/client";
import { createUserRepository } from "./repositories/userRepository";
import { geocodeAddress } from "./lib/geocode";
import { createOtpRepository } from "./repositories/otpRepository";
import { createRestaurantRepository } from "./repositories/restaurantRepository";
import { createOrderRepository } from "./repositories/orderRepository";
import { createOwnerRepository } from "./repositories/ownerRepository";
import { createDeliveryRepository } from "./repositories/deliveryRepository";
import { createAdminRepository } from "./repositories/adminRepository";
import { createPromoRepository } from "./repositories/promoRepository";
import { createAuthRouter } from "./routes/authRouter";
import { createMeRouter } from "./routes/meRouter";
import { createCustomerRouter } from "./routes/customerRouter";
import { createCustomerOrdersRouter } from "./routes/customerOrdersRouter";
import { createOwnerRouter } from "./routes/ownerRouter";
import { createOwnerOrdersRouter } from "./routes/ownerOrdersRouter";
import { createOwnerMenuRouter } from "./routes/ownerMenuRouter";
import { createRestaurantsRouter } from "./routes/restaurantsRouter";
import { createSearchRouter } from "./routes/searchRouter";
import { createDeliveryRouter } from "./routes/deliveryRouter";
import { createAdminRouter } from "./routes/adminRouter";
import { errorHandler } from "./middleware/errorHandler";

export interface AppConfig {
  prisma: PrismaClient;
  jwtSecret: string;
  frontendOrigins: string[];
  sendOtpEmail: (to: string, otp: string) => Promise<void>;
}

export function createApp(config: AppConfig) {
  const app = express();
  app.set("trust proxy", 1); // needed behind Vercel's proxy for X-Forwarded-For without triggering express-rate-limit ValidationError
  app.use(cors({ origin: config.frontendOrigins }));
  // Raised from the 100kb default so owners can submit compressed base64
  // profile/menu photos (stored inline in the existing image URL columns).
  app.use(express.json({ limit: "4mb" }));

  const userRepo = createUserRepository(config.prisma);
  const otpRepo = createOtpRepository(config.prisma);
  const restaurantRepo = createRestaurantRepository(config.prisma);
  const orderRepo = createOrderRepository(config.prisma);
  const ownerRepo = createOwnerRepository(config.prisma);
  const deliveryRepo = createDeliveryRepository(config.prisma);
  const adminRepo = createAdminRepository(config.prisma);
  const promoRepo = createPromoRepository(config.prisma);

  app.get("/health", (_req, res) => res.status(200).json({ ok: true }));
  app.get("/api/health", (_req, res) => res.status(200).json({ ok: true }));
  app.use("/api/auth", createAuthRouter({
    userRepo, otpRepo, sendOtpEmail: config.sendOtpEmail, geocode: geocodeAddress, jwtSecret: config.jwtSecret,
  }));
  app.use("/api/me", createMeRouter({ userRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/customer/orders", createCustomerOrdersRouter({ restaurantRepo, orderRepo, promoRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/customer", createCustomerRouter({ restaurantRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/restaurant/orders", createOwnerOrdersRouter({ ownerRepo, orderRepo, deliveryRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/restaurant", createOwnerRouter({ ownerRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/restaurant", createOwnerMenuRouter({ ownerRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/restaurants", createRestaurantsRouter({ restaurantRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/search", createSearchRouter({ restaurantRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/delivery", createDeliveryRouter({ deliveryRepo, jwtSecret: config.jwtSecret }));
  app.use("/api/admin", createAdminRouter({ adminRepo, userRepo, jwtSecret: config.jwtSecret }));

  // Must be registered last, after all routers, and keep the 4-arg
  // signature so Express treats it as an error handler.
  app.use(errorHandler);

  return app;
}
