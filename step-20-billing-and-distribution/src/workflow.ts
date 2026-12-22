import { WorkflowEntrypoint, WorkflowStep, type WorkflowEvent } from "cloudflare:workers";
import { withTenantTx } from "./db";
import { createOrder, type CreateOrderItemInput } from "./sales";

export interface OrderWorkflowParams {
  orgId: string;
  userId: string;
  customerEmail: string;
  items: CreateOrderItemInput[];
}

export class OrderWorkflow extends WorkflowEntrypoint<Env, OrderWorkflowParams> {
  async run(event: WorkflowEvent<OrderWorkflowParams>, step: WorkflowStep) {
    const { orgId, customerEmail, items } = event.payload;

    const validated = await step.do("validate-order", async () => {
      if (!orgId) throw new Error("Missing orgId");
      if (!items.length) throw new Error("Order must have at least one item");
      return { orgId, customerEmail, itemCount: items.length };
    });

    const created = await step.do("create-order-in-neon", async () => {
      return withTenantTx(orgId, (client) => createOrder(client, orgId, customerEmail, items));
    });

    return {
      status: "completed",
      validated,
      order: created,
    };
  }
}
