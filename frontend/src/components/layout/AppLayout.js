import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, CalendarClock, Pill, Receipt,
  BarChart3, Settings as SettingsIcon, LogOut, Globe, Stethoscope,
  Sun, Moon,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLang } from "../../context/LangContext";
import { useTheme } from "../../context/ThemeContext";

const Item = ({ to, icon: Icon, label, testId }) => (
  <NavLink
    to={to}
    end={to === "/"}
    data-testid={testId}
    className={({ isActive }) =>
      `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        isActive ? "active" : ""
      }`
    }
  >
    <Icon size={18} />
    <span>{label}</span>
  </NavLink>
);

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { t, lang, toggle } = useLang();
  const { theme, toggle: toggleTheme } = useTheme();
  const nav = useNavigate();

  const roleLabel = {
    admin: t("admin"), doctor: t("doctor"),
    receptionist: t("receptionist"), nurse: t("nurse"),
  }[user?.role] || user?.role;

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Sidebar */}
      <aside
        className="clinic-sidebar w-64 shrink-0 hidden md:flex flex-col py-6 px-4 sticky top-0 h-screen"
        data-testid="app-sidebar"
      >
        <div className="flex items-center gap-2 px-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
            <Stethoscope size={22} />
          </div>
          <div>
            <div className="font-display font-bold text-lg leading-none">{t("app_name")}</div>
            <div className="text-[11px] text-white/60 mt-1">{t("tagline")}</div>
          </div>
        </div>

        <nav className="flex-1 flex flex-col gap-1">
          <Item to="/" icon={LayoutDashboard} label={t("dashboard")} testId="nav-dashboard" />
          <Item to="/patients" icon={Users} label={t("patients")} testId="nav-patients" />
          <Item to="/appointments" icon={CalendarClock} label={t("appointments")} testId="nav-appointments" />
          <Item to="/medications" icon={Pill} label={t("medications")} testId="nav-medications" />
          <Item to="/billing" icon={Receipt} label={t("billing")} testId="nav-billing" />
          <Item to="/reports" icon={BarChart3} label={t("reports")} testId="nav-reports" />
          {user?.role === "admin" && (
            <Item to="/settings" icon={SettingsIcon} label={t("settings")} testId="nav-settings" />
          )}
        </nav>

        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="px-2 mb-3">
            <div className="text-sm font-medium">{user?.name}</div>
            <div className="text-xs text-white/60">{roleLabel}</div>
          </div>
          <button
            onClick={toggle}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-white/80 hover:bg-white/10 mb-2"
            data-testid="toggle-language-btn"
          >
            <span className="flex items-center gap-2"><Globe size={16} /> {t("language")}</span>
            <span className="text-xs">{lang === "ar" ? "AR" : "EN"}</span>
          </button>
          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-white/80 hover:bg-white/10 mb-2"
            data-testid="toggle-theme-btn"
          >
            <span className="flex items-center gap-2">
              {theme === "dark" ? <Moon size={16} /> : <Sun size={16} />} {t("theme")}
            </span>
            <span className="text-xs">{theme === "dark" ? t("dark_theme") : t("light_theme")}</span>
          </button>
          <button
            onClick={async () => { await logout(); nav("/login"); }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white/80 hover:bg-white/10"
            data-testid="logout-btn"
          >
            <LogOut size={16} />
            {t("logout")}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-20 bg-brand text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Stethoscope size={20} />
          <span className="font-display font-bold">{t("app_name")}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={toggleTheme} className="bg-white/10 p-1.5 rounded" data-testid="mobile-theme-btn">
            {theme === "dark" ? <Moon size={14} /> : <Sun size={14} />}
          </button>
          <button onClick={toggle} className="text-xs bg-white/10 px-2 py-1 rounded">
            {lang === "ar" ? "EN" : "AR"}
          </button>
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 min-w-0 pt-14 md:pt-0">
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto animate-fade-in-up">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
