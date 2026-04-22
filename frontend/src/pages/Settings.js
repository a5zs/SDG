import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Send, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function Settings() {
  const { t } = useLang();
  const { user, formatApiError } = useAuth();
  const isAdmin = user?.role === "admin";

  const [settings, setSettings] = useState({ clinic_name: "", currency: "", telegram_bot_token: "", telegram_chat_id: "" });
  const [users, setUsers] = useState([]);
  const [openUser, setOpenUser] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", password: "", role: "receptionist" });
  const [pwd, setPwd] = useState({ current_password: "", new_password: "" });

  const load = async () => {
    const s = await api.get("/settings");
    setSettings({
      clinic_name: s.data.clinic_name || "",
      currency: s.data.currency || "",
      telegram_bot_token: s.data.telegram_bot_token || "",
      telegram_chat_id: s.data.telegram_chat_id || "",
    });
    if (isAdmin) {
      const u = await api.get("/users");
      setUsers(u.data);
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const save = async () => {
    try {
      await api.put("/settings", settings);
      toast.success(t("success"));
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const testTelegram = async () => {
    try {
      const { data } = await api.post("/telegram/test");
      if (data.sent) toast.success(t("success"));
      else toast.error(data.response?.description || "Failed");
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const sendDaily = async () => {
    try {
      const { data } = await api.post("/telegram/send-daily");
      if (data.sent) toast.success(t("success"));
      else toast.error(data.response?.description || "Failed");
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const addUser = async () => {
    try {
      await api.post("/users", form);
      toast.success(t("success"));
      setOpenUser(false);
      setForm({ email: "", name: "", password: "", role: "receptionist" });
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const removeUser = async (id) => {
    try {
      await api.delete(`/users/${id}`);
      toast.success(t("success"));
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const submitPwd = async () => {
    try {
      if (!pwd.current_password || !pwd.new_password) return toast.error("—");
      await api.post("/auth/change-password", pwd);
      toast.success(t("success"));
      setPwd({ current_password: "", new_password: "" });
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  return (
    <div className="space-y-6">
      <header>
        <div className="text-sm text-ink-soft font-medium">{t("settings")}</div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">{t("settings")}</h1>
      </header>

      <Card className="p-6 border border-sand bg-white">
        <h3 className="font-display text-lg font-semibold text-ink mb-4">{t("change_password")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>{t("current_password")}</Label>
            <Input type="password" value={pwd.current_password}
                   onChange={(e) => setPwd({ ...pwd, current_password: e.target.value })}
                   data-testid="current-pwd-input" />
          </div>
          <div>
            <Label>{t("new_password")}</Label>
            <Input type="password" value={pwd.new_password}
                   onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })}
                   data-testid="new-pwd-input" />
          </div>
        </div>
        <div className="mt-4">
          <Button className="bg-brand text-white hover:bg-brand-hover" onClick={submitPwd} data-testid="change-pwd-btn">
            {t("change_password")}
          </Button>
        </div>
      </Card>

      <Card className="p-6 border border-sand bg-white">
        <h3 className="font-display text-lg font-semibold text-ink mb-4">{t("clinic_name")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><Label>{t("clinic_name")}</Label><Input value={settings.clinic_name} onChange={(e) => setSettings({ ...settings, clinic_name: e.target.value })} data-testid="clinic-name-input" /></div>
          <div><Label>{t("currency")}</Label><Input value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} /></div>
        </div>
      </Card>

      {isAdmin && (
        <Card className="p-6 border border-sand bg-white">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">{t("telegram_settings")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div><Label>{t("bot_token")}</Label><Input type="password" value={settings.telegram_bot_token} onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })} data-testid="telegram-token-input" /></div>
            <div><Label>{t("chat_id")}</Label><Input value={settings.telegram_chat_id} onChange={(e) => setSettings({ ...settings, telegram_chat_id: e.target.value })} data-testid="telegram-chat-input" /></div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button className="bg-brand text-white hover:bg-brand-hover" onClick={save} data-testid="save-settings-btn">{t("save")}</Button>
            <Button variant="outline" onClick={testTelegram} data-testid="telegram-test-btn"><Send size={14} className="me-1" /> {t("send_test")}</Button>
            <Button variant="outline" onClick={sendDaily} data-testid="telegram-daily-btn">{t("send_daily_report")}</Button>
          </div>
          <div className="mt-4 text-xs text-ink-soft bg-cream p-3 rounded-lg">
            Webhook URL: <code className="text-brand">{process.env.REACT_APP_BACKEND_URL}/api/telegram/webhook</code>
            <div className="mt-1">Supported commands: /today · /date YYYY-MM-DD · /patient NAME</div>
          </div>
        </Card>
      )}

      {isAdmin && (
        <Card className="p-6 border border-sand bg-white">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-semibold text-ink">{t("users_management")}</h3>
            <Dialog open={openUser} onOpenChange={setOpenUser}>
              <DialogTrigger asChild>
                <Button className="bg-brand text-white hover:bg-brand-hover" data-testid="add-user-btn"><Plus size={16} className="me-1" />{t("add_user")}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t("add_user")}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>{t("name")}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div><Label>{t("email")}</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  <div><Label>{t("password")}</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
                  <div>
                    <Label>{t("role")}</Label>
                    <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">{t("admin")}</SelectItem>
                        <SelectItem value="doctor">{t("doctor")}</SelectItem>
                        <SelectItem value="receptionist">{t("receptionist")}</SelectItem>
                        <SelectItem value="nurse">{t("nurse")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpenUser(false)}>{t("cancel")}</Button>
                  <Button className="bg-brand text-white hover:bg-brand-hover" onClick={addUser} data-testid="save-user-btn">{t("save")}</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("email")}</TableHead>
              <TableHead>{t("role")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge variant="outline" className="border-sand">{t(u.role)}</Badge></TableCell>
                  <TableCell className="text-end">
                    {u.id !== user.id && (
                      <Button size="sm" variant="ghost" className="text-critical" onClick={() => removeUser(u.id)}><Trash2 size={14} /></Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
