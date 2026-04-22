import { useEffect, useState } from "react";
import { api, API_BASE } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Plus, Download, Trash2, Receipt } from "lucide-react";
import { toast } from "sonner";

export default function Billing() {
  const { t } = useLang();
  const { user, formatApiError } = useAuth();
  const canEdit = ["admin", "receptionist"].includes(user?.role);
  const canDelete = user?.role === "admin";

  const [data, setData] = useState({ items: [], total: 0 });
  const [patients, setPatients] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patient_id: "", items: [{ description: "", quantity: 1, unit_price: 0 }], discount: 0, tax: 0, notes: "" });
  const [payFor, setPayFor] = useState(null);
  const [payAmount, setPayAmount] = useState(0);

  const load = async () => {
    const [i, p] = await Promise.all([
      api.get("/invoices"),
      api.get("/patients", { params: { limit: 100 } }),
    ]);
    setData(i.data);
    setPatients(p.data.items);
  };
  useEffect(() => { load(); }, []);

  const addItem = () => setForm({ ...form, items: [...form.items, { description: "", quantity: 1, unit_price: 0 }] });
  const updateItem = (idx, field, value) => {
    const items = [...form.items];
    items[idx][field] = field === "description" ? value : Number(value);
    setForm({ ...form, items });
  };
  const removeItem = (idx) => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });

  const submit = async () => {
    try {
      await api.post("/invoices", {
        ...form,
        discount: Number(form.discount) || 0,
        tax: Number(form.tax) || 0,
      });
      toast.success(t("success"));
      setOpen(false);
      setForm({ patient_id: "", items: [{ description: "", quantity: 1, unit_price: 0 }], discount: 0, tax: 0, notes: "" });
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const payInvoice = async () => {
    try {
      await api.post(`/invoices/${payFor.id}/pay`, { amount: Number(payAmount) });
      toast.success(t("success"));
      setPayFor(null); setPayAmount(0);
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/invoices/${id}`);
      toast.success(t("success"));
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const downloadPdf = (id) => {
    window.open(`${API_BASE}/invoices/${id}/pdf`, "_blank");
  };

  const statusColor = {
    paid: "bg-brand/10 text-brand",
    unpaid: "bg-critical/10 text-critical",
    partial: "bg-warn/10 text-warn",
  };

  const total = form.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0) - Number(form.discount || 0) + Number(form.tax || 0);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-ink-soft font-medium">{t("billing")}</div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">{t("billing")}</h1>
        </div>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand text-white hover:bg-brand-hover" data-testid="add-invoice-btn">
                <Plus size={16} className="me-1" /> {t("new_invoice")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{t("new_invoice")}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>{t("patient")}</Label>
                  <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                    <SelectTrigger data-testid="invoice-patient-select"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t("items")}</Label>
                  {form.items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <Input className="col-span-6" placeholder={t("description")} value={it.description} onChange={(e) => updateItem(idx, "description", e.target.value)} data-testid={`item-desc-${idx}`} />
                      <Input className="col-span-2" type="number" value={it.quantity} onChange={(e) => updateItem(idx, "quantity", e.target.value)} />
                      <Input className="col-span-3" type="number" step="0.01" placeholder={t("price")} value={it.unit_price} onChange={(e) => updateItem(idx, "unit_price", e.target.value)} />
                      <Button variant="ghost" className="col-span-1 text-critical" onClick={() => removeItem(idx)}>✕</Button>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={addItem} data-testid="add-invoice-item">+ {t("items")}</Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div><Label>{t("discount")}</Label><Input type="number" step="0.01" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
                  <div><Label>{t("tax")}</Label><Input type="number" step="0.01" value={form.tax} onChange={(e) => setForm({ ...form, tax: e.target.value })} /></div>
                </div>

                <div className="bg-cream p-3 rounded-lg flex justify-between">
                  <span className="font-medium text-ink-soft">{t("total")}</span>
                  <span className="font-display font-bold text-xl text-brand">{total.toLocaleString()} د.ع</span>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("cancel")}</Button>
                <Button className="bg-brand text-white hover:bg-brand-hover" onClick={submit} data-testid="save-invoice-btn">{t("save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      <Card className="p-4 border border-sand bg-white">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t("patient")}</TableHead>
                <TableHead>{t("total")}</TableHead>
                <TableHead>{t("paid")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("date")}</TableHead>
                <TableHead className="text-end">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-6 text-ink-soft">{t("no_data")}</TableCell></TableRow>}
              {data.items.map((inv) => (
                <TableRow key={inv.id} className="hover:bg-cream/60">
                  <TableCell className="font-mono text-sm">{inv.invoice_number}</TableCell>
                  <TableCell>{inv.patient_name || "—"}</TableCell>
                  <TableCell className="font-semibold">{Number(inv.total).toLocaleString()} د.ع</TableCell>
                  <TableCell>{Number(inv.paid_amount || 0).toLocaleString()} د.ع</TableCell>
                  <TableCell><Badge className={`${statusColor[inv.status]} border-0`}>{t(inv.status)}</Badge></TableCell>
                  <TableCell className="text-sm text-ink-soft">{(inv.created_at || "").slice(0, 10)}</TableCell>
                  <TableCell className="text-end">
                    <div className="flex items-center gap-1 justify-end">
                      {canEdit && inv.status !== "paid" && (
                        <Button size="sm" variant="outline" onClick={() => { setPayFor(inv); setPayAmount(inv.total - (inv.paid_amount || 0)); }} data-testid={`pay-invoice-${inv.id}`}>
                          <Receipt size={13} className="me-1" /> {t("pay")}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => downloadPdf(inv.id)} data-testid={`pdf-invoice-${inv.id}`}><Download size={14} /></Button>
                      {canDelete && <Button size="sm" variant="ghost" className="text-critical" onClick={() => remove(inv.id)}><Trash2 size={14} /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={!!payFor} onOpenChange={(v) => !v && setPayFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("pay")} — {payFor?.invoice_number}</DialogTitle></DialogHeader>
          <div>
            <Label>{t("total")}: {payFor?.total}</Label>
            <Input type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} data-testid="pay-amount-input" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayFor(null)}>{t("cancel")}</Button>
            <Button className="bg-brand text-white hover:bg-brand-hover" onClick={payInvoice} data-testid="confirm-pay-btn">{t("save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
