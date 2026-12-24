"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "../lib/neon-auth-client";
import BrandLogo from "./BrandLogo";
import BackButton from "./BackButton";

const friendlyError = "We couldn’t complete that request. Check the details and try again.";

export default function Account({ user, isAdmin, orders, ordersError, nextPath }) {
  const router = useRouter();
  const [mode, setMode] = useState(user && !user.emailVerified ? "verify" : "sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setNotice("");
    setBusy(true);
    const normalizedEmail = email.trim().toLowerCase();
    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({ name: name.trim(), email: normalizedEmail, password });
        if (result.error) setNotice(friendlyError);
        else { setMode("verify"); setNotice("Check your email for a verification code."); }
      } else if (mode === "verify") {
        const result = await authClient.emailOtp.verifyEmail({ email: normalizedEmail, otp: code.trim() });
        if (result.error) setNotice("That code could not be verified. Request a new code and try again.");
        else window.location.assign(nextPath);
      } else if (mode === "forgot-password") {
        const result = await authClient.forgetPassword.emailOtp({ email: normalizedEmail });
        if (result.error) setNotice("We couldn't send a reset code. Check the email address and try again.");
        else { setMode("reset-code"); setNotice("If an account exists for this email, a password reset code has been sent."); }
      } else if (mode === "reset-code") {
        const result = await authClient.emailOtp.checkVerificationOtp({ email: normalizedEmail, otp: code.trim(), type: "forget-password" });
        if (result.error || !result.data?.success) setNotice("That reset code is invalid or expired. Request a new one and try again.");
        else { setMode("set-password"); setNotice("Code verified. Choose a new password."); }
      } else if (mode === "set-password") {
        const result = await authClient.emailOtp.resetPassword({ email: normalizedEmail, otp: code.trim(), password: newPassword });
        if (result.error) setNotice("The code expired or the password could not be changed. Request a new code and try again.");
        else { setMode("sign-in"); setPassword(""); setNewPassword(""); setCode(""); setNotice("Your password has been reset. Sign in with your new password."); }
      } else {
        const result = await authClient.signIn.email({ email: normalizedEmail, password });
        if (result.error) setNotice("Email or password did not match. If your email needs verification, request a code below.");
        else window.location.assign(nextPath);
      }
    } catch { setNotice(friendlyError); }
    finally { setBusy(false); }
  }
  async function resendCode() {
    setNotice("");
    setBusy(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({ email: email.trim().toLowerCase(), type: "email-verification" });
      setNotice(result.error ? friendlyError : "If this account needs verification, a code has been sent to its email.");
      setMode("verify");
    } catch { setNotice(friendlyError); }
    finally { setBusy(false); }
  }

  async function resendResetCode() {
    setNotice("");
    setBusy(true);
    try {
      const result = await authClient.forgetPassword.emailOtp({ email: email.trim().toLowerCase() });
      setNotice(result.error ? friendlyError : "If an account exists for this email, a new reset code has been sent.");
      setMode("reset-code");
      setCode("");
    } catch { setNotice(friendlyError); }
    finally { setBusy(false); }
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
          <BackButton fallback="/" label="Back to store" /><nav className="account-menu" aria-label="Account menu"><a href="/account" aria-current="page">Account</a><a href="#orders-title">History</a><a href="/about">About us</a></nav><div className="account-heading">
            <BrandLogo variant="emblem" className="account-logo" alt="" />
            <p className="account-kicker">VNESS ACCOUNT</p>
            <h1>{isAdmin ? "Store administrator" : "Your account"}</h1>
            <p className="account-muted">Signed in as {user.email}</p>
          </div>
          <div className="account-actions"><a className="account-secondary" href="/track">Track an order</a>
            {isAdmin && <a className="btn" href="/admin">Open admin dashboard</a>}
            <button className="account-secondary" type="button" onClick={signOut} disabled={busy}>Sign out</button>
          </div>
          {true && (
            <section className="account-orders" id="orders-title" aria-labelledby="orders-title">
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
                      <p className="account-muted">{new Date(order.createdAt).toLocaleDateString()} · Payment: {order.status} · {order.estimatedDelivery ? "Estimated arrival: " + new Date(order.estimatedDelivery + "T00:00:00").toLocaleDateString() : "Arrival date pending"}</p><a className="account-text-button" href={"/track?order=" + encodeURIComponent(order.id)}>Track this order</a>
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
        <BackButton fallback="/" label="Back to store" /><nav className="account-menu" aria-label="Account menu"><a href="/account" aria-current="page">Account</a><a href="/account?tab=history" aria-current="page">History</a><a href="/about">About us</a></nav>
        <BrandLogo variant="emblem" className="account-logo" alt="" />
        <p className="account-kicker">VNESS ACCOUNT</p>
        <h1>{mode === "verify" ? "Verify your email" : mode === "forgot-password" ? "Forgot password?" : mode === "reset-code" ? "Verify reset code" : mode === "set-password" ? "Choose a new password" : "Welcome back"}</h1>
        <p className="account-muted">
          {mode === "verify" ? "Enter the one-time code sent to your email. Email verification keeps your order history private." : mode === "forgot-password" ? "Enter the email address linked to your account and we’ll send a password reset code." : mode === "reset-code" ? "Enter the reset code sent to your email. We’ll verify it before allowing a password change." : mode === "set-password" ? "Your reset code is verified. Set a new password for your account." : "Sign in to follow order updates, or check out as a guest without creating an account."}
        </p>

        {["sign-in", "sign-up"].includes(mode) && (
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
          {["verify", "reset-code"].includes(mode) && (
            <label>{mode === "verify" ? "Verification code" : "Password reset code"}<input autoComplete="one-time-code" inputMode="numeric" maxLength={12} required value={code} onChange={(event) => setCode(event.target.value)} /></label>
          )}
          {mode === "set-password" && (
            <label>New password<input autoComplete="new-password" type="password" minLength={8} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          )}
          {["sign-in", "sign-up"].includes(mode) && (
            <label>Password<input autoComplete={mode === "sign-up" ? "new-password" : "current-password"} type="password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          )}
          {notice && <p className="account-notice" role="status">{notice}</p>}
          <button className="btn account-submit" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "verify" ? "Verify email" : mode === "forgot-password" ? "Send reset code" : mode === "reset-code" ? "Verify reset code" : mode === "set-password" ? "Reset password" : mode === "sign-up" ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="account-muted account-footnote">Already placed an order as a guest? <a href="/track">Track your order here</a>.</p>
        {mode === "verify" ? (
          <button className="account-text-button" type="button" disabled={busy || !email} onClick={resendCode}>Send a new verification code</button>
        ) : mode === "sign-in" ? (
          <div className="account-extra-actions">
            <button className="account-text-button" type="button" disabled={busy || !email} onClick={() => { setMode("forgot-password"); setNotice(""); }}>Forgot password?</button>
            <button className="account-text-button" type="button" disabled={busy || !email} onClick={resendCode}>Need an email verification code?</button>
          </div>
        ) : mode === "reset-code" ? (
          <button className="account-text-button" type="button" disabled={busy || !email} onClick={resendResetCode}>Send a new reset code</button>
        ) : mode === "forgot-password" ? (
          <button className="account-text-button" type="button" disabled={busy} onClick={() => { setMode("sign-in"); setNotice(""); }}>Back to sign in</button>
        ) : mode === "set-password" ? (
          <button className="account-text-button" type="button" disabled={busy} onClick={() => { setMode("reset-code"); setNotice(""); }}>Use a different code</button>
        ) : (
          <p className="account-muted account-footnote">Your email must be verified before order history or admin access is available.</p>
        )}
      </section>
    </main>
  );
}
