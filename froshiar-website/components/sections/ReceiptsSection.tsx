import { Printer, FileText, Smartphone, CheckCircle2, Sparkles } from "lucide-react";
import { useLocale } from "next-intl";
import { Container } from "@/components/ui/Container";

export function ReceiptsSection() {
  const locale = useLocale();
  const isKu = locale === "ckb";

  const sizes = [
    {
      icon: Smartphone,
      badge: "58mm",
      title: isKu ? "وەسڵی بچووک (Mobile POS)" : "Mobile POS (58mm)",
      desc: isKu
        ? "گونجاو بۆ پرینتەری بلوتوسی گەڕۆک، دابەشکەران و مەندووبەکان."
        : "Compact thermal receipt ideal for portable Bluetooth printers and field reps.",
    },
    {
      icon: Printer,
      badge: "80mm",
      title: isKu ? "وەسڵی ستاندارد (Desktop POS)" : "Desktop POS (80mm)",
      desc: isKu
        ? "قەبارەی ستانداردی کاشێری مارکێت، مۆڵ و فرۆشگاکان بە چاپکردنی خێرا."
        : "Standard cashier receipt width for retail counters, markets, and boutiques.",
    },
    {
      icon: FileText,
      badge: "A4 Sheet",
      title: isKu ? "پەڕەی فەرمی (21 × 29.7 cm)" : "Official A4 Invoice",
      desc: isKu
        ? "فاتورە و کەشف حسابی فەرمی بە PDF بۆ کۆمپانیا و مامەڵە گەورەکان."
        : "Full formal A4 invoice & PDF statement layout for wholesale and corporate clients.",
    },
  ];

  const docTypes = isKu
    ? [
        "وەسڵی فرۆشتن (Sales)",
        "وەسڵی کڕین (Purchases)",
        "ڕاپۆرتی کۆگا (Inventory)",
        "نرخنامە / پێشنیاری نرخ (Quotations)",
        "وەسڵ و کەشف حسابی قەرز (Debts)",
      ]
    : [
        "Sales Invoices",
        "Purchase Bills",
        "Inventory Reports",
        "Price Quotations",
        "Debt Statements",
      ];

  return (
    <section id="receipts" className="relative py-20 sm:py-28 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[320px] bg-amber-400/[0.04] dark:bg-amber-400/[0.03] rounded-full blur-3xl pointer-events-none"
      />

      <Container className="relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gold-400/30 bg-gold-500/10 dark:bg-gold-500/[0.08] backdrop-blur-xl text-xs sm:text-sm font-bold text-amber-600 dark:text-gold-300">
            <Sparkles size={14} className="text-amber-500 dark:text-gold-400" />
            <span>{isKu ? "٣ قەبارە و ٥ جۆر وەسڵ" : "3 Paper Sizes & 5 Document Types"}</span>
          </div>

          <h2 className="mt-5 text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-ink dark:text-white leading-[1.25]">
            {isKu ? "وەسڵ و فاتورەی پڕۆفیشناڵ بۆ هەموو کارێک" : "Professional Receipts & Invoices for Every Workflow"}
          </h2>

          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {isKu
              ? "لۆگۆ، ناونیشان و ژمارەی فرۆشگاکەت بخەرە سەر وەسڵەکان و ڕاستەوخۆ بە بلوتوس/وایفای پرینتیان بکە یان بە PDF بینێرە."
              : "Customize receipts with your store logo, address, and phone — print via Bluetooth/WiFi or share cleanly as PDF."}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto">
          {sizes.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.badge}
                className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-xl shadow-sm hover:border-amber-400/50 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                    <Icon size={22} />
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                    {item.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-ink dark:text-white">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 max-w-4xl mx-auto p-5 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#111827]/70 backdrop-blur-xl">
          <div className="text-center text-sm font-extrabold text-ink dark:text-white mb-4">
            {isKu ? "پشتگیریی تەواو بۆ ئەم ٥ جۆرە بەڵگەنامەیە:" : "Supported Across 5 Document Modules:"}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {docTypes.map((docLabel) => (
              <span
                key={docLabel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
              >
                <CheckCircle2 size={15} className="shrink-0" />
                <span>{docLabel}</span>
              </span>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
