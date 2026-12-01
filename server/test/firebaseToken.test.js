import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";

process.env.FIREBASE_PROJECT_ID = "demo-project";
const { verifyFirebaseIdToken } = await import("../utils/firebaseToken.js");

const { publicKey, privateKey } = await generateKeyPair("RS256");
const other = await generateKeyPair("RS256");
const resolver = async () => publicKey;

const sign = (claims = {}, { key = privateKey, alg = "RS256", exp = "1h" } = {}) =>
  new SignJWT({ ...claims })
    .setProtectedHeader({ alg, kid: "k1" })
    .setIssuer(claims.iss ?? "https://securetoken.google.com/demo-project")
    .setAudience(claims.aud ?? "demo-project")
    .setSubject(claims.sub ?? "user-123")
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(key);

test("accepts a valid token and exposes uid", async () => {
  const p = await verifyFirebaseIdToken(await sign({ email: "a@b.co" }), resolver);
  assert.equal(p.uid, "user-123");
});
test("rejects wrong audience", async () => {
  await assert.rejects(verifyFirebaseIdToken(await sign({ aud: "other" }), resolver));
});
test("rejects wrong issuer", async () => {
  await assert.rejects(verifyFirebaseIdToken(await sign({ iss: "https://evil.example" }), resolver));
});
test("rejects expired token", async () => {
  await assert.rejects(verifyFirebaseIdToken(await sign({}, { exp: Math.floor(Date.now() / 1000) - 120 }), resolver));
});
test("rejects token signed by a different key", async () => {
  await assert.rejects(verifyFirebaseIdToken(await sign({}, { key: other.privateKey }), resolver));
});
test("rejects unsigned (alg=none) token", async () => {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const t = `${b({ alg: "none" })}.${b({ iss: "https://securetoken.google.com/demo-project", aud: "demo-project", sub: "x", exp: 9999999999 })}.`;
  await assert.rejects(verifyFirebaseIdToken(t, resolver));
});
test("rejects garbage", async () => {
  await assert.rejects(verifyFirebaseIdToken("not-a-jwt", resolver));
});
