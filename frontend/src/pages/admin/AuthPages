import { Link } from "react-router-dom";
import { SignIn, SignUp } from "@clerk/react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/site/SiteHeader";

const Shell = ({ children }) => (
  <div className="min-h-screen grid lg:grid-cols-2 bg-[#f8fafc]">
    <div className="hidden lg:flex flex-col justify-between bg-[#213468] text-white p-12 relative overflow-hidden">
      <img src="/images/hero2.jpg" alt="Bendungan dan aliran air" className="absolute inset-0 h-full w-full object-cover opacity-20" />
      <div className="relative"><BrandMark light /></div>
      <div className="relative">
        <ShieldCheck className="h-10 w-10 text-[#FCB617]" />
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Portal Administrator</h1>
        <p className="mt-2 text-white/70 max-w-sm">Khusus petugas BHGK. Akses dashboard hanya diberikan kepada email yang terdaftar sebagai administrator.</p>
      </div>
      <p className="relative text-xs text-white/50">Sistem Layanan Digital BHGK</p>
    </div>
    <div className="flex flex-col items-center justify-center p-4 sm:p-8 gap-6">
      <div className="lg:hidden"><BrandMark /></div>
      {children}
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#213468]" data-testid="signin-back-home"><ArrowLeft className="h-4 w-4" />Kembali ke Beranda</Link>
    </div>
  </div>
);

export const SignInPage = () => (
  <Shell><div data-testid="admin-signin"><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp fallbackRedirectUrl="/admin" /></div></Shell>
);

export const SignUpPage = () => (
  <Shell><div data-testid="admin-signup"><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/admin" /></div></Shell>
);
