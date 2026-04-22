import { useEffect, useState } from "react";
import { api, API_BASE } from "../lib/api";
import { useLang } from "../context/LangContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from "recharts";
import { Download } from "lucide-react";

const COLORS = ["#2C5545", "#C84C31", "#D98E2E", "#5B6B65", "#8a9b93"];

export default function Reports() {
  const { t } = useLang();
  const [monthly, setMonthly] = useState([]);
  const [diseases, setDiseases] = useState([]);

  useEffect(() => {
    api.get("/reports/monthly", { params: { months: 6 } }).then((r) => setMonthly(r.data));
    api.get("/reports/diseases").then((r) => setDiseases(r.data));
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-ink-soft font-medium">{t("reports")}</div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">{t("reports")}</h1>
        </div>
        <Button
          className="bg-brand text-white hover:bg-brand-hover"
          onClick={() => window.open(`${API_BASE}/reports/export-excel`, "_blank")}
          data-testid="export-excel-btn"
        >
          <Download size={16} className="me-1" /> {t("export_excel")}
        </Button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6 border border-sand bg-white">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">{t("monthly_report")} — {t("revenue")}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#2C5545" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 border border-sand bg-white">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">{t("visits")}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="visits" fill="#C84C31" radius={[6, 6, 0, 0]} />
                <Bar dataKey="patients" fill="#2C5545" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 border border-sand bg-white lg:col-span-2">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">{t("disease_distribution")}</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={diseases} dataKey="count" nameKey="disease" outerRadius={100} label>
                  {diseases.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
