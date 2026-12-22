export interface McpSkill {
  id: string;
  scope: "shared" | "company";
  title: string;
  description: string;
  instructions: string;
}

const SHARED_SKILLS: McpSkill[] = [
  {
    id: "stockroom-sales-analyst",
    scope: "shared",
    title: "Stockroom Sales Analyst",
    description: "Standard workflow for answering Stockroom sales, order, and pricing questions.",
    instructions: [
      "# Stockroom Sales Analyst Skill",
      "1. Always call `get_sales_summary` or `answer_business_question` instead of guessing totals.",
      "2. When asked about price changes, check `compare_designs` (`product_price_drift`) to explain catalog vs historical `unit_price_cents`.",
      "3. For visual summaries, call `show_sales_widget`.",
    ].join("\n"),
  },
];

export function listSkillsForOrg(orgId: string): McpSkill[] {
  const companySkill: McpSkill = {
    id: "company-pricing-rules",
    scope: "company",
    title: `Company Rules (${orgId})`,
    description: `Tenant-specific discounting and order approval rules for ${orgId}.`,
    instructions: [
      `# Company Rules for ${orgId}`,
      "- Orders over $1,000 require manager confirmation before calling `create_order`.",
      "- Always quote prices in USD formatted from `*_cents`.",
      "- Never share data across companies.",
    ].join("\n"),
  };
  return [...SHARED_SKILLS, companySkill];
}

export function getSkillForOrg(orgId: string, id: string): McpSkill | undefined {
  return listSkillsForOrg(orgId).find((s) => s.id === id);
}
