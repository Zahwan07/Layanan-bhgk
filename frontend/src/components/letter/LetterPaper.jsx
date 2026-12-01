import { useEffect, useRef, useState } from "react";

const PX_PER_CM = 37.8;

const Runs = ({ runs }) =>
  runs.map((r, i) => (
    <span key={i} style={{ fontWeight: r.b ? 700 : 400, fontStyle: r.i ? "italic" : "normal", textDecoration: r.u ? "underline" : "none", fontSize: r.s ? `${r.s * 1.333}px` : undefined, whiteSpace: "pre-wrap" }}>
      {r.t}
    </span>
  ));

const Para = ({ b, inTable }) => (
  <p style={{ textAlign: b.align, margin: 0, marginBottom: inTable ? 0 : `${(b.after ?? 6) * 1.333}px`, minHeight: "1.3em", fontSize: b.heading ? "18.6px" : undefined }}>
    <Runs runs={b.runs} />
  </p>
);

const LetterTable = ({ b }) => {
  const total = b.widths.reduce((a, c) => a + c, 0) || 1;
  const cols = Math.max(...b.rows.map((r) => r.length), 1);
  const widths = b.widths.length === cols ? b.widths.map((w) => `${(w / total) * 100}%`) : Array(cols).fill(`${100 / cols}%`);
  const border = b.borders ? "1px solid #111" : "none";
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
      <colgroup>{widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <tbody>
        {b.rows.map((row, ri) => (
          <tr key={ri}>
            {row.map((cell, ci) => (
              <td key={ci} style={{ border, verticalAlign: "top", padding: b.borders ? "4px 6px" : "1px 3px" }}>
                {cell.map((p, pi) => <Para key={pi} b={p} inTable />)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const LetterPaper = ({ doc, draft = true }) => {
  const wrap = useRef(null);
  const [scale, setScale] = useState(1);
  const pg = doc.page;
  const width = pg.w * PX_PER_CM;
  const minHeight = pg.h * PX_PER_CM;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  return (
    <div ref={wrap} className="w-full" data-testid="letter-paper-wrapper">
      <div style={{ height: minHeight * scale, maxWidth: width }} className="mx-auto relative">
        <div className="letter-paper absolute top-0 left-0 bg-white shadow-[0_10px_40px_-12px_rgba(15,23,42,0.35)] border border-slate-200 overflow-hidden"
          style={{ width, minHeight, transform: `scale(${scale})`, transformOrigin: "top left", padding: `${pg.mt * PX_PER_CM}px ${pg.mr * PX_PER_CM}px ${pg.mb * PX_PER_CM}px ${pg.ml * PX_PER_CM}px`, fontSize: "16px", lineHeight: 1.3 }}
          data-testid="letter-paper">
          {draft && (
            <>
              <div className="absolute top-4 left-0 right-0 text-center text-[10px] font-bold text-red-700 px-10" data-testid="letter-draft-note">
                DRAF – Surat permohonan dari pemohon yang dihasilkan otomatis oleh sistem, belum ditandatangani. Bukan surat balasan atau persetujuan BHGK.
              </div>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
                <span className="text-[170px] font-black text-red-600/10 -rotate-[40deg] select-none" data-testid="letter-draft-watermark">DRAF</span>
              </div>
            </>
          )}
          <div className="relative">
            {doc.blocks.map((b, i) => (b.type === "p" ? <Para key={i} b={b} /> : <LetterTable key={i} b={b} />))}
          </div>
        </div>
      </div>
    </div>
  );
};
