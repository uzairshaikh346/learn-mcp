import { betterAuth } from "better-auth";
import { jwt, organization } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { env } from "cloudflare:workers";

type Auth = ReturnType<typeof createAuth>;
let cached: Auth | undefined;

// D1 can only be used inside a request, so the instance is built lazily.
function createAuth() {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: env.AUTH_DB,
    emailAndPassword: { enabled: true },
    // The jwt plugin owns /token for session JWTs, so we disable that route.
    disabledPaths: ["/token"],
        databaseHooks: {
      user: {
        create: {
          // Give every new user a personal company and make them its owner.
          after: async (user): Promise<void> => {
            await getAuth().api.createOrganization({
              body: {
                name: `${user.name}'s company`,
                slug: `personal-${user.id.toLowerCase()}`,
                userId: user.id,
              },
            });
          },
        },
      },
      session: {
        create: {
          // Start each session in the user's first company, so the company can later be bound to the token.
          before: async (session) => {
            const row = await env.AUTH_DB.prepare(
              "SELECT organizationId FROM member WHERE userId = ? ORDER BY createdAt ASC LIMIT 1",
            )
              .bind(session.userId)
              .first<{ organizationId: string }>();
            return { data: { ...session, activeOrganizationId: row?.organizationId ?? null } };
          },
        },
      },
    },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      organization(),
      cimd({ fetchClientMetadataResource: (url) => fetch(url) }),
      mcp({
        loginPage: "/sign-in",
        consentPage: "/consent",
        // The protected resource identifier that access tokens are bound to.
        resource: `${env.BETTER_AUTH_URL}/mcp`,
        // DEV ONLY: open client registration so MCP Inspector can connect locally.
        // It is replaced by Client ID Metadata Documents (CIMD) before deploying.
        ...(env.BETTER_AUTH_URL.startsWith("http://localhost")
          ? {
              allowDynamicClientRegistration: true,
              allowUnauthenticatedClientRegistration: true,
              clientRegistrationDefaultApplicationType: "infer" as const,
            }
          : {}),
        // Bind the token to the company active in the user's session.
        postLogin: {
          page: "/select-company", // company picker comes later; it never redirects for now
          shouldRedirect: async () => false,
          consentReferenceId: ({ session }) =>
            (session as { activeOrganizationId?: string | null }).activeOrganizationId ?? undefined,
        },
        // Put the company in the access token as org_id.
        customAccessTokenClaims: async (info) => ({ org_id: info.referenceId }),
      }),
    ],
  });
}

export function getAuth(): Auth {
  cached ??= createAuth();
  return cached;
}