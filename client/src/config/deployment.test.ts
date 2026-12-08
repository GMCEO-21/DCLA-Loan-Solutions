import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

type Redirect = Record<string, string | number | boolean>;

/** Reads the `[[redirects]]` blocks from netlify.toml, in file order. */
function parseRedirects(toml: string): Redirect[] {
  return toml
    .split(/^\[\[redirects\]\]\s*$/m)
    .slice(1)
    .map((block) => {
      const redirect: Redirect = {};
      for (const match of block
        .split(/^\[/m)[0]
        .matchAll(/^\s*(\w+)\s*=\s*(.+?)\s*$/gm)) {
        const [, key, raw] = match;
        redirect[key] = raw.startsWith('"')
          ? raw.slice(1, -1)
          : raw === "true" || raw === "false"
            ? raw === "true"
            : Number(raw);
      }
      return redirect;
    });
}

const APP_ROUTES = [
  "/dashboard",
  "/member-management",
  "/centers",
  "/collections",
  "/portfolio",
  "/transactions",
  "/admin/users",
  "/approvals",
  "/waivers",
  "/insurance-monitoring",
  "/insurance-requests",
];

describe("Netlify deployment configuration", () => {
  const configuration = readFileSync(
    resolve(process.cwd(), "..", "netlify.toml"),
    "utf8",
  );
  const redirects = parseRedirects(configuration);
  const redirectFrom = (from: string) =>
    redirects.find((redirect) => redirect.from === from);

  it("builds and publishes the Vite client", () => {
    expect(configuration).toContain('base = "client"');
    expect(configuration).toContain('command = "npm run build"');
    expect(configuration).toContain('publish = "dist"');
  });

  it("permanently redirects the old netlify.app domain to dclasolutions.com", () => {
    expect(redirects[0]).toEqual({
      from: "https://dclalending.netlify.app/*",
      to: "https://dclasolutions.com/:splat",
      status: 301,
      force: true,
    });
  });

  it("serves the login page for /login", () => {
    expect(redirectFrom("/login")).toMatchObject({
      to: "/login.html",
      status: 200,
    });
  });

  it.each(APP_ROUTES)("serves the internal app shell for %s", (route) => {
    expect(redirectFrom(route)).toMatchObject({
      to: "/internal.html",
      status: 200,
    });
  });

  it("sends every other path to the 404 page, as the last rule", () => {
    expect(redirects.at(-1)).toEqual({
      from: "/*",
      to: "/404.html",
      status: 404,
      force: false,
    });
    expect(redirects.filter((redirect) => redirect.from === "/*")).toHaveLength(
      1,
    );
  });
});
