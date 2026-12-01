export const PageHero = ({ eyebrow, title, desc }) => (
  <section className="bg-[#213468] text-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      {eyebrow && <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#FCB617]">{eyebrow}</p>}
      <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight" data-testid="page-title">{title}</h1>
      {desc && <p className="mt-3 text-white/75 max-w-2xl text-sm sm:text-base">{desc}</p>}
    </div>
  </section>
);
