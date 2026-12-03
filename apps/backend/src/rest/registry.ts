import type { RouteSpec } from "./route";
import { categoryRoutes } from "./routes/categories";
import { couponRoutes } from "./routes/coupons";
import { customerRoutes } from "./routes/customers";
import { inventoryRoutes } from "./routes/inventory";
import { orderRoutes } from "./routes/orders";
import { productRoutes } from "./routes/products";
import { storeRoutes } from "./routes/store";
import { webhookRoutes } from "./routes/webhooks";

/** Every endpoint of the public API. The router and the OpenAPI file read this list and nothing else. */
export const routes: RouteSpec[] = [
  ...storeRoutes,
  ...orderRoutes,
  ...productRoutes,
  ...inventoryRoutes,
  ...categoryRoutes,
  ...customerRoutes,
  ...couponRoutes,
  ...webhookRoutes,
];
