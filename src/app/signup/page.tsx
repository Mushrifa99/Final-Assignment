import type { Metadata } from "next";
import SignupForm from "./SignupForm";
export const metadata: Metadata = { title: "Create account" };
export default function SignupPage() {
  return (
    <div className="container">
      <SignupForm />
    </div>
  );
}
