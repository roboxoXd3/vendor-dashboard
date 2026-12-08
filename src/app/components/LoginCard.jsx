"use client";
import { useState } from "react";
import { Mail, Lock, User, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { cookieAuthService } from "@/services/cookieAuthService";

// Modes: login (email + password) | signup -> signupCode | forgot -> reset
const SUBTITLES = {
  login: () => "Sign in to your vendor account",
  signup: () => "Create your account to apply as a vendor",
  signupCode: (email) => `Enter the 6-digit code we sent to ${email} to verify your email`,
  forgot: () => "Enter your email and we'll send you a code to reset your password",
  reset: (email) => `Enter the code sent to ${email} and choose a new password`,
};

const inputClass =
  "w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors";
const buttonClass =
  "w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 disabled:cursor-not-allowed text-white py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center";

function Field({ label, icon: Icon, ...props }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <div className="relative">
        <input className={inputClass} {...props} />
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Icon className="h-5 w-5 text-gray-400" />
        </div>
      </div>
    </div>
  );
}

function CodeField({ value, onChange, disabled }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">Verification Code</label>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        placeholder="123456"
        maxLength={6}
        className="w-full px-4 py-3 text-center text-2xl tracking-[0.5em] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
        disabled={disabled}
        autoFocus
        required
      />
    </div>
  );
}

function Submit({ loading, busyText, children }) {
  return (
    <button type="submit" disabled={loading} className={buttonClass}>
      {loading ? (
        <>
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
          {busyText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export default function LoginCard() {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const router = useRouter();
  const { signIn, verifySignup } = useAuth();

  const go = (next) => {
    setMode(next);
    setCode("");
    setLocalError("");
    setSuccessMessage("");
  };

  const run = async (fn) => {
    setLoading(true);
    setLocalError("");
    setSuccessMessage("");
    try {
      await fn();
    } catch {
      setLocalError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Shared routing after a successful sign-in or sign-up
  const routeAfterSignIn = (result, fallbackError) => {
    if (!result.success) {
      setLocalError(result.error || fallbackError);
      return;
    }
    if (result.requiresApproval) {
      setSuccessMessage("Signed in! Redirecting to your application status...");
      setTimeout(() => router.push("/vendor-pending"), 800);
    } else if (result.requiresApplication) {
      setSuccessMessage("Signed in! Please complete your vendor application...");
      setTimeout(() => router.push("/vendor-pending"), 800);
    } else {
      setSuccessMessage("Signed in! Redirecting to your dashboard...");
      setTimeout(() => router.push("/dashboard"), 800);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    run(async () => routeAfterSignIn(await signIn(email.trim(), password), "Invalid email or password."));
  };

  const handleSignup = (e) => {
    e?.preventDefault();
    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }
    run(async () => {
      const result = await cookieAuthService.startSignup(fullName.trim(), email.trim(), password);
      if (!result.success) return setLocalError(result.error || "Could not create the account.");
      setMode("signupCode");
      setCode("");
      setSuccessMessage("We've sent a verification code to your email.");
    });
  };

  const handleSignupCode = (e) => {
    e.preventDefault();
    run(async () => routeAfterSignIn(await verifySignup(email.trim(), code.trim()), "The code is incorrect or expired."));
  };

  const handleForgot = (e) => {
    e?.preventDefault();
    run(async () => {
      const result = await cookieAuthService.requestPasswordReset(email.trim());
      if (!result.success) return setLocalError(result.error || "Could not send the code.");
      setMode("reset");
      setCode("");
      setSuccessMessage(result.message || "If an account exists, we've sent a code to your email.");
    });
  };

  const handleReset = (e) => {
    e.preventDefault();
    run(async () => {
      const result = await cookieAuthService.resetPassword(email.trim(), code.trim(), password);
      if (!result.success) return setLocalError(result.error || "Could not reset the password.");
      setPassword("");
      go("login");
      setSuccessMessage("Password updated. Sign in with your new password.");
    });
  };

  return (
    <div className="bg-white rounded-xl shadow-md w-full max-w-md">
      <div className="p-6">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Welcome to Be Smart Mall</h2>
          <p className="text-gray-600 mt-1">{SUBTITLES[mode](email)}</p>
        </div>

        {successMessage && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-green-600 text-sm font-medium">✅ {successMessage}</p>
          </div>
        )}
        {localError && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600 text-sm font-medium">❌ {localError}</p>
          </div>
        )}

        {mode === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <Field label="Email Address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="vendor@example.com" autoComplete="username" disabled={loading} autoFocus required />
            <Field label="Password" icon={Lock} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password" autoComplete="current-password" disabled={loading} required />
            <div className="text-right">
              <button type="button" onClick={() => go("forgot")} className="text-sm text-emerald-600 hover:text-emerald-500 font-medium">
                Forgot password?
              </button>
            </div>
            <Submit loading={loading} busyText="Signing in...">Sign In</Submit>
            <p className="text-center text-sm text-gray-600">
              New to Be Smart Mall?{" "}
              <button type="button" onClick={() => go("signup")} className="text-emerald-600 hover:text-emerald-500 font-semibold">
                Create an account
              </button>
            </p>
          </form>
        )}

        {mode === "signup" && (
          <form onSubmit={handleSignup} className="space-y-4">
            <Field label="Full Name" icon={User} type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name" autoComplete="name" disabled={loading} autoFocus required />
            <Field label="Email Address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="vendor@example.com" autoComplete="email" disabled={loading} required />
            <Field label="Password" icon={Lock} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters" autoComplete="new-password" minLength={8} disabled={loading} required />
            <Field label="Confirm Password" icon={Lock} type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat your password" autoComplete="new-password" minLength={8} disabled={loading} required />
            <Submit loading={loading} busyText="Sending code...">Create Account</Submit>
            <p className="text-center text-sm text-gray-600">
              Already have an account?{" "}
              <button type="button" onClick={() => go("login")} className="text-emerald-600 hover:text-emerald-500 font-semibold">
                Sign in
              </button>
            </p>
          </form>
        )}

        {mode === "signupCode" && (
          <form onSubmit={handleSignupCode} className="space-y-4">
            <CodeField value={code} onChange={setCode} disabled={loading} />
            <Submit loading={loading} busyText="Verifying...">Verify &amp; Create Account</Submit>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => go("signup")} className="text-gray-500 hover:text-gray-700 flex items-center gap-1">
                <ArrowLeft size={14} /> Back
              </button>
              <button type="button" onClick={handleSignup} disabled={loading} className="text-emerald-600 hover:text-emerald-500 font-medium disabled:opacity-50">
                Resend code
              </button>
            </div>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleForgot} className="space-y-4">
            <Field label="Email Address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="vendor@example.com" disabled={loading} autoFocus required />
            <Submit loading={loading} busyText="Sending code...">Send Reset Code</Submit>
            <button type="button" onClick={() => go("login")} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
              <ArrowLeft size={14} /> Back to sign in
            </button>
          </form>
        )}

        {mode === "reset" && (
          <form onSubmit={handleReset} className="space-y-4">
            <CodeField value={code} onChange={setCode} disabled={loading} />
            <Field label="New Password" icon={Lock} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters" autoComplete="new-password" minLength={8} disabled={loading} required />
            <Submit loading={loading} busyText="Saving...">Set New Password</Submit>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => go("forgot")} className="text-gray-500 hover:text-gray-700 flex items-center gap-1">
                <ArrowLeft size={14} /> Back
              </button>
              <button type="button" onClick={handleForgot} disabled={loading} className="text-emerald-600 hover:text-emerald-500 font-medium disabled:opacity-50">
                Resend code
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
