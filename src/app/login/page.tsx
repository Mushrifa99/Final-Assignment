
import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <div className="container">
      <LoginForm />

      <div className="mt-4 text-center">
        <Link
          href="/forgot-password"
          className="text-sm font-medium text-green-400 transition-colors hover:text-green-300 hover:underline"
        >
          Forgot Password?
        </Link>
      </div>
    </div>
  );
}
