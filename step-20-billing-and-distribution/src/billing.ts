export type PlanId = "free" | "pro" | "enterprise";

export interface BillingPlan {
  plan: PlanId;
  monthlyPriceUsd: number;
  maxOrdersPerPage: number;
  maxMonthlyOrders: number;
  allowBulkImport: boolean;
}

const PLANS: Record<PlanId, BillingPlan> = {
  free: {
    plan: "free",
    monthlyPriceUsd: 0,
    maxOrdersPerPage: 25,
    maxMonthlyOrders: 100,
    allowBulkImport: false,
  },
  pro: {
    plan: "pro",
    monthlyPriceUsd: 49,
    maxOrdersPerPage: 50,
    maxMonthlyOrders: 5000,
    allowBulkImport: true,
  },
  enterprise: {
    plan: "enterprise",
    monthlyPriceUsd: 299,
    maxOrdersPerPage: 100,
    maxMonthlyOrders: 100000,
    allowBulkImport: true,
  },
};

export function getPlanForOrg(orgId: string): BillingPlan {
  if (orgId.startsWith("ent-")) return PLANS.enterprise;
  if (orgId.startsWith("pro-")) return PLANS.pro;
  return PLANS.free;
}

export function createTestCheckoutSession(orgId: string, targetPlan: PlanId) {
  const plan = PLANS[targetPlan];
  const sessionId = `cs_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  return {
    mode: "test",
    sessionId,
    orgId,
    targetPlan: plan.plan,
    monthlyPriceUsd: plan.monthlyPriceUsd,
    checkoutUrl: `https://checkout.stripe.com/c/pay/${sessionId}`,
  };
}
