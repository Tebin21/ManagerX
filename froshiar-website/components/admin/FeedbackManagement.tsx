'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MessageSquare,
  RefreshCw,
  Search,
  Star,
  CheckCircle2,
  Trash2,
  Lightbulb,
  Bug,
  Heart,
  MessageCircle,
  Smartphone,
  Mail,
  Building2,
} from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc } from 'firebase/firestore';
import { getClientFirestore } from '@/lib/firebase';

export interface UserFeedbackItem {
  id: string;
  category: 'suggestion' | 'bug' | 'praise' | 'general';
  rating?: number;
  subject?: string;
  message: string;
  screenshotUrl?: string;
  userEmail?: string;
  userName?: string;
  userId?: string;
  businessName?: string;
  platform?: string;
  appVersion?: string;
  language?: string;
  status?: 'new' | 'reviewed' | 'resolved';
  createdAt?: string;
}

interface Props {
  isDarkMode: boolean;
  language: string;
}

export default function FeedbackManagement({ isDarkMode, language }: Props) {
  const isKu = language === 'ku';
  const [items, setItems] = useState<UserFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'suggestion' | 'bug' | 'praise' | 'general'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'reviewed' | 'resolved'>('all');
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const loadFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const db = getClientFirestore();
      if (!db) return;
      const snap = await getDocs(query(collection(db, 'user_feedbacks'), orderBy('createdAt', 'desc'))).catch(
        async () => getDocs(collection(db, 'user_feedbacks')),
      );
      const list: UserFeedbackItem[] = [];
      snap.forEach((d) => {
        const data = d.data() as UserFeedbackItem;
        list.push({ ...data, id: d.id });
      });
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleUpdateStatus = async (id: string, nextStatus: 'new' | 'reviewed' | 'resolved') => {
    const db = getClientFirestore();
    if (!db) return;
    await updateDoc(doc(db, 'user_feedbacks', id), { status: nextStatus });
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status: nextStatus } : it)));
  };

  const handleDelete = async (id: string) => {
    const db = getClientFirestore();
    if (!db) return;
    await deleteDoc(doc(db, 'user_feedbacks', id));
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
      const st = it.status || 'new';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        (it.message || '').toLowerCase().includes(q) ||
        (it.subject || '').toLowerCase().includes(q) ||
        (it.userEmail || '').toLowerCase().includes(q) ||
        (it.userName || '').toLowerCase().includes(q) ||
        (it.businessName || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = items.length;
    const unread = items.filter((i) => !i.status || i.status === 'new').length;
    const resolved = items.filter((i) => i.status === 'resolved').length;
    const rated = items.filter((i) => typeof i.rating === 'number' && i.rating > 0);
    const avgRating =
      rated.length > 0
        ? (rated.reduce((sum, i) => sum + (i.rating || 0), 0) / rated.length).toFixed(1)
        : '—';
    return { total, unread, resolved, avgRating };
  }, [items]);

  const cardCls = isDarkMode
    ? 'bg-[#111827] border-slate-800 text-white'
    : 'bg-white border-slate-200 text-slate-900';

  const catBadge = (cat: UserFeedbackItem['category']) => {
    if (cat === 'suggestion') {
      return {
        label: isKu ? 'پێشنیار' : 'Suggestion',
        cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
        Icon: Lightbulb,
      };
    }
    if (cat === 'bug') {
      return {
        label: isKu ? 'کێشە / هەڵە' : 'Bug',
        cls: 'bg-red-500/15 text-red-400 border-red-500/30',
        Icon: Bug,
      };
    }
    if (cat === 'praise') {
      return {
        label: isKu ? 'دەستخۆشی' : 'Praise',
        cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        Icon: Heart,
      };
    }
    return {
      label: isKu ? 'گشتی' : 'General',
      cls: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      Icon: MessageCircle,
    };
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold">
              {isKu ? 'فیدباک و پێشنیارەکانی بەکارهێنەران' : 'User Feedback & Suggestions'}
            </h2>
            <p className="text-xs text-slate-400">
              {isKu
                ? 'هەموو پێشنیار و ڕاوبۆچوونە نێردراوەکان لە ئەپەوە بە شێوەی ڕاستەوخۆ'
                : 'Live feedback and feature suggestions sent from the Froshiar mobile app'}
            </p>
          </div>
        </div>

        <button
          onClick={loadFeedbacks}
          disabled={loading}
          className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
            isDarkMode
              ? 'bg-slate-900 border-slate-700 hover:border-blue-500 text-slate-200'
              : 'bg-white border-slate-200 hover:border-blue-500 text-slate-700'
          }`}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{isKu ? 'نوێکردنەوە' : 'Refresh'}</span>
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`p-4 rounded-2xl border ${cardCls}`}>
          <div className="text-xs text-slate-400">{isKu ? 'کۆی فیدباکەکان' : 'Total Feedback'}</div>
          <div className="text-2xl font-black mt-1">{stats.total}</div>
        </div>
        <div className={`p-4 rounded-2xl border ${cardCls}`}>
          <div className="text-xs text-slate-400">{isKu ? 'نوێ / نەخوێندراوە' : 'New / Unread'}</div>
          <div className="text-2xl font-black mt-1 text-amber-400">{stats.unread}</div>
        </div>
        <div className={`p-4 rounded-2xl border ${cardCls}`}>
          <div className="text-xs text-slate-400">{isKu ? 'چارەسەرکراو' : 'Resolved'}</div>
          <div className="text-2xl font-black mt-1 text-emerald-400">{stats.resolved}</div>
        </div>
        <div className={`p-4 rounded-2xl border ${cardCls}`}>
          <div className="text-xs text-slate-400">{isKu ? 'تێکڕای هەڵسەنگاندن' : 'Avg Rating'}</div>
          <div className="text-2xl font-black mt-1 text-yellow-400 flex items-center gap-1.5">
            <span>{stats.avgRating}</span>
            <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className={`p-4 rounded-2xl border space-y-3 ${cardCls}`}>
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isKu ? 'گەڕان بەپێی ناو، ئیمەیڵ، یان دەقی پێشنیار...' : 'Search by user, email, or message...'}
              className={`w-full ps-10 pe-4 py-2.5 rounded-xl border text-sm outline-none ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(['all', 'suggestion', 'bug', 'praise', 'general'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  categoryFilter === cat
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : isDarkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {cat === 'all'
                  ? isKu ? 'هەموو جۆرەکان' : 'All Types'
                  : cat === 'suggestion'
                  ? isKu ? 'پێشنیار' : 'Suggestion'
                  : cat === 'bug'
                  ? isKu ? 'کێشە' : 'Bug'
                  : cat === 'praise'
                  ? isKu ? 'دەستخۆشی' : 'Praise'
                  : isKu ? 'گشتی' : 'General'}
              </button>
            ))}

            {(['all', 'new', 'resolved'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  statusFilter === st
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : isDarkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {st === 'all'
                  ? isKu ? 'هەموو دۆخەکان' : 'All Status'
                  : st === 'new'
                  ? isKu ? 'نوێ' : 'New'
                  : isKu ? 'چارەسەرکراو' : 'Resolved'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Feedback List */}
      {loading && items.length === 0 ? (
        <div className={`p-10 rounded-2xl border text-center text-sm text-slate-400 ${cardCls}`}>
          {isKu ? 'بارکردن...' : 'Loading feedbacks...'}
        </div>
      ) : filtered.length === 0 ? (
        <div className={`p-10 rounded-2xl border text-center text-sm text-slate-400 ${cardCls}`}>
          {isKu ? 'هیچ فیدباکێک نەدۆزرایەوە.' : 'No feedback found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const badge = catBadge(item.category);
            const BadgeIcon = badge.Icon;
            const status = item.status || 'new';
            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${cardCls}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-full border text-xs font-bold flex items-center gap-1.5 ${badge.cls}`}>
                        <BadgeIcon className="w-3.5 h-3.5" />
                        {badge.label}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                          status === 'resolved'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                        }`}
                      >
                        {status === 'resolved' ? (isKu ? 'چارەسەرکرا ✓' : 'Resolved ✓') : isKu ? 'نوێ' : 'New'}
                      </span>
                    </div>

                    {typeof item.rating === 'number' && item.rating > 0 && (
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= (item.rating || 0)
                                ? 'fill-yellow-400 text-yellow-400'
                                : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {item.subject ? (
                    <h3 className="text-sm font-extrabold">{item.subject}</h3>
                  ) : null}

                  <p className="text-sm leading-relaxed whitespace-pre-wrap opacity-90">
                    {item.message}
                  </p>

                  {item.screenshotUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewImg(item.screenshotUrl || null)}
                      className="block group relative rounded-xl overflow-hidden border border-slate-700/60 max-w-[220px] cursor-pointer"
                    >
                      <img
                        src={item.screenshotUrl}
                        alt="Feedback screenshot"
                        className="w-full max-h-40 object-cover group-hover:opacity-90 transition"
                      />
                      <span className="absolute bottom-1.5 end-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                        {isKu ? 'گەورەکردن' : 'Zoom'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex flex-wrap items-center gap-3">
                    {item.userEmail && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" />
                        {item.userEmail}
                      </span>
                    )}
                    {item.businessName && (
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        {item.businessName}
                      </span>
                    )}
                    {item.platform && (
                      <span className="flex items-center gap-1">
                        <Smartphone className="w-3.5 h-3.5" />
                        {item.platform} {item.appVersion ? `v${item.appVersion}` : ''}
                      </span>
                    )}
                    {item.createdAt && (
                      <span>{new Date(item.createdAt).toLocaleString()}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {status !== 'resolved' && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'resolved')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isKu ? 'چارەسەرکرا' : 'Resolve'}</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 cursor-pointer"
                      title={isKu ? 'سڕینەوە' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={previewImg}
            alt="Full screenshot"
            className="max-w-full max-h-[90vh] rounded-2xl shadow-2xl border border-slate-700"
          />
        </div>
      )}
    </div>
  );
}
