"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "../lib/neon-auth-client";
import BrandLogo from "./BrandLogo";

const friendlyError = "We couldn’t complete that request. Check the details and try again.";

export default function Account({ user, isAdmin, orders, ordersError, nextPath }) {
  const router = useRouter();
  const [mode, setMode] = useState(user && !user.emailVerified ? "verify" : "sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setNotice("");
    setBusy(true);

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.error) {
          setNotice(friendlyError);
        } else {
          setMode("verify");
          setNotice("Check your email for a verification code.");
        }
      } else if (mode === "verify") {
        const result = await authClient.emailOtp.verifyEmail({
          email: email.trim().toLowerCase(),
          otp: code.trim(),
        });
        if (result.error) {
          setNotice("That code could not be verified. Request a new code and try again.");
        } else {
          window.location.assign(nextPath);
        }
      } else {
        const result = await authClient.signIn.email({
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.error) {
          setNotice("Email or password did not match. If your email needs verification, request a code below.");
        } else {
          window.location.assign(nextPath);
        }
      }
    } catch {
      setNotice(friendlyError);
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setNotice("");
    setBusy(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim().toLowerCase(),
        type: "email-verification",
      });
      setNotice(result.error ? friendlyError : "If this account needs verification, a code has been sent to its email.");
      setMode("verify");
    } catch {
      setNotice(friendlyError);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await authClient.signOut();
      window.location.assign("/");
    } catch {
      setNotice(friendlyError);
      setBusy(false);
    }
  }

  if (user?.emailVerified) {
    return (
      <main className="account-page">
        <section className="account-panel">
          <div className="account-heading">
            <BrandLogo variant="emblem" className="account-logo" alt="" />
            <p className="account-kicker">VNESS ACCOUNT</p>
            <h1>{isAdmin ? "Store administrator" : "Your account"}</h1>
            <p className="account-muted">Signed in as {user.email}</p>
          </div>
          <div className="account-actions">
            {isAdmin && <a className="btn" href="/admin">Open admin dashboard</a>}
            <button className="account-secondary" type="button" onClick={signOut} disabled={busy}>Sign out</button>
          </div>
          {!isAdmin && (
            <section className="account-orders" aria-labelledby="orders-title">
              <div className="account-orders-heading">
                <div>
                  <p className="account-kicker">YOUR PURCHASES</p>
                  <h2 id="orders-title">Order history</h2>
                </div>
                <button className="account-secondary" type="button" onClick={() => router.refresh()}>Refresh</button>
              </div>
              {ordersError ? <p className="account-notice" role="status">{ordersError}</p> : orders.length === 0 ? (
                <p className="account-muted">No orders are linked to this verified email yet. Guest checkout remains available at any time.</p>
              ) : (
                <div className="account-order-list">
                  {orders.map((order) => (
                    <article className="account-order" key={order.id}>
                      <div className="account-order-top">
                        <strong>Order {order.id.slice(0, 8)}</strong>
                        <span>{order.fulfillmentStatus || "confirmed"}</span>
                      </div>
                      <p>{order.items?.map((item) => `${item.qty} × ${item.name}`).join(", ")}</p>
                      <p className="account-muted">{new Date(order.createdAt).toLocaleDateString()} · {order.status}</p>
                      <div className="account-order-top account-order-total">
                        <span>Paid {`₦${Number(order.amountPaid || 0).toLocaleString("en-NG")}`}</span>
                        <strong>Total {`₦${Number(order.total || 0).toLocaleString("en-NG")}`}</strong>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="account-page">
      <section className="account-panel account-auth-panel">
        <a className="account-back" href="/">← Back to VNESS</a>
        <BrandLogo variant="emblem" className="account-logo" alt="" />
        <p className="account-kicker">VNESS ACCOUNT</p>
        <h1>{mode === "verify" ? "Verify your email" : "Welcome back"}</h1>
        <p className="account-muted">
          {mode === "verify"
            ? "Enter the one-time code sent to your email. Email verification keeps your order history private."
            : "Sign in to follow order updates, or check out as a guest without creating an account."}
        </p>

        {mode !== "verify" && (
          <div className="account-tabs" aria-label="Account access">
            <button type="button" aria-pressed={mode === "sign-in"} className={mode === "sign-in" ? "active" : ""} onClick={() => { setMode("sign-in"); setNotice(""); }}>Sign in</button>
            <button type="button" aria-pressed={mode === "sign-up"} className={mode === "sign-up" ? "active" : ""} onClick={() => { setMode("sign-up"); setNotice(""); }}>Create account</button>
          </div>
        )}

        <form className="account-form" onSubmit={submit}>
          {mode === "sign-up" && (
            <label>Full name<input autoComplete="name" maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} /></label>
          )}
          <label>Email address<input autoComplete="email" type="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {mode === "verify" ? (
            <label>Verification code<input autoComplete="one-time-code" inputMode="numeric" maxLength={12} required value={code} onChange={(event) => setCode(event.target.value)} /></label>
          ) : (
            <label>Password<input autoComplete={mode === "sign-up" ? "new-password" : "current-password"} type="password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          )}
          {notice && <p className="account-notice" role="status">{notice}</p>}
          <button className="btn account-submit" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "verify" ? "Verify email" : mode === "sign-up" ? "Create account" : "Sign in"}
          </button>
        </form>
        {mode === "verify" ? (
          <button className="account-text-button" type="button" disabled={busy || !email} onClick={resendCode}>Send a new code</button>
        ) : mode === "sign-in" ? (
          <button className="account-text-button" type="button" disabled={busy || !email} onClick={resendCode}>Need an email verification code?</button>
        ) : (
          <p className="account-muted account-footnote">Your email must be verified before order history or admin access is available.</p>
        )}
      </section>
    </main>
  );
}
