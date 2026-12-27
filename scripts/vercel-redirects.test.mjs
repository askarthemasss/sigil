import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const canonical = "https://sigil-cvt.pages.dev";
const aliases = ["sigil-profile.vercel.app", "profile-flair-studio.vercel.app"];

function redirectsFor(host) {
  return config.redirects.filter((rule) =>
    rule.has.some((condition) => condition.type === "host" && new RegExp(condition.value).test(host)),
  );
}

for (const host of aliases) {
  test(`legacy host ${host} has explicit root and nested temporary redirects`, () => {
    const rules = redirectsFor(host);
    assert.equal(rules.length, 2);
    const root = rules.find((rule) => rule.source === "/");
    const nested = rules.find((rule) => rule.source === "/:path*");
    assert.ok(root, "Vercel wildcard rules did not redirect the live root; require an explicit rule");
    assert.ok(nested, "Keep nested routes");
    assert.ok(config.redirects.indexOf(root) < config.redirects.indexOf(nested));
    assert.equal(root.destination, `${canonical}/`);
    assert.equal(nested.destination, `${canonical}/:path*`);
    assert.equal(root.permanent, false);
    assert.equal(nested.permanent, false);
    for (const rule of rules) {
      assert.equal(rule.has.length, 1);
      assert.equal(rule.has[0].type, "host");
    }
    // Destination contains no query overwrite; Vercel forwards the incoming query.
    assert.equal(new URL(root.destination).search, "");
    assert.equal(new URL(nested.destination.replace(":path*", "docs")).search, "");
  });
}

test("canonical and unrelated hostnames do not match legacy redirect guards", () => {
  for (const host of [
    "sigil-cvt.pages.dev",
    "another.vercel.app",
    "sigil-profile-preview.vercel.app",
    "profile-flair-studio.vercel.app.evil.example",
    "evil-sigil-profile.vercel.app",
    "sigil-profileXvercelXapp",
  ]) assert.deepEqual(redirectsFor(host), [], host);
});
