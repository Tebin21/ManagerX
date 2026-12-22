import { doc, getFirebaseFirestore, setDoc } from '@/lib/firebase';
import { useAuthStore } from '@/store/authStore';
import { useBotStore } from '@/store/botStore';
import { useBusinessStore } from '@/store/businessStore';
import { useCustomerStore } from '@/store/customerStore';
import { useDebtStore } from '@/store/debtStore';
import { useInventoryStore } from '@/store/inventoryStore';
import { useMcpStore, type McpSyncStats } from '@/store/mcpStore';
import { usePurchaseStore } from '@/store/purchaseStore';
import { useSalesStore } from '@/store/salesStore';
import { useSettingsStore } from '@/store/settingsStore';

export const MCP_ENDPOINT_BASE = 'https://www.froshiar.store/api/mcp';

export function buildMcpUrl(token: string): string {
  return `${MCP_ENDPOINT_BASE}?token=${encodeURIComponent(token)}`;
}

export async function syncMcpSnapshotToCloud(): Promise<{
  ok: boolean;
  stats?: McpSyncStats;
  error?: string;
}> {
  try {
    const mcp = useMcpStore.getState();
    const token = mcp.ensureToken();
    const user = useAuthStore.getState().user;
    const businessName = useBusinessStore.getState().name || 'Froshiar Store';
    const settings = useSettingsStore.getState();
    const botConnections = useBotStore.getState().connections;

    // Ensure stores are loaded if empty
    const invState = useInventoryStore.getState();
    const salesState = useSalesStore.getState();
    const purState = usePurchaseStore.getState();
    const debtState = useDebtStore.getState();
    const custState = useCustomerStore.getState();

    const products = (invState.products || []).slice(0, 250).map((p: any) => ({
      id: p.id,
      name: p.name,
      barcode: p.barcode || '',
      category: p.categoryName || p.category || '',
      price: Number(p.sellingPrice ?? p.selling_price ?? 0),
      cost: Number(p.costPrice ?? p.cost_price ?? 0),
      stock: Number(p.quantity ?? p.stock ?? 0),
      minStock: Number(p.minStock ?? p.min_stock ?? 5),
    }));

    const sales = (salesState.sales || []).slice(0, 100).map((s: any) => ({
      id: s.id,
      invoiceNumber: s.invoiceNumber || s.invoice_number || '',
      total: Number(s.totalAmount ?? s.total_amount ?? 0),
      discount: Number(s.discount ?? 0),
      paymentMethod: s.paymentMethod || s.payment_method || 'cash',
      customerName: s.customerName || s.customer_name || '',
      date: s.createdAt || s.created_at || '',
    }));

    const purchases = (purState.purchases || []).slice(0, 100).map((p: any) => ({
      id: p.id,
      invoiceNumber: p.invoiceNumber || p.invoice_number || '',
      total: Number(p.totalAmount ?? p.total_amount ?? 0),
      supplierName: p.supplierName || p.supplier_name || '',
      date: p.createdAt || p.created_at || '',
    }));

    const debts = [
      ...(debtState.salesDebts || []).slice(0, 60).map((d: any) => ({
        kind: 'customer',
        name: d.customerName || d.customer_name || '',
        total: Number(d.totalAmount ?? d.total_amount ?? 0),
        paid: Number(d.paidAmount ?? d.paid_amount ?? 0),
        remaining: Number(d.remainingAmount ?? d.remaining_amount ?? 0),
      })),
      ...(debtState.purchaseDebts || []).slice(0, 60).map((d: any) => ({
        kind: 'supplier',
        name: d.supplierName || d.supplier_name || '',
        total: Number(d.totalAmount ?? d.total_amount ?? 0),
        paid: Number(d.paidAmount ?? d.paid_amount ?? 0),
        remaining: Number(d.remainingAmount ?? d.remaining_amount ?? 0),
      })),
    ];

    const customers = (custState.customers || []).slice(0, 120).map((c: any) => ({
      id: c.id,
      name: c.name,
      phone: c.phone || '',
      totalDebt: Number(c.totalDebt ?? 0),
    }));

    const socialPages: Array<{
      platform: 'instagram' | 'facebook';
      pageId: string;
      pageName: string;
      igUserId?: string;
      igUsername?: string;
      accessToken: string;
    }> = [];

    for (const pg of botConnections?.instagram?.pages || []) {
      if (pg.active && pg.accessToken && pg.igAccount?.id) {
        socialPages.push({
          platform: 'instagram',
          pageId: pg.id,
          pageName: pg.name,
          igUserId: pg.igAccount.id,
          igUsername: pg.igAccount.username,
          accessToken: pg.accessToken,
        });
      }
    }
    for (const pg of botConnections?.facebook?.pages || []) {
      if (pg.active && pg.accessToken) {
        socialPages.push({
          platform: 'facebook',
          pageId: pg.id,
          pageName: pg.name,
          accessToken: pg.accessToken,
        });
      }
    }

    const totalSalesRevenue = (salesState.sales || []).reduce(
      (sum: number, s: any) => sum + Number(s.totalAmount ?? s.total_amount ?? 0),
      0,
    );
    const totalPurchasesAmount = (purState.purchases || []).reduce(
      (sum: number, p: any) => sum + Number(p.totalAmount ?? p.total_amount ?? 0),
      0,
    );
    const customerReceivables = (debtState.salesDebts || []).reduce(
      (sum: number, d: any) => sum + Number(d.remainingAmount ?? d.remaining_amount ?? 0),
      0,
    );
    const supplierPayables = (debtState.purchaseDebts || []).reduce(
      (sum: number, d: any) => sum + Number(d.remainingAmount ?? d.remaining_amount ?? 0),
      0,
    );
    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;

    const nowIso = new Date().toISOString();
    const db = getFirebaseFirestore();
    await setDoc(
      doc(db, 'mcp_connections', token),
      {
        uid: user?.id || '',
        email: user?.email || '',
        businessName,
        enabled: mcp.enabled,
        allowWrite: mcp.allowWrite,
        socialPages,
        updatedAt: nowIso,
        snapshot: {
          syncedAt: nowIso,
          businessName,
          currency: settings.baseCurrency || 'IQD',
          exchangeRate: settings.exchangeRate || 1500,
          summary: {
            totalProducts: (invState.products || []).length,
            lowStockCount,
            totalSalesCount: (salesState.sales || []).length,
            totalSalesRevenue,
            totalPurchasesCount: (purState.purchases || []).length,
            totalPurchasesAmount,
            customerReceivables,
            supplierPayables,
            totalCustomers: (custState.customers || []).length,
          },
          products,
          sales,
          purchases,
          debts,
          customers,
        },
      },
      { merge: true },
    );

    const stats: McpSyncStats = {
      products: products.length,
      sales: sales.length,
      debts: debts.length,
      pages: socialPages.length,
    };
    mcp.setSyncMeta(nowIso, stats);
    return { ok: true, stats };
  } catch (e: unknown) {
    return { ok: false, error: e instanceof Error ? e.message : 'MCP sync failed' };
  }
}
