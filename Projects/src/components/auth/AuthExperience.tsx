"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
} from "lucide-react";
import { DEMO_COLLEGES } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { loginSchema, registerSchema } from "@/lib/schemas";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function sanitizeRedirectTarget(raw: string | null): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return "/";
  }
  if (trimmed.startsWith("/login") || trimmed.startsWith("/register")) {
    return "/";
  }
  return trimmed;
}

export function AuthExperience({ mode }: { mode: "register" | "login" }) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[13px] text-on-surface-variant">
          Loading BorrowBox...
        </div>
      }
    >
      <AuthExperienceInner mode={mode} />
    </Suspense>
  );
}

type RegisterFieldErrors = Partial<
  Record<
    "fullName" | "email" | "collegeId" | "password" | "confirmPassword" | "acceptTerms",
    string
  >
>;

type LoginFieldErrors = Partial<Record<"email" | "password", string>>;

function AuthExperienceInner({ mode }: { mode: "register" | "login" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isHydrated,
    currentUser,
    allUsers,
    registerDemoUser,
    loginDemoUser,
    switchDemoUser,
  } = useBorrowBox();

  const [showDemoPicker, setShowDemoPicker] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Controlled Registration state (persists across errors, no accidental form resets)
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regCollegeId, setRegCollegeId] = useState(DEMO_COLLEGES[0].id);
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regAcceptTerms, setRegAcceptTerms] = useState(false);
  const [regErrors, setRegErrors] = useState<RegisterFieldErrors>({});
  const regFormRef = useRef<HTMLFormElement>(null);

  // Controlled Login state (persists across errors, no accidental form resets)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginErrors, setLoginErrors] = useState<LoginFieldErrors>({});
  const loginFormRef = useRef<HTMLFormElement>(null);

  const rawNext = searchParams.get("next");
  const redirectTarget = sanitizeRedirectTarget(rawNext);
  const nextQuerySuffix =
    redirectTarget !== "/" ? `?next=${encodeURIComponent(redirectTarget)}` : "";

  useEffect(() => {
    if (isHydrated && currentUser && !isSubmitting) {
      router.replace(redirectTarget);
    }
  }, [isHydrated, currentUser, isSubmitting, redirectTarget, router]);

  const handleRegisterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isHydrated || isSubmitting) return;

    // Fallback read from DOM elements in case mobile Safari autofill populated values without onChange
    const formEl = regFormRef.current ?? e.currentTarget;
    const readInput = (name: string, fallback: string) => {
      const el = formEl.elements.namedItem(name) as
        | HTMLInputElement
        | HTMLSelectElement
        | null;
      return el && el.value !== undefined && el.value !== "" ? el.value : fallback;
    };
    const collegeEl = formEl.elements.namedItem("collegeId") as HTMLSelectElement | null;
    const termsEl = formEl.elements.namedItem("acceptTerms") as HTMLInputElement | null;

    const fullNameVal = readInput("fullName", regFullName);
    const emailVal = readInput("email", regEmail);
    const collegeIdVal = collegeEl ? collegeEl.value : regCollegeId;
    const passwordVal = readInput("password", regPassword);
    const confirmVal = readInput("confirmPassword", regConfirmPassword);
    const acceptTermsVal = termsEl ? termsEl.checked : regAcceptTerms;

    // Keep state synced with autofilled DOM values
    setRegFullName(fullNameVal);
    setRegEmail(emailVal);
    setRegCollegeId(collegeIdVal);
    setRegPassword(passwordVal);
    setRegConfirmPassword(confirmVal);
    setRegAcceptTerms(acceptTermsVal);
    setAuthError(null);

    const parsed = registerSchema.safeParse({
      fullName: fullNameVal,
      email: emailVal,
      collegeId: collegeIdVal,
      password: passwordVal,
      confirmPassword: confirmVal,
      acceptTerms: acceptTermsVal,
    });

    if (!parsed.success) {
      const nextErrors: RegisterFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof RegisterFieldErrors | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setRegErrors(nextErrors);
      return;
    }

    setRegErrors({});
    setIsSubmitting(true);

    try {
      const res = registerDemoUser({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        collegeId: parsed.data.collegeId,
      });

      if (!res.ok) {
        const msg =
          res.error ??
          "Unable to create your demo account. Please check your details.";
        setAuthError(msg);
        if (msg.toLowerCase().includes("email")) {
          setRegErrors({ email: msg });
        }
        setIsSubmitting(false);
        return;
      }

      router.replace(redirectTarget);
    } catch {
      setAuthError("Unable to complete registration. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isHydrated || isSubmitting) return;

    // Fallback read from DOM elements in case iOS Safari keychain autofill populated fields directly
    const formEl = loginFormRef.current ?? e.currentTarget;
    const readInput = (name: string, fallback: string) => {
      const el = formEl.elements.namedItem(name) as HTMLInputElement | null;
      return el && el.value !== undefined && el.value !== "" ? el.value : fallback;
    };

    const emailVal = readInput("email", loginEmail);
    const passwordVal = readInput("password", loginPassword);

    setLoginEmail(emailVal);
    setLoginPassword(passwordVal);
    setAuthError(null);

    const parsed = loginSchema.safeParse({
      email: emailVal,
      password: passwordVal,
    });

    if (!parsed.success) {
      const nextErrors: LoginFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof LoginFieldErrors | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setLoginErrors(nextErrors);
      return;
    }

    setLoginErrors({});
    setIsSubmitting(true);

    try {
      const res = loginDemoUser({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (!res.ok) {
        const msg =
          res.error ?? "Unable to log in. Check your email and password.";
        setAuthError(msg);
        if (msg.toLowerCase().includes("password")) {
          setLoginErrors({ password: msg });
        } else if (msg.toLowerCase().includes("email")) {
          setLoginErrors({ email: msg });
        }
        setIsSubmitting(false);
        return;
      }

      router.replace(redirectTarget);
    } catch {
      setAuthError("Unable to complete login. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleQuickDemoSelect = (userId: string) => {
    if (!isHydrated || isSubmitting) return;
    setAuthError(null);
    setIsSubmitting(true);
    switchDemoUser(userId);
    router.replace(redirectTarget);
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] flex flex-col justify-center py-6 sm:py-10">
      <div className="w-full max-w-md mx-auto space-y-6">
        {/* Brand Intro */}
        <div className="text-center space-y-2 px-2">
          <div className="inline-flex items-center justify-center gap-2.5">
            <ResilientImage
              src="/images/brand/borrowbox-logo.svg"
              alt="BorrowBox"
              className="w-9 h-9 rounded-lg"
            />
            <span className="text-[20px] font-bold tracking-tight text-on-surface">
              BorrowBox
            </span>
          </div>
          <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-on-surface leading-tight">
            {mode === "register"
              ? "Create your campus account"
              : "Log in to BorrowBox"}
          </h1>
          <p className="text-[14px] text-on-surface-variant leading-relaxed">
            {mode === "register"
              ? "Borrow items you need for class and lend gear you own with students at your college."
              : redirectTarget !== "/"
                ? "Log in with your student account to continue to your requested page."
                : "Welcome back. Enter your college email and password to continue."}
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-5">
          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-error-container text-on-error-container px-3.5 py-2.5 text-[13px] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-error" />
              <span>{authError}</span>
            </div>
          )}

          {mode === "register" ? (
            <form
              ref={regFormRef}
              onSubmit={handleRegisterSubmit}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="reg-fullname"
                  className="text-[13px] font-semibold text-on-surface block mb-1.5"
                >
                  Full name
                </label>
                <Input
                  id="reg-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  autoCapitalize="words"
                  placeholder="Aarav Sharma"
                  value={regFullName}
                  onChange={(e) => {
                    setRegFullName(e.target.value);
                    setAuthError(null);
                    if (regErrors.fullName) {
                      setRegErrors((prev) => ({ ...prev, fullName: undefined }));
                    }
                  }}
                  className="text-base sm:text-[14px]"
                />
                {regErrors.fullName && (
                  <p className="text-[12px] text-error mt-1">
                    {regErrors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="text-[13px] font-semibold text-on-surface block mb-1.5"
                >
                  College email
                </label>
                <Input
                  id="reg-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="name@student.demo.edu"
                  value={regEmail}
                  onChange={(e) => {
                    setRegEmail(e.target.value);
                    setAuthError(null);
                    if (regErrors.email) {
                      setRegErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  className="text-base sm:text-[14px]"
                />
                {regErrors.email && (
                  <p className="text-[12px] text-error mt-1">{regErrors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-college"
                  className="text-[13px] font-semibold text-on-surface block mb-1.5"
                >
                  College
                </label>
                <Select
                  id="reg-college"
                  name="collegeId"
                  value={regCollegeId}
                  onChange={(e) => {
                    setRegCollegeId(e.target.value);
                    setAuthError(null);
                    if (regErrors.collegeId) {
                      setRegErrors((prev) => ({ ...prev, collegeId: undefined }));
                    }
                  }}
                  className="text-base sm:text-[14px]"
                >
                  {DEMO_COLLEGES.map((college) => (
                    <option key={college.id} value={college.id}>
                      {college.name}
                    </option>
                  ))}
                </Select>
                {regErrors.collegeId && (
                  <p className="text-[12px] text-error mt-1">
                    {regErrors.collegeId}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="text-[13px] font-semibold text-on-surface block mb-1.5"
                  >
                    Password
                  </label>
                  <Input
                    id="reg-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Min. 6 characters"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setAuthError(null);
                      if (regErrors.password) {
                        setRegErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    className="text-base sm:text-[14px]"
                  />
                  {regErrors.password && (
                    <p className="text-[12px] text-error mt-1">
                      {regErrors.password}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="text-[13px] font-semibold text-on-surface block mb-1.5"
                  >
                    Confirm password
                  </label>
                  <Input
                    id="reg-confirm"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setAuthError(null);
                      if (regErrors.confirmPassword) {
                        setRegErrors((prev) => ({
                          ...prev,
                          confirmPassword: undefined,
                        }));
                      }
                    }}
                    className="text-base sm:text-[14px]"
                  />
                  {regErrors.confirmPassword && (
                    <p className="text-[12px] text-error mt-1">
                      {regErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="flex items-start gap-2.5 text-[12px] text-on-surface-variant cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    name="acceptTerms"
                    checked={regAcceptTerms}
                    onChange={(e) => {
                      setRegAcceptTerms(e.target.checked);
                      setAuthError(null);
                      if (regErrors.acceptTerms) {
                        setRegErrors((prev) => ({
                          ...prev,
                          acceptTerms: undefined,
                        }));
                      }
                    }}
                    className="mt-0.5 accent-secondary w-4 h-4 shrink-0"
                  />
                  <span>
                    I agree to BorrowBox campus exchange guidelines and
                    understand this is a browser-local demo (college email
                    verification is not live yet).
                  </span>
                </label>
                {regErrors.acceptTerms && (
                  <p className="text-[12px] text-error mt-1">
                    {regErrors.acceptTerms}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={!isHydrated || isSubmitting}
                className="w-full"
              >
                {!isHydrated ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading...</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Create account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form
              ref={loginFormRef}
              onSubmit={handleLoginSubmit}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="text-[13px] font-semibold text-on-surface block mb-1.5"
                >
                  College email
                </label>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="maya.lin@student.demo.edu"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setAuthError(null);
                    if (loginErrors.email) {
                      setLoginErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  className="text-base sm:text-[14px]"
                />
                {loginErrors.email && (
                  <p className="text-[12px] text-error mt-1">
                    {loginErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="text-[13px] font-semibold text-on-surface block mb-1.5"
                >
                  Password
                </label>
                <Input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setAuthError(null);
                    if (loginErrors.password) {
                      setLoginErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  className="text-base sm:text-[14px]"
                />
                {loginErrors.password && (
                  <p className="text-[12px] text-error mt-1">
                    {loginErrors.password}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={!isHydrated || isSubmitting}
                className="w-full"
              >
                {!isHydrated ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading...</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Logging in...</span>
                  </>
                ) : (
                  <>
                    <span>Log in</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          {/* Switch between Register and Login */}
          <div className="pt-3 border-t border-outline-variant text-center text-[13px] text-on-surface-variant">
            {mode === "register" ? (
              <>
                Already have an account?{" "}
                <Link
                  href={`/login${nextQuerySuffix}`}
                  className="font-semibold text-secondary hover:underline"
                >
                  Log in
                </Link>
              </>
            ) : (
              <>
                New to BorrowBox?{" "}
                <Link
                  href={`/register${nextQuerySuffix}`}
                  className="font-semibold text-secondary hover:underline"
                >
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Understated Demo Notice & Demo Account Access */}
        <div className="rounded-xl bg-surface-container-low border border-outline-variant p-3.5 space-y-2.5">
          <div className="flex items-start gap-2 text-[12px] text-on-surface-variant leading-relaxed">
            <Info className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
            <span>
              <strong>Demo authentication:</strong> Accounts and listings are
              saved locally in your browser. Real college email verification is
              deferred until backend integration.
            </span>
          </div>

          <button
            type="button"
            disabled={!isHydrated || isSubmitting}
            onClick={() => setShowDemoPicker((prev) => !prev)}
            className="w-full flex items-center justify-between text-[12px] font-semibold text-secondary py-1 cursor-pointer disabled:opacity-50"
          >
            <span>Explore with an existing demo student account</span>
            {showDemoPicker ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showDemoPicker && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] text-on-surface-variant">
                Click any account to enter immediately (or log in manually with
                password <code className="font-mono">borrowbox123</code>):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {allUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    disabled={!isHydrated || isSubmitting}
                    onClick={() => handleQuickDemoSelect(u.id)}
                    className="text-left px-3 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container border border-outline-variant transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <div className="text-[12px] font-semibold text-on-surface truncate">
                      {u.name}
                    </div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {u.roleSummary}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
