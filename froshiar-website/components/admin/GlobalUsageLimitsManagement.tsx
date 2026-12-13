'use client';

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Infinity as InfinityIcon,
  Save,
  RotateCcw,
  CheckCircle2,
  Package,
  Boxes,
  ShoppingCart,
  Printer,
  FileText,
  BellOff,
  Loader2,
  AlertCircle,
  Plus,
  Minus,
} from 'lucide-react';
import { getClientFirestore } from '@/lib/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

type LimitValue = number | 'unlimited';

interface GlobalUsageLimitsDoc {
  enabled: boolean;
  maxItems: LimitValue;
  maxQuantity: LimitValue;
  maxSales: LimitValue;
  maxInvoices: LimitValue;
  maxQuotations: LimitValue;
  updatedAt?: string;
  updatedBy?: string;
}

const DEFAULT_LIMITS: GlobalUsageLimitsDoc = {
  enabled: true,
  maxItems: 20,
  maxQuantity: 30,
  maxSales: 15,
  maxInvoices: 40,
  maxQuotations: 5,
};

interface Props {
  isDarkMode: boolean;
  language: 'ku' | 'en';
}

type LimitKey = 'maxItems' | 'maxQuantity' | 'maxSales' | 'maxInvoices' | 'maxQuotations';

export default function GlobalUsageLimitsManagement({ isDarkMode, language }: Props) {
  const isKu = language === 'ku';

  const [form, setForm] = useState<GlobalUsageLimitsDoc>(DEFAULT_LIMITS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const db = getClientFirestore();
    if (!db) {
      setIsLoading(false);
      return;
    }

    const docRef = doc(db, 'app_config', 'global_usage_limits');
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        setIsLoading(false);
        if (snap.exists()) {
          const data = snap.data() as Partial<GlobalUsageLimitsDoc>;
          setForm({
            enabled: data.enabled !== false,
            maxItems: data.maxItems === 'unlimited' || typeof data.maxItems === 'number' ? data.maxItems : DEFAULT_LIMITS.maxItems,
            maxQuantity: data.maxQuantity === 'unlimited' || typeof data.maxQuantity === 'number' ? data.maxQuantity : DEFAULT_LIMITS.maxQuantity,
            maxSales: data.maxSales === 'unlimited' || typeof data.maxSales === 'number' ? data.maxSales : DEFAULT_LIMITS.maxSales,
            maxInvoices: data.maxInvoices === 'unlimited' || typeof data.maxInvoices === 'number' ? data.maxInvoices : DEFAULT_LIMITS.maxInvoices,
            maxQuotations: data.maxQuotations === 'unlimited' || typeof data.maxQuotations === 'number' ? data.maxQuotations : DEFAULT_LIMITS.maxQuotations,
            updatedAt: data.updatedAt,
            updatedBy: data.updatedBy,
          });
          if (data.updatedAt) setSavedAt(data.updatedAt);
        }
      },
      (err) => {
        console.error('[GlobalUsageLimits] Firestore read error:', err);
        setIsLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const updateField = (key: LimitKey, value: LimitValue) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatusMsg(null);
  };

  const adjustNumber = (key: LimitKey, delta: number) => {
    setForm((prev) => {
      const cur = prev[key];
      const base = typeof cur === 'number' ? cur : DEFAULT_LIMITS[key] as number;
      return { ...prev, [key]: Math.max(0, base + delta) };
    });
    setStatusMsg(null);
  };

  const applyPreset = (preset: 'default' | 'expanded' | 'unlimited') => {
    setStatusMsg(null);
    if (preset === 'default') {
      setForm((prev) => ({ ...prev, ...DEFAULT_LIMITS, enabled: true }));
    } else if (preset === 'expanded') {
      setForm((prev) => ({
        ...prev,
        enabled: true,
        maxItems: 100,
        maxQuantity: 300,
        maxSales: 100,
        maxInvoices: 200,
        maxQuotations: 30,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        enabled: true,
        maxItems: 'unlimited',
        maxQuantity: 'unlimited',
        maxSales: 'unlimited',
        maxInvoices: 'unlimited',
        maxQuotations: 'unlimited',
      }));
    }
  };

  const handleSave = async () => {
    const db = getClientFirestore();
    if (!db) {
      setStatusMsg({
        type: 'error',
        text: isKu ? 'پەیوەندیی Firebase بەردەست نییە.' : 'Firebase connection is unavailable.',
      });
      return;
    }

    setIsSaving(true);
    setStatusMsg(null);
    try {
      const nowIso = new Date().toISOString();
      const payload: GlobalUsageLimitsDoc = {
        enabled: form.enabled,
        maxItems: form.maxItems,
        maxQuantity: form.maxQuantity,
        maxSales: form.maxSales,
        maxInvoices: form.maxInvoices,
        maxQuotations: form.maxQuotations,
        updatedAt: nowIso,
        updatedBy: 'Admin Panel',
      };
      await setDoc(doc(db, 'app_config', 'global_usage_limits'), payload, { merge: true });
      setSavedAt(nowIso);
      setStatusMsg({
        type: 'success',
        text: isKu
          ? 'سنوورە گشتییەکان بۆ هەمووان پاشەکەوت کران (بە بێ ناردنی نۆتیفیکەیشن).'
          : 'Global usage limits saved for all users (without sending notifications).',
      });
    } catch (err) {
      console.error('[GlobalUsageLimits] Save failed:', err);
      setStatusMsg({
        type: 'error',
        text: isKu ? 'نەتوانرا پاشەکەوت بکرێت، تکایە دووبارە هەوڵ بدەوە.' : 'Failed to save global limits.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const fields: Array<{
    key: LimitKey;
    labelKu: string;
    labelEn: string;
    descKu: string;
    descEn: string;
    defaultVal: number;
    step: number;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      key: 'maxItems',
      labelKu: 'زۆرترین ژمارەی کاڵا (ئایتم)',
      labelEn: 'Max Products (Items)',
      descKu: 'ژمارەی بەرهەمە جیاوازەکانی ناو کۆگا',
      descEn: 'Distinct active products in inventory',
      defaultVal: 20,
      step: 5,
      icon: <Package className="w-5 h-5" />,
      accent: 'text-amber-500 bg-amber-500/15',
    },
    {
      key: 'maxQuantity',
      labelKu: 'زۆرترین کۆی بڕ (Quantity)',
      labelEn: 'Max Stock Quantity',
      descKu: 'کۆی گشتیی دانەکان لە ناو کۆگادا',
      descEn: 'Total stock units across all products',
      defaultVal: 30,
      step: 10,
      icon: <Boxes className="w-5 h-5" />,
      accent: 'text-blue-500 bg-blue-500/15',
    },
    {
      key: 'maxSales',
      labelKu: 'زۆرترین ژمارەی فرۆشتن',
      labelEn: 'Max Sales Transactions',
      descKu: 'ژمارەی پسوولەکانی فرۆشتن',
      descEn: 'Total allowed sales invoices',
      defaultVal: 15,
      step: 5,
      icon: <ShoppingCart className="w-5 h-5" />,
      accent: 'text-emerald-500 bg-emerald-500/15',
    },
    {
      key: 'maxInvoices',
      labelKu: 'زۆرترین چاپ و PDFـی وەسڵ',
      labelEn: 'Max Invoice Prints / PDFs',
      descKu: 'چاپکردن و شەیرکردنی پسوولە و ڕاپۆرتەکان',
      descEn: 'Printable & shareable invoice/report PDFs',
      defaultVal: 40,
      step: 10,
      icon: <Printer className="w-5 h-5" />,
      accent: 'text-purple-500 bg-purple-500/15',
    },
    {
      key: 'maxQuotations',
      labelKu: 'زۆرترین عەرزی نرخ (Quotations)',
      labelEn: 'Max Quotations',
      descKu: 'ژمارەی وەسڵی عەرزی نرخەکان',
      descEn: 'Maximum quotation documents',
      defaultVal: 5,
      step: 5,
      icon: <FileText className="w-5 h-5" />,
      accent: 'text-cyan-500 bg-cyan-500/15',
    },
  ];

  const cardBg = isDarkMode
    ? 'bg-[#12192A] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  const subCardBg = isDarkMode
    ? 'bg-[#0D1322] border-slate-800'
    : 'bg-slate-50 border-slate-200';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Card */}
      <div className={`p-4 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-sm ${cardBg}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 shadow-md shadow-emerald-500/20 shrink-0">
              <Sliders className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-black tracking-tight">
                  {isKu ? 'کۆنترۆڵی گشتی سنووری بەکارهێنان (بۆ هەمووان - ALL)' : 'Global Usage Limits Control (ALL Users)'}
                </h2>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-extrabold border border-emerald-500/30">
                  ALL
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {isKu
                  ? 'سنووری بەکارهێنانی گشتی بۆ هەموو بەکارهێنەران (بە بێ لایسێنس یان سنووری تایبەت) ڕاستەوخۆ ڕێک بخە.'
                  : 'Directly configure default usage limits applied to all users without an active license or individual override.'}
              </p>
            </div>
          </div>

          {/* Master Toggle */}
          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className={`px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold transition flex items-center gap-2.5 cursor-pointer self-start lg:self-auto ${
              form.enabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                : isDarkMode
                ? 'bg-slate-800/80 border-slate-700 text-slate-400'
                : 'bg-slate-100 border-slate-300 text-slate-500'
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${form.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
            <span>
              {form.enabled
                ? (isKu ? 'کۆنترۆڵی گشتی: چالاکە' : 'Global Override: Active')
                : (isKu ? 'کۆنترۆڵی گشتی: ناچالاکە (سنووری ناوخۆیی)' : 'Global Override: Off (Built-in Defaults)')}
            </span>
          </button>
        </div>

        {/* Silent Mode Info Banner */}
        <div
          className={`mt-4 p-3 sm:p-3.5 rounded-2xl border flex items-center gap-3 text-xs ${
            isDarkMode
              ? 'bg-sky-950/30 border-sky-500/30 text-sky-200'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <BellOff className="w-4 h-4 text-sky-500 shrink-0" />
          <span>
            {isKu
              ? 'ئەم گۆڕانکارییانە بە تەواوی بێدەنگن و هیچ نۆتیفیکەیشنێک بۆ هیچ بەکارهێنەرێک نانێردرێت. کەسانی خاوەن لایسێنس یان سنووری تایبەت کارێکی تێناکات.'
              : 'Changes apply silently in real time without sending any notifications to users. Users with paid licenses or individual overrides keep their own limits.'}
          </span>
        </div>

        {/* Quick Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 me-1">
            {isKu ? 'ئامادەکراوە خێراکان:' : 'Quick Presets:'}
          </span>
          <button
            type="button"
            onClick={() => applyPreset('default')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
              isDarkMode
                ? 'bg-slate-800/70 border-slate-700 hover:border-slate-500 text-slate-200'
                : 'bg-slate-100 border-slate-300 hover:border-slate-400 text-slate-800'
            }`}
          >
            {isKu ? 'ستاندارد (20 / 30 / 15 / 40 / 5)' : 'Standard (20 / 30 / 15 / 40 / 5)'}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('expanded')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
              isDarkMode
                ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-400 text-amber-300'
                : 'bg-amber-50 border-amber-300 hover:border-amber-400 text-amber-800'
            }`}
          >
            {isKu ? 'فراوانکراو (100 / 300 / 100 / 200 / 30)' : 'Expanded (100 / 300 / 100 / 200 / 30)'}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('unlimited')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              isDarkMode
                ? 'bg-emerald-500/15 border-emerald-500/30 hover:border-emerald-400 text-emerald-300'
                : 'bg-emerald-50 border-emerald-300 hover:border-emerald-400 text-emerald-800'
            }`}
          >
            <InfinityIcon className="w-3.5 h-3.5" />
            <span>{isKu ? 'بێ سنوور بۆ هەمووان' : 'Unlimited for All'}</span>
          </button>
        </div>
      </div>

      {/* Limits Grid */}
      {isLoading ? (
        <div className={`p-12 rounded-3xl border flex items-center justify-center gap-3 ${cardBg}`}>
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          <span className="text-sm text-slate-400">
            {isKu ? 'بارکردنی ڕێکخستنەکان...' : 'Loading global limits...'}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {fields.map((f) => {
            const val = form[f.key];
            const isUnlimited = val === 'unlimited';
            const numVal = typeof val === 'number' ? val : f.defaultVal;

            return (
              <div
                key={f.key}
                className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border shadow-sm flex flex-col justify-between gap-4 transition ${
                  !form.enabled ? 'opacity-60' : ''
                } ${cardBg}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${f.accent}`}>
                      {f.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">
                        {isKu ? f.labelKu : f.labelEn}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {isKu ? f.descKu : f.descEn}
                      </div>
                    </div>
                  </div>

                  {/* Unlimited Toggle */}
                  <button
                    type="button"
                    onClick={() => updateField(f.key, isUnlimited ? f.defaultVal : 'unlimited')}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition flex items-center gap-1 shrink-0 cursor-pointer ${
                      isUnlimited
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                        : isDarkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-emerald-500/40'
                        : 'bg-slate-100 border-slate-300 text-slate-700 hover:border-emerald-500/50'
                    }`}
                  >
                    <InfinityIcon className="w-3.5 h-3.5" />
                    <span>{isKu ? 'بێ سنوور' : 'Unlimited'}</span>
                  </button>
                </div>

                {/* Numeric Controls */}
                <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${subCardBg}`}>
                  {isUnlimited ? (
                    <div className="w-full py-1.5 flex items-center justify-center gap-2 text-emerald-500 font-black text-sm">
                      <InfinityIcon className="w-5 h-5" />
                      <span>{isKu ? 'بێ سنوور بۆ هەموو بەکارهێنەران' : 'Unlimited for All Users'}</span>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => adjustNumber(f.key, -f.step)}
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                          isDarkMode
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                            : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                        }`}
                        title={`-${f.step}`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <input
                        type="number"
                        min={0}
                        value={numVal}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          updateField(f.key, Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
                        }}
                        className={`w-28 text-center text-lg font-black font-mono rounded-xl py-1.5 border outline-none ${
                          isDarkMode
                            ? 'bg-[#12192A] border-slate-700 text-white focus:border-emerald-500'
                            : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                        }`}
                      />

                      <button
                        type="button"
                        onClick={() => adjustNumber(f.key, f.step)}
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                          isDarkMode
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                            : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                        }`}
                        title={`+${f.step}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{isKu ? `بنەڕەتی ئەپ: ${f.defaultVal}` : `Built-in default: ${f.defaultVal}`}</span>
                  <span className="font-mono font-bold text-slate-500">
                    {isUnlimited ? '∞' : numVal}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Save & Status Footer */}
      <div className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
        <div className="space-y-1">
          {statusMsg ? (
            <div
              className={`flex items-center gap-2 text-xs sm:text-sm font-bold ${
                statusMsg.type === 'success' ? 'text-emerald-500' : 'text-red-500'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              {savedAt
                ? `${isKu ? 'دوایین نوێکردنەوە:' : 'Last saved:'} ${new Date(savedAt).toLocaleString()}`
                : isKu
                ? 'هێشتا گۆڕانکاری گشتی پاشەکەوت نەکراوە.'
                : 'No global override saved yet.'}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => applyPreset('default')}
            disabled={isSaving}
            className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              isDarkMode
                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                : 'bg-slate-100 border-slate-300 text-slate-700 hover:border-slate-400'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isKu ? 'گەڕاندنەوە بۆ بنەڕەت' : 'Reset Defaults'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isKu ? 'پاشەکەوتکردن بۆ هەمووان' : 'Save for All Users'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
