import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  layout("routes/site-layout.tsx", [
    index("routes/home.tsx"),
    route("product", "routes/product.tsx"),
    route("pricing", "routes/pricing.tsx"),
    route("faq", "routes/faq.tsx"),
    route("status", "routes/status.tsx"),
    route("support", "routes/support.tsx"),
    route("legal/:doc", "routes/legal.tsx"),
    route("login", "routes/auth/login.tsx"),
    route("register", "routes/auth/register.tsx"),
    route("forgot-password", "routes/auth/forgot-password.tsx"),
    route("reset-password", "routes/auth/reset-password.tsx"),
    route("checkout/:plan", "routes/checkout.tsx"),
    route("dashboard", "routes/dashboard/layout.tsx", [
      index("routes/dashboard/overview.tsx"),
      route("orders/:id", "routes/dashboard/order.tsx"),
      route("support", "routes/dashboard/support.tsx"),
      route("support/:id", "routes/dashboard/ticket.tsx"),
    ]),
    route("admin", "routes/admin/layout.tsx", [
      index("routes/admin/index.tsx"),
      route("orders", "routes/admin/orders.tsx"),
      route("orders/:id", "routes/admin/order.tsx"),
      route("users", "routes/admin/users.tsx"),
      route("users/:id", "routes/admin/user.tsx"),
      route("tickets", "routes/admin/tickets.tsx"),
      route("tickets/:id", "routes/admin/ticket.tsx"),
      route("plans", "routes/admin/plans.tsx"),
      route("audit", "routes/admin/audit.tsx"),
    ]),
    route("*", "routes/not-found.tsx"),
  ]),
  route("auth/confirm", "routes/auth/confirm.tsx"),
  route("logout", "routes/auth/logout.tsx"),
  route("prefs", "routes/prefs.tsx"),
] satisfies RouteConfig;
