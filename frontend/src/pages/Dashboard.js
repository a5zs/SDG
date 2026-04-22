import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Users, AlertTriangle, CalendarClock, Wallet, ReceiptText, ArrowUpRight } from "lucide-react";

function Stat({ label, value, icon: Icon, tone, testId }) {
  const toneMap = {
    brand: "bg-brand/10 text-brand",
    critical: "bg-critical/10 text-critical",
    warn: "bg-warn/10 text-warn",
    muted: "bg-ink-soft/10 text-ink",
  };
  return (
    <Card className="p-6 card-hover border border-sand bg-white rounded-xl" data-testid={testId}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-sm text-ink-soft font-medium">{label}</div>
          <div className="font-display text-3xl lg:text-4xl font-bold text-ink mt-2">{value}</div>
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${toneMap[tone]}`}>
          <Icon size={20} />
        </div>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { t } = useLang();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then((r) => setStats(r.data));
  }, []);

  if (!stats) return <div className="text-ink-soft">{t("loading")}</div>;

  return (
    <div className="space-y-8">
      <header>
        <div className="text-sm text-ink-soft font-medium">{t("overview")}</div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">
          {t("welcome_back")}, {user?.name}
        </h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <Stat label={t("total_patients")} value={stats.total_patients} icon={Users} tone="brand" testId="stat-patients" />
        <Stat label={t("critical_patients")} value={stats.critical_patients} icon={AlertTriangle} tone="critical" testId="stat-critical" />
        <Stat label={t("today_appointments")} value={stats.today_appointments} icon={CalendarClock} tone="warn" testId="stat-appointments" />
        <Stat label={t("total_revenue")} value={`${Number(stats.total_revenue || 0).toLocaleString()} د.ع`} icon={Wallet} tone="brand" testId="stat-revenue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-6 lg:col-span-2 border border-sand rounded-xl bg-white">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-semibold text-ink">{t("recent_patients")}</h3>
            <Link to="/patients" className="text-sm text-brand hover:underline flex items-center gap-1" data-testid="see-all-patients">
              {t("view")} <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="divide-y divide-sand">
            {stats.recent_patients.length === 0 && <div className="text-ink-soft text-sm py-4">{t("no_data")}</div>}
            {stats.recent_patients.map((p) => (
              <Link
                key={p.id}
                to={`/patients/${p.id}`}
                className="flex items-center justify-between py-3 hover:bg-cream/60 px-2 -mx-2 rounded-lg transition"
                data-testid={`recent-patient-${p.id}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center font-semibold">
                    {p.name?.[0]}
                  </div>
                  <div>
                    <div className="font-medium text-ink">{p.name}</div>
                    <div className="text-xs text-ink-soft">{p.phone || "—"}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {p.is_critical && <Badge className="bg-critical/10 text-critical border-0">{t("critical_case")}</Badge>}
                  {p.disease_type && <Badge variant="outline" className="border-sand text-ink-soft">{t(p.disease_type) || p.disease_type}</Badge>}
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-6 border border-sand rounded-xl bg-white">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-warn/10 text-warn flex items-center justify-center">
              <ReceiptText size={20} />
            </div>
            <div>
              <div className="text-sm text-ink-soft">{t("unpaid_invoices")}</div>
              <div className="font-display text-3xl font-bold text-ink">{stats.unpaid_invoices}</div>
            </div>
          </div>
          <Link
            to="/billing"
            className="inline-flex items-center gap-1 text-sm text-brand hover:underline"
            data-testid="go-billing"
          >
            {t("billing")} <ArrowUpRight size={14} />
          </Link>
        </Card>
      </div>
    </div>
  );
}
