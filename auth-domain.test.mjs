import test from "node:test";
import assert from "node:assert/strict";
import { authSettings, CUSTOM_DOMAIN, GITHUB_PAGES_HOST, DEFAULT_AUTH_DOMAIN } from "./auth-domain.mjs";

test("GitHub Pages continua exatamente como antes", () => {
  assert.deepEqual(authSettings(GITHUB_PAGES_HOST, false), { authDomain: DEFAULT_AUTH_DOMAIN, iosAppRedirectLogin: false });
  assert.deepEqual(authSettings(GITHUB_PAGES_HOST, true), { authDomain: GITHUB_PAGES_HOST, iosAppRedirectLogin: true });
});

test("domínio próprio usa o próprio domínio no login em todos os aparelhos", () => {
  assert.deepEqual(authSettings(CUSTOM_DOMAIN, false), { authDomain: CUSTOM_DOMAIN, iosAppRedirectLogin: false });
  assert.deepEqual(authSettings(CUSTOM_DOMAIN, true), { authDomain: CUSTOM_DOMAIN, iosAppRedirectLogin: true });
  assert.equal(authSettings("RH.CittaBoteco.com.br", false).authDomain, CUSTOM_DOMAIN);
});

test("outros endereços usam firebaseapp.com sem redirecionamento", () => {
  for (const host of ["rh-citta.web.app", "rh-citta.firebaseapp.com", "localhost", "", undefined, "cittaboteco.com.br", "rh.cittaboteco.com.br.evil.com"]) {
    assert.deepEqual(authSettings(host, true), { authDomain: DEFAULT_AUTH_DOMAIN, iosAppRedirectLogin: false }, String(host));
  }
});
