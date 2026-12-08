"use client";
import { useState } from "react";
import { Mail, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginCard() {
  const [step, setStep] = useState("email"); // 'email' | 'code'
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const router = useRouter();
  const { requestOtp, verifyOtp } = useAuth();

  const handleSendCode = async (e) => {
    e.preventDefault();
    if (!email) {
      setLocalError("Please enter your email address.");
      return;
    }
    setLoading(true);
    setLocalError("");
    setSuccessMessage("");
    try {
      const result = await requestOtp(email.trim());
      if (result.success) {
        setStep("code");
        setSuccessMessage("We've sent a verification code to your email.");
      } else {
        setLocalError(result.error || "Could not send the code. Please try again.");
      }
    } catch {
      setLocalError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!code || code.length < 4) {
      setLocalError("Please enter the code from your email.");
      return;
    }
    setLoading(true);
    setLocalError("");
    setSuccessMessage("");
    try {
      const result = await verifyOtp(email.trim(), code.trim());
      if (result.success && !result.requiresApproval && !result.requiresApplication) {
        setSuccessMessage("Signed in! Redirecting to your dashboard...");
        setTimeout(() => router.push("/dashboard"), 800);
      } else if (result.requiresApproval) {
        setSuccessMessage("Signed in! Redirecting to your application status...");
        setTimeout(() => router.push("/vendor-pending"), 800);
      } else if (result.requiresApplication) {
        setSuccessMessage("Signed in! Please complete your vendor application...");
        setTimeout(() => router.push("/vendor-pending"), 800);
      } else {
        setLocalError(result.error || "The code is incorrect or expired.");
      }
    } catch {
      setLocalError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setLoading(true);
    setLocalError("");
    try {
      const result = await requestOtp(email.trim());
      setSuccessMessage(result.success ? "A new code has been sent." : "");
      if (!result.success) setLocalError(result.error || "Could not resend the code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-md w-full max-w-md">
      <div className="p-6">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Welcome to Be Smart Mall</h2>
          <p className="text-gray-600 mt-1">
            {step === "email"
              ? "Enter your email to sign in or create a vendor account"
              : `Enter the code we sent to ${email}`}
          </p>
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

        {step === "email" && (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vendor@example.com"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                  disabled={loading}
                  autoFocus
                  required
                />
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 disabled:cursor-not-allowed text-white py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Sending code...
                </>
              ) : (
                "Send verification code"
              )}
            </button>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Verification Code</label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                maxLength={6}
                className="w-full px-4 py-3 text-center text-2xl tracking-[0.5em] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                disabled={loading}
                autoFocus
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 disabled:cursor-not-allowed text-white py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Verifying...
                </>
              ) : (
                "Verify & Continue"
              )}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => { setStep("email"); setCode(""); setLocalError(""); setSuccessMessage(""); }}
                className="text-gray-500 hover:text-gray-700 flex items-center gap-1"
              >
                <ArrowLeft size={14} /> Change email
              </button>
              <button
                type="button"
                onClick={resend}
                disabled={loading}
                className="text-emerald-600 hover:text-emerald-500 font-medium disabled:opacity-50"
              >
                Resend code
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 text-center">
          <p className="text-xs text-gray-500">
            No password needed — we email you a one-time code each time you sign in.
          </p>
        </div>
      </div>
    </div>
  );
}
