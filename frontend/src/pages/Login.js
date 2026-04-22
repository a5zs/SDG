import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Stethoscope, Globe } from "lucide-react";
import { toast } from "sonner";

export default function Login() {
  const { login, user, formatApiError } = useAuth();
  const { t, toggle, lang } = useLang();
  const nav = useNavigate();
  const [email, setEmail] = useState("admin@clinic.com");
  const [password, setPassword] = useState("admin123");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email, password);
      toast.success(t("welcome_back"));
      nav("/");
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-cream">
      {/* Visual panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <img
          src="https://images.pexels.com/photos/7108324/pexels-photo-7108324.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=1024&w=1536"
          alt="clinic"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-brand/90 via-brand/60 to-brand/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Stethoscope size={22} />
            </div>
            <span className="font-display text-xl font-bold">{t("app_name")}</span>
          </div>
          <div>
            <h2 className="font-display text-4xl lg:text-5xl font-bold leading-tight mb-4">
              {lang === "ar" ? "رعاية أفضل تبدأ من نظام أفضل" : "Better care starts with a better system"}
            </h2>
            <p className="text-white/80 text-base max-w-md leading-relaxed">
              {lang === "ar"
                ? "إدارة المرضى، المواعيد، الفواتير، والتقارير من مكان واحد – بأمان وسرعة."
                : "Manage patients, appointments, invoices and reports from one place – securely and fast."}
            </p>
          </div>
          <div className="text-xs text-white/60">© {new Date().getFullYear()} {t("app_name")}</div>
        </div>
      </div>

      {/* Form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <form onSubmit={submit} className="w-full max-w-md space-y-6" data-testid="login-form">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center lg:hidden">
                <Stethoscope size={20} />
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold text-ink">{t("welcome_back")}</h1>
                <p className="text-sm text-ink-soft mt-1">{t("login_to_continue")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggle}
              className="flex items-center gap-1 text-sm text-ink-soft hover:text-brand"
              data-testid="lang-toggle-btn"
            >
              <Globe size={16} /> {lang === "ar" ? "EN" : "AR"}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="email">{t("email")}</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                data-testid="login-email-input"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="password">{t("password")}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                data-testid="login-password-input"
                className="mt-1.5"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={busy}
            className="w-full bg-brand hover:bg-brand-hover text-white h-11 font-medium"
            data-testid="login-submit-btn"
          >
            {busy ? "…" : t("login")}
          </Button>

          <div className="text-xs text-ink-soft bg-white border border-sand rounded-lg p-3 space-y-1">
            <div className="font-semibold text-ink">Demo:</div>
            <div>admin@clinic.com / admin123</div>
            <div>doctor@clinic.com / doctor123</div>
            <div>reception@clinic.com / reception123</div>
          </div>
        </form>
      </div>
    </div>
  );
}
