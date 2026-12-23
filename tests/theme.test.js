const request = require("supertest");
const app = require("../src/app");
const { tokens, buildCssVariables } = require("../src/theme/themeRenderer");

describe("Dark Mode & Design Token Theme Tests", () => {
  test("GET / should return API health status", async () => {
    const response = await request(app).get("/");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("GET /api/theme/tokens should expose dark and light design tokens", async () => {
    const response = await request(app).get("/api/theme/tokens");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.tokens.meta.defaultMode).toBe("dark");
    expect(response.body.tokens.themes.dark["color-bg-canvas"]).toBe("#0b0f17");
    expect(response.body.tokens.themes.light["color-bg-canvas"]).toBe("#f8fafc");
  });

  test("GET /ui should render dark-mode HTML backed by CSS design tokens", async () => {
    const response = await request(app).get("/ui");

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.text).toContain('data-theme="dark"');
    expect(response.text).toContain("--color-bg-canvas: #0b0f17");
    expect(response.text).toContain("Switch to Light Mode");
  });

  test("buildCssVariables should include all dark theme and pipeline stage tokens", () => {
    const css = buildCssVariables();

    for (const key of Object.keys(tokens.themes.dark)) {
      expect(css).toContain(`--${key}: ${tokens.themes.dark[key]};`);
    }
  });
});
