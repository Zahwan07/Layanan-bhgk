import { Check } from "lucide-react";

export const Stepper = ({ steps, current, onJump }) => (
  <ol className="flex items-center gap-2 overflow-x-auto pb-1" data-testid="form-stepper">
    {steps.map((s, i) => {
      const done = i < current;
      const active = i === current;
      return (
        <li key={s} className="flex items-center gap-2 shrink-0">
          <button type="button" disabled={i > current} onClick={() => onJump(i)} data-testid={`stepper-step-${i + 1}`}
            className={`flex items-center gap-2 rounded-full pl-1 pr-3 py-1 text-xs font-semibold transition-colors ${active ? "bg-[#213468] text-white" : done ? "bg-[#e8ecf4] text-[#213468] hover:bg-[#dfe5f1]" : "bg-slate-100 text-slate-400"}`}>
            <span className={`h-6 w-6 rounded-full flex items-center justify-center ${active ? "bg-[#FCB617] text-[#1a1300]" : done ? "bg-[#213468] text-white" : "bg-white text-slate-400 border border-slate-200"}`}>
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className="hidden sm:inline">{s}</span>
          </button>
          {i < steps.length - 1 && <span className={`h-px w-4 sm:w-8 ${done ? "bg-[#213468]" : "bg-slate-200"}`} />}
        </li>
      );
    })}
  </ol>
);
