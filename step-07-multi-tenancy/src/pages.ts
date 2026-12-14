const html = (body: string) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<style>body{font-family:system-ui;max-width:360px;margin:60px auto;padding:0 16px}` +
      `input,button{display:block;width:100%;margin:8px 0;padding:10px;font-size:16px}</style>${body}`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );

export const signInPage = () =>
  html(`
<h2>Sign in to Stockroom notes</h2>
<input id="name" placeholder="Name (only for sign up)">
<input id="email" type="email" placeholder="Email">
<input id="password" type="password" placeholder="Password">
<button id="in">Sign in</button>
<button id="up">Create account</button>
<p id="msg"></p>
<script>
  // The signed OAuth query of this page lets Better Auth resume the authorization flow.
  const oauthQuery = location.search.slice(1) || undefined;
  const msg = document.getElementById("msg");
  const val = (id) => document.getElementById(id).value;
  async function post(path, body) {
    const res = await fetch("/api/auth" + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, oauth_query: oauthQuery }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { msg.textContent = data.message || "Request failed"; return null; }
    return data;
  }
  async function signIn() {
    const data = await post("/sign-in/email", { email: val("email"), password: val("password") });
    if (!data) return;
    if (data.url) location.href = data.url;
    else msg.textContent = "Signed in.";
  }
  document.getElementById("in").onclick = signIn;
  document.getElementById("up").onclick = async () => {
    const data = await post("/sign-up/email", { name: val("name"), email: val("email"), password: val("password") });
    if (data) await signIn();
  };
</script>`);

export const consentPage = () =>
  html(`
<h2>Allow access?</h2>
<p>This app wants to use your Stockroom notes.</p>
<p>App: <b id="client"></b><br>Redirects to: <b id="host"></b></p>
<button id="yes">Allow</button>
<button id="no">Deny</button>
<p id="msg"></p>
<script>
  const params = new URLSearchParams(location.search);
  // textContent keeps client-supplied values from being treated as HTML.
  document.getElementById("client").textContent = params.get("client_id") || "unknown";
  try { document.getElementById("host").textContent = new URL(params.get("redirect_uri")).host; } catch { document.getElementById("host").textContent = params.get("redirect_uri") || "unknown"; }
  async function answer(accept) {
    const res = await fetch("/api/auth/oauth2/consent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accept, oauth_query: location.search.slice(1) }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.url) location.href = data.url;
    else document.getElementById("msg").textContent = data.message || "Something went wrong";
  }
  document.getElementById("yes").onclick = () => answer(true);
  document.getElementById("no").onclick = () => answer(false);
</script>`);