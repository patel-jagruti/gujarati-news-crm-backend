const tokens = require("./tokens.json");

function buildCssVariables() {
  const shared = {
    ...tokens.typography,
    ...tokens.radius,
    ...tokens.spacing,
  };

  const sharedVars = Object.entries(shared)
    .map(([key, value]) => `  --${key}: ${value};`)
    .join("\n");

  const renderThemeBlock = (selector, palette) => {
    const vars = Object.entries(palette)
      .map(([key, value]) => `  --${key}: ${value};`)
      .join("\n");
    return `${selector} {\n${sharedVars}\n${vars}\n}`;
  };

  return [
    renderThemeBlock(':root, [data-theme="dark"]', tokens.themes.dark),
    renderThemeBlock('[data-theme="light"]', tokens.themes.light),
  ].join("\n\n");
}

function renderDocsHtml() {
  const cssVariables = buildCssVariables();

  return `<!DOCTYPE html>
<html lang="en" data-theme="${tokens.meta.defaultMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Gujarati News CRM — Backend API & Design Tokens</title>
  <style>
${cssVariables}

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--color-bg-canvas);
      color: var(--color-text-primary);
      font-family: var(--font-sans);
      line-height: 1.6;
      padding: var(--space-8) var(--space-4);
    }
    .container { max-width: 1040px; margin: 0 auto; display: grid; gap: var(--space-6); }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--space-4);
      padding: var(--space-6);
      background: var(--color-bg-surface);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
    }
    h1 { font-size: 1.5rem; font-weight: 700; }
    .subtitle { color: var(--color-text-secondary); font-size: 0.95rem; }
    button.theme-toggle {
      background: var(--color-bg-elevated);
      color: var(--color-accent-primary);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-pill);
      padding: var(--space-2) var(--space-4);
      font-weight: 600;
      cursor: pointer;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: var(--space-4); }
    .card {
      background: var(--color-bg-surface);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-md);
      padding: var(--space-6);
    }
    .card h2 { font-size: 1.1rem; margin-bottom: var(--space-3); color: var(--color-accent-primary); }
    .stages { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .badge {
      padding: var(--space-1) var(--space-3);
      border-radius: var(--radius-pill);
      font-size: 0.8rem;
      font-weight: 600;
      background: var(--color-bg-elevated);
      border: 1px solid var(--color-border-subtle);
    }
    .stage-new { color: var(--color-stage-new); }
    .stage-contacted { color: var(--color-stage-contacted); }
    .stage-qualified { color: var(--color-stage-qualified); }
    .stage-proposal { color: var(--color-stage-proposal); }
    .stage-won { color: var(--color-stage-won); }
    .stage-lost { color: var(--color-stage-lost); }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td {
      text-align: left;
      padding: var(--space-2) var(--space-3);
      border-bottom: 1px solid var(--color-border-subtle);
    }
    th { color: var(--color-text-secondary); font-weight: 600; }
    code {
      font-family: var(--font-mono);
      background: var(--color-bg-elevated);
      padding: 2px 6px;
      border-radius: var(--radius-sm);
      font-size: 0.85em;
    }
    ul { padding-left: var(--space-4); color: var(--color-text-secondary); }
    li + li { margin-top: var(--space-1); }
  </style>
</head>
<body>
  <main class="container">
    <header>
      <div>
        <h1>Gujarati News Portal CRM — Stage 1 Backend</h1>
        <p class="subtitle">Dark-mode default UI powered by semantic design tokens (<code>/api/theme/tokens</code>)</p>
      </div>
      <button class="theme-toggle" id="themeToggle" type="button">Switch to Light Mode</button>
    </header>

    <section class="grid">
      <article class="card">
        <h2>Pipeline Stages</h2>
        <div class="stages">
          <span class="badge stage-new">1. NEW</span>
          <span class="badge stage-contacted">2. CONTACTED</span>
          <span class="badge stage-qualified">3. QUALIFIED</span>
          <span class="badge stage-proposal">4. PROPOSAL_SENT</span>
          <span class="badge stage-won">5. WON</span>
          <span class="badge stage-lost">6. LOST</span>
        </div>
      </article>

      <article class="card">
        <h2>Duplicate Detection Rules</h2>
        <ul>
          <li>Email normalized (trimmed + lowercase)</li>
          <li>Phone stripped of formatting, leading <code>0</code>, and <code>+91</code></li>
          <li>Logs <code>DuplicateMatch</code> with <code>EMAIL</code>, <code>PHONE</code>, or <code>EMAIL_AND_PHONE</code></li>
        </ul>
      </article>

      <article class="card">
        <h2>Role-Based Access</h2>
        <ul>
          <li><code>ADMIN</code>: Full access + user role assignment</li>
          <li><code>MANAGER</code>: Delete leads, review &amp; merge duplicates</li>
          <li><code>SALES</code>: Capture, update, and track leads &amp; activities</li>
        </ul>
      </article>
    </section>

    <section class="card">
      <h2>REST API Endpoints</h2>
      <table>
        <thead>
          <tr><th>Method</th><th>Path</th><th>Access</th><th>Description</th></tr>
        </thead>
        <tbody>
          <tr><td><code>POST</code></td><td><code>/api/auth/register</code></td><td>Public</td><td>Register a new SALES user</td></tr>
          <tr><td><code>POST</code></td><td><code>/api/auth/login</code></td><td>Public</td><td>Authenticate &amp; receive JWT</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/auth/users</code></td><td>ADMIN, MANAGER</td><td>List CRM users</td></tr>
          <tr><td><code>PATCH</code></td><td><code>/api/auth/users/:id/role</code></td><td>ADMIN</td><td>Assign user role</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/leads/sources</code></td><td>Authenticated</td><td>List lead sources</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/leads/stages</code></td><td>Authenticated</td><td>List pipeline stages</td></tr>
          <tr><td><code>POST</code></td><td><code>/api/leads</code></td><td>Authenticated</td><td>Create lead with deduplication</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/leads</code></td><td>Authenticated</td><td>List/filter/search leads</td></tr>
          <tr><td><code>PUT</code></td><td><code>/api/leads/:id</code></td><td>Authenticated</td><td>Update lead &amp; record stage history</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/leads/:id/history</code></td><td>Authenticated</td><td>Get lead pipeline stage history</td></tr>
          <tr><td><code>DELETE</code></td><td><code>/api/leads/:id</code></td><td>ADMIN, MANAGER</td><td>Delete lead and related records</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/leads/duplicates</code></td><td>Authenticated</td><td>List duplicate matches</td></tr>
          <tr><td><code>PATCH</code></td><td><code>/api/leads/duplicates/:id/review</code></td><td>ADMIN, MANAGER</td><td>Mark duplicate match reviewed</td></tr>
          <tr><td><code>POST</code></td><td><code>/api/leads/duplicates/:id/merge</code></td><td>ADMIN, MANAGER</td><td>Merge duplicate lead into original</td></tr>
          <tr><td><code>POST</code></td><td><code>/api/activities</code></td><td>Authenticated</td><td>Log lead activity</td></tr>
          <tr><td><code>GET</code></td><td><code>/api/theme/tokens</code></td><td>Public</td><td>Inspect dark/light design tokens JSON</td></tr>
        </tbody>
      </table>
    </section>
  </main>

  <script>
    const root = document.documentElement;
    const btn = document.getElementById("themeToggle");
    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      btn.textContent = next === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
    });
  </script>
</body>
</html>`;
}

module.exports = { tokens, buildCssVariables, renderDocsHtml };
