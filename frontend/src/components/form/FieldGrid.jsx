import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dayName, durationText } from "@/lib/format";
import { isVisible } from "@/forms/config";

const FieldInput = ({ f, value, onChange, data, settings, invalid }) => {
  const id = `field-${f.name}`;
  const common = { id, "data-testid": `input-${f.name}`, "aria-invalid": invalid, className: invalid ? "border-red-500 focus-visible:ring-red-500" : "" };
  if (f.type === "select")
    return (
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger {...common}><SelectValue placeholder="Pilih..." /></SelectTrigger>
        <SelectContent>
          {f.options.map((o) => <SelectItem key={o} value={o} data-testid={`option-${f.name}-${o}`}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  if (f.type === "textarea") return <Textarea {...common} rows={3} value={value || ""} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "readonly") return <Input {...common} value={value || settings.default_place} readOnly className="bg-slate-50 text-slate-600" />;
  if (f.type === "duration")
    return <Input {...common} value={durationText(data.tanggal_mulai, data.tanggal_selesai) || "Otomatis dihitung dari tanggal"} readOnly className="bg-slate-50 text-slate-600" />;
  const type = { email: "email", tel: "tel", date: "date", time: "time", number: "number" }[f.type] || "text";
  return <Input {...common} type={type} min={f.min} max={f.max} value={value ?? ""} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
};

export const FieldGrid = ({ fields, data, errors = {}, onChange, settings }) => (
  <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
    {fields.filter((f) => isVisible(f, data)).map((f) => {
      const required = f.required || (f.requiredIf && f.requiredIf(data));
      return (
        <div key={f.name} className={`space-y-1.5 ${f.col === "full" ? "sm:col-span-2" : ""}`}>
          <Label htmlFor={`field-${f.name}`} className="text-sm font-medium text-slate-800">
            {f.label} {required && <span className="text-red-600">*</span>}
          </Label>
          <FieldInput f={f} value={data[f.name]} data={data} settings={settings} invalid={!!errors[f.name]} onChange={(v) => onChange(f.name, v)} />
          {f.showDay && data[f.name] && <p className="text-xs text-[#213468] font-medium" data-testid="auto-day">Hari: {dayName(data[f.name])}</p>}
          {f.help && <p className="text-xs text-slate-500">{f.help}</p>}
          {errors[f.name] && <p className="text-xs text-red-600" data-testid={`error-${f.name}`}>{errors[f.name]}</p>}
        </div>
      );
    })}
  </div>
);
