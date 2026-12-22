import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Mail,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  UserCheck,
  UserX,
  AlertTriangle,
} from 'lucide-react';
import type {
  EmailLogEntry,
  PlatformConfig,
  SubscriptionPlan,
  SubscriptionPlanKey,
  SubscriptionStatus,
  SystemHealthReport,
} from '../../shared/types';
import { apiGet, apiPatch, apiPost } from '../../utils/api';
import { Panel, StatusIndicator } from '../ui/DesignSystem';

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => Promise<void> | void;
}

export function ConfirmModal({
  state,
  onClose,
}: {
  state: ConfirmDialogState | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!state) return null;

  const btnCls =
    state.tone === 'danger'
      ? 'bg-[#FF566E] text-white hover:bg-[#eb465d]'
      : state.tone === 'warning'
      ? 'bg-[#F5B942] text-[#070B14] hover:bg-[#e8ab30]'
      : 'syn-btn-primary';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="w-full max-w-md rounded-[18px] bg-[#0B1220] border border-[#00D9FF]/35 p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${state.tone === 'danger' ? 'text-[#FF566E]' : 'text-[#F5B942]'}`} />
          <div>
            <h3 id="confirm-modal-title" className="font-display text-base font-bold text-[#F1F6FF]">
              {state.title}
            </h3>
            <p className="text-xs text-[#91A4BD] mt-1.5 leading-relaxed">{state.description}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] border border-[#1B3656] text-xs font-medium text-[#91A4BD] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await state.onConfirm();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className={`px-4 py-2 rounded-[10px] text-xs font-semibold disabled:opacity-50 ${btnCls}`}
          >
            {busy ? 'Working…' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================== USERS MANAGEMENT TAB =========================== */

interface SafeOwnerUser {
  id: string;
  name: string;
  email: string;
  role: string;
  institutionName: string;
  authProvider: string;
  emailVerified: boolean;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export function OwnerUsersTab({
  notify,
  requestConfirm,
  onChanged,
}: {
  notify: (msg: string) => void;
  requestConfirm: (cfg: ConfirmDialogState) => void;
  onChanged: () => void;
}) {
  const [users, setUsers] = useState<SafeOwnerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  async function load() {
    setLoading(true);
    try {
      const res = await apiGet<{ users: SafeOwnerUser[] }>('/api/owner/users');
      setUsers(res.users);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchText = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.institutionName.toLowerCase().includes(q);
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchStatus = statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? u.active : !u.active);
    return matchText && matchRole && matchStatus;
  });

  const uniqueRoles = Array.from(new Set(users.map((u) => u.role))).sort();

  return (
    <div className="space-y-5">
      <Panel title="User Management" subtitle="Review registered accounts, verification status, and access state. Passwords are never visible.">
        <div className="flex flex-wrap items-center gap-2.5 mb-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#91A4BD] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or institution…"
              className="w-full pl-9 pr-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF] focus:border-[#00D9FF]/60 outline-none"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF]"
          >
            <option value="ALL">All Roles</option>
            {uniqueRoles.map((r) => (
              <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by account status"
            className="px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#1B3656] text-xs text-[#91A4BD] hover:text-[#00D9FF]">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#91A4BD]">Loading registered users…</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#91A4BD]">
            {users.length === 0 ? 'No user accounts have registered yet.' : 'No accounts match your current search filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto synvora-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1B3656] text-[#91A4BD]">
                <tr>
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">Role / Institution</th>
                  <th className="py-3 px-3">Auth / Verification</th>
                  <th className="py-3 px-3">Last Sign-In</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B3656]/60">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-[#0D1A2E]/60">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#F1F6FF]">{u.name}</div>
                      <div className="text-[11px] font-mono text-[#91A4BD]">{u.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-[11px] text-[#00D9FF]">{u.role.replace(/_/g, ' ')}</div>
                      <div className="text-[11px] text-[#91A4BD]">{u.institutionName}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="capitalize text-[#F1F6FF]">{u.authProvider}</div>
                      <div className={`text-[10px] font-mono ${u.emailVerified ? 'text-[#1EF0A8]' : 'text-[#F5B942]'}`}>
                        {u.emailVerified ? 'Email verified' : 'Pending verification'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#91A4BD]">
                      {u.lastLoginAt ? u.lastLoginAt.slice(0, 16).replace('T', ' ') : 'Never'}
                    </td>
                    <td className="py-3 px-3">
                      <StatusIndicator label={u.active ? 'Active' : 'Suspended'} tone={u.active ? 'green' : 'red'} dark />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {u.active ? (
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: `Suspend ${u.name}?`,
                              description: 'This will immediately sign out all active sessions for this user and block new logins until reactivated.',
                              confirmLabel: 'Suspend Account',
                              tone: 'warning',
                              onConfirm: async () => {
                                await apiPatch(`/api/owner/users/${u.id}/status`, { active: false });
                                notify(`Suspended ${u.email}.`);
                                await load();
                                onChanged();
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#F5B942] font-semibold hover:underline"
                        >
                          <UserX className="w-3.5 h-3.5" /> Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: `Reactivate ${u.name}?`,
                              description: 'This allows the user to sign back in to their assigned institutional workspace.',
                              confirmLabel: 'Reactivate Account',
                              tone: 'primary',
                              onConfirm: async () => {
                                await apiPatch(`/api/owner/users/${u.id}/status`, { active: true });
                                notify(`Reactivated ${u.email}.`);
                                await load();
                                onChanged();
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#1EF0A8] font-semibold hover:underline"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

/* =========================== SUBSCRIPTIONS TAB =========================== */

interface SubRecord {
  id: string;
  name: string;
  code: string;
  status: string;
  planId: SubscriptionPlanKey;
  subscriptionStatus: SubscriptionStatus;
  billingPeriod: 'monthly' | 'annual';
  monthlyPrice: number;
  startDate: string;
  expiresAt?: string;
}

export function OwnerSubscriptionsTab({
  notify,
  onChanged,
  currency = 'USD',
}: {
  notify: (msg: string) => void;
  onChanged: () => void;
  currency?: string;
}) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subs, setSubs] = useState<SubRecord[]>([]);
  const [summary, setSummary] = useState({ totalMRR: 0, activeCount: 0, trialCount: 0, pastDueCount: 0, cancelledCount: 0 });
  const [editing, setEditing] = useState<SubRecord | null>(null);
  const [form, setForm] = useState({
    planId: 'starter' as SubscriptionPlanKey,
    subscriptionStatus: 'active' as SubscriptionStatus,
    billingPeriod: 'monthly' as 'monthly' | 'annual',
    monthlyPrice: 49,
    expiresAt: '',
    note: '',
  });

  async function load() {
    const res = await apiGet<{ plans: SubscriptionPlan[]; subscriptions: SubRecord[]; summary: typeof summary }>('/api/owner/subscriptions');
    setPlans(res.plans);
    setSubs(res.subscriptions);
    setSummary(res.summary);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Active MRR', value: `${currency} ${summary.totalMRR.toLocaleString()}`, tone: '#1EF0A8' },
          { label: 'Active Plans', value: String(summary.activeCount), tone: '#00D9FF' },
          { label: 'Trials', value: String(summary.trialCount), tone: '#F5B942' },
          { label: 'Past Due / Grace', value: String(summary.pastDueCount), tone: '#FF566E' },
        ].map((card) => (
          <div key={card.label} className="hud-panel rounded-[14px] p-4">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#91A4BD]">{card.label}</div>
            <div className="font-display text-xl font-bold tabular-nums mt-1" style={{ color: card.tone }}>{card.value}</div>
          </div>
        ))}
      </div>

      <Panel title="Available Subscription Plans" subtitle="Reference tiers applied to institutions. Changes are recorded in each campus history and audit log.">
        <div className="grid md:grid-cols-3 gap-4">
          {plans.map((p) => (
            <div key={p.id} className="rounded-[14px] border border-[#1B3656] bg-[#070E1C] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#F1F6FF]">{p.name}</h3>
                <CreditCard className="w-4 h-4 text-[#00D9FF]" />
              </div>
              <p className="text-[11px] text-[#91A4BD] leading-relaxed">{p.description}</p>
              <div className="font-display text-2xl font-bold text-[#00D9FF] tabular-nums">
                {currency} {p.monthlyPrice} <span className="text-xs font-normal text-[#91A4BD]">/ mo</span>
              </div>
              <div className="text-[11px] text-[#91A4BD]">Up to {p.maxStudents.toLocaleString()} students · {p.maxStaff.toLocaleString()} staff</div>
              <ul className="space-y-1 pt-1 text-[11px] text-[#CBD8EB]">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3 text-[#1EF0A8] shrink-0" />{f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title={`Institution Subscriptions (${subs.length})`}>
        {subs.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#91A4BD]">No institutions are registered yet.</div>
        ) : (
          <div className="overflow-x-auto synvora-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1B3656] text-[#91A4BD]">
                <tr>
                  <th className="py-3 px-3">Institution</th>
                  <th className="py-3 px-3">Plan</th>
                  <th className="py-3 px-3">Price</th>
                  <th className="py-3 px-3">Renewal / Expiry</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B3656]/60">
                {subs.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#F1F6FF]">{s.name}</div>
                      <div className="text-[10px] font-mono text-[#00D9FF]">{s.code}</div>
                    </td>
                    <td className="py-3 px-3 capitalize text-[#F1F6FF]">{s.planId} ({s.billingPeriod})</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#1EF0A8]">{currency} {s.monthlyPrice.toLocaleString()}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#91A4BD]">{s.expiresAt ? s.expiresAt.slice(0, 10) : 'Not set'}</td>
                    <td className="py-3 px-3">
                      <StatusIndicator
                        label={s.subscriptionStatus.replace('_', ' ')}
                        tone={s.subscriptionStatus === 'active' ? 'green' : s.subscriptionStatus === 'trial' ? 'amber' : 'red'}
                        dark
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(s);
                          setForm({
                            planId: s.planId,
                            subscriptionStatus: s.subscriptionStatus,
                            billingPeriod: s.billingPeriod,
                            monthlyPrice: s.monthlyPrice,
                            expiresAt: s.expiresAt ? s.expiresAt.slice(0, 10) : '',
                            note: '',
                          });
                        }}
                        className="text-[#00D9FF] font-semibold hover:underline"
                      >
                        Manage Plan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75" role="dialog" aria-modal="true">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPatch(`/api/owner/institutions/${editing.id}/subscription`, {
                ...form,
                monthlyPrice: Number(form.monthlyPrice),
                expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
              });
              notify(`Updated subscription for ${editing.name}.`);
              setEditing(null);
              await load();
              onChanged();
            }}
            className="w-full max-w-md rounded-[18px] bg-[#0B1220] border border-[#00D9FF]/35 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-base font-bold text-[#F1F6FF]">Manage Subscription · {editing.name}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#91A4BD] mb-1">Plan</label>
                <select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value as SubscriptionPlanKey })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]">
                  <option value="starter">Starter</option>
                  <option value="growth">Growth</option>
                  <option value="enterprise">Enterprise</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="block text-[#91A4BD] mb-1">Status</label>
                <select value={form.subscriptionStatus} onChange={(e) => setForm({ ...form, subscriptionStatus: e.target.value as SubscriptionStatus })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]">
                  <option value="trial">Trial</option>
                  <option value="active">Active</option>
                  <option value="grace">Grace Period</option>
                  <option value="past_due">Past Due</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <div>
                <label className="block text-[#91A4BD] mb-1">Monthly Price ({currency})</label>
                <input type="number" min={0} required value={form.monthlyPrice} onChange={(e) => setForm({ ...form, monthlyPrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
              </div>
              <div>
                <label className="block text-[#91A4BD] mb-1">Expiry Date</label>
                <input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#91A4BD] mb-1">Change Note (recorded in history)</label>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Renewed annual contract" className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-[10px] border border-[#1B3656] text-xs text-[#91A4BD]">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* =========================== SYSTEM MONITORING TAB =========================== */

export function OwnerSystemHealthTab() {
  const [report, setReport] = useState<SystemHealthReport | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setReport(await apiGet<SystemHealthReport>('/api/owner/system-health'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Server className="w-5 h-5 text-[#00D9FF]" />
          <div>
            <h2 className="font-display text-base font-bold text-[#F1F6FF]">Live Service Checks</h2>
            <p className="text-xs text-[#91A4BD]">Every service below reflects its real server check — unconfigured integrations are marked Needs Setup.</p>
          </div>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#1B3656] bg-[#0A1426] text-xs text-[#F1F6FF] hover:border-[#00D9FF]/60">
          <RefreshCw className={`w-3.5 h-3.5 text-[#00D9FF] ${loading ? 'animate-spin' : ''}`} /> Re-check
        </button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="hud-panel rounded-[14px] p-4">
              <div className="text-[10px] font-mono uppercase text-[#91A4BD]">Overall Status</div>
              <div className="mt-1.5">
                <StatusIndicator
                  label={report.overall.replace('_', ' ')}
                  tone={report.overall === 'operational' ? 'green' : report.overall === 'degraded' ? 'red' : 'amber'}
                  dark
                />
              </div>
            </div>
            <div className="hud-panel rounded-[14px] p-4">
              <div className="text-[10px] font-mono uppercase text-[#91A4BD]">Server Uptime</div>
              <div className="font-display text-lg font-bold text-[#F1F6FF] tabular-nums mt-1">{Math.floor(report.uptimeSeconds / 60)}m {report.uptimeSeconds % 60}s</div>
            </div>
            <div className="hud-panel rounded-[14px] p-4">
              <div className="text-[10px] font-mono uppercase text-[#91A4BD]">Memory (RSS / Heap)</div>
              <div className="font-display text-lg font-bold text-[#00D9FF] tabular-nums mt-1">{report.memoryRssMb} / {report.heapUsedMb} MB</div>
            </div>
            <div className="hud-panel rounded-[14px] p-4">
              <div className="text-[10px] font-mono uppercase text-[#91A4BD]">Runtime</div>
              <div className="font-mono text-sm font-bold text-[#F1F6FF] mt-1">{report.nodeVersion}</div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {report.services.map((svc) => (
              <div key={svc.id} className="hud-panel rounded-[14px] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-sm text-[#F1F6FF]">{svc.name}</div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#91A4BD] mt-0.5">{svc.category}</div>
                  </div>
                  <StatusIndicator
                    label={svc.status.replace('_', ' ')}
                    tone={svc.status === 'operational' ? 'green' : svc.status === 'needs_setup' ? 'amber' : 'red'}
                    dark
                  />
                </div>
                <p className="text-xs text-[#CBD8EB] leading-relaxed">{svc.summary}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* =========================== EMAIL DELIVERY TAB =========================== */

export function OwnerEmailLogsTab({ notify }: { notify: (msg: string) => void }) {
  const [logs, setLogs] = useState<EmailLogEntry[]>([]);
  const [configured, setConfigured] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [sending, setSending] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    const res = await apiGet<{ logs: EmailLogEntry[]; configured: boolean }>('/api/owner/email-logs');
    setLogs(res.logs);
    setConfigured(res.configured);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5">
      <Panel title="Automated Email Delivery" subtitle="Real delivery status from the configured email provider. SYNVORA never fakes delivery confirmations.">
        <div className={`p-3.5 rounded-[12px] border text-xs mb-4 ${configured ? 'bg-[#1EF0A8]/10 border-[#1EF0A8]/35 text-[#7EE8BF]' : 'bg-[#F5B942]/10 border-[#F5B942]/35 text-[#F9D58F]'}`}>
          {configured
            ? 'Email provider is configured and ready to send branded SYNVORA welcome, verification, and security notifications.'
            : 'Email provider is not yet configured on this server. Set RESEND_API_KEY and EMAIL_FROM in environment secrets to enable live sending.'}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSending(true);
            setTestResult(null);
            try {
              const res = await apiPost<{ delivered: boolean; reason?: string }>('/api/owner/email/test', { to: testTo });
              setTestResult({ ok: res.delivered, text: res.delivered ? `Test email accepted by provider for ${testTo}.` : res.reason || 'Delivery skipped.' });
              if (res.delivered) notify('Test email accepted by provider.');
              await load();
            } catch (err) {
              setTestResult({ ok: false, text: err instanceof Error ? err.message : 'Test send failed.' });
              await load();
            } finally {
              setSending(false);
            }
          }}
          className="flex flex-wrap items-center gap-2.5"
        >
          <input
            type="email"
            required
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="Send a test email to address…"
            className="flex-1 min-w-[220px] px-3.5 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF]"
          />
          <button type="submit" disabled={sending} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">
            <Mail className="w-3.5 h-3.5" /> {sending ? 'Sending…' : 'Send Test Email'}
          </button>
        </form>
        {testResult && (
          <div className={`mt-3 text-xs flex items-center gap-2 ${testResult.ok ? 'text-[#1EF0A8]' : 'text-[#F5B942]'}`}>
            {testResult.ok ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
            <span>{testResult.text}</span>
          </div>
        )}
      </Panel>

      <Panel title={`Recent Email Log (${logs.length})`}>
        {logs.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#91A4BD]">No email events have been triggered yet.</div>
        ) : (
          <div className="overflow-x-auto synvora-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1B3656] text-[#91A4BD]">
                <tr>
                  <th className="py-3 px-3">Time</th>
                  <th className="py-3 px-3">Event</th>
                  <th className="py-3 px-3">Recipient</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B3656]/60">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#91A4BD] whitespace-nowrap">{l.createdAt.slice(0, 16).replace('T', ' ')}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#00D9FF]">{l.eventType.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 px-3 font-mono text-[#F1F6FF]">{l.to}</td>
                    <td className="py-2.5 px-3">
                      <StatusIndicator label={l.status.replace(/_/g, ' ')} tone={l.status === 'sent' ? 'green' : l.status === 'skipped_unconfigured' ? 'amber' : 'red'} dark />
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-[#91A4BD] max-w-xs truncate">{l.error || l.providerMessageId || 'Accepted'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

/* =========================== CATEGORIZED SETTINGS TAB =========================== */

export function OwnerSettingsPanel({
  config,
  onSaved,
  notify,
}: {
  config: PlatformConfig;
  onSaved: () => void;
  notify: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<PlatformConfig>(config);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  async function savePatch(patch: Partial<PlatformConfig>, label: string) {
    setSaving(true);
    try {
      await apiPatch('/api/owner/config', patch);
      notify(`${label} saved.`);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Panel title="General & Branding" subtitle="Platform identity details shown across emails and public pages.">
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[#91A4BD] mb-1">Platform Name</label>
            <input value={draft.platformName} onChange={(e) => setDraft({ ...draft, platformName: e.target.value })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Default Tagline</label>
            <input value={draft.platformTagline} onChange={(e) => setDraft({ ...draft, platformTagline: e.target.value })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#91A4BD] mb-1">Default Academic Year</label>
              <input value={draft.defaultAcademicYear} onChange={(e) => setDraft({ ...draft, defaultAcademicYear: e.target.value })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
            </div>
            <div>
              <label className="block text-[#91A4BD] mb-1">Support Email</label>
              <input type="email" value={draft.supportEmail} onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
            </div>
          </div>
          <button type="button" disabled={saving} onClick={() => savePatch({ platformName: draft.platformName, platformTagline: draft.platformTagline, defaultAcademicYear: draft.defaultAcademicYear, supportEmail: draft.supportEmail }, 'General & branding settings')} className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">
            Save General Settings
          </button>
        </div>
      </Panel>

      <Panel title="Authentication & Email Rules" subtitle="Control account onboarding and verification policies. API keys stay server-side only.">
        <div className="space-y-3 text-xs">
          {[
            { key: 'allowPublicRegistration' as const, label: 'Allow public institution registrations', desc: 'When disabled, new institutions cannot submit onboarding forms.' },
            { key: 'requireEmailVerification' as const, label: 'Require email verification before login', desc: 'Password accounts must confirm their email link prior to workspace access.' },
            { key: 'sendWelcomeEmails' as const, label: 'Send welcome emails automatically', desc: 'Triggered once per verified account when an email provider is configured.' },
          ].map((item) => (
            <label key={item.key} className="flex items-start gap-3 p-2.5 rounded-[10px] bg-[#070E1C] border border-[#1B3656] cursor-pointer">
              <input
                type="checkbox"
                checked={draft[item.key]}
                onChange={(e) => {
                  const next = e.target.checked;
                  setDraft({ ...draft, [item.key]: next });
                  savePatch({ [item.key]: next }, item.label);
                }}
                className="accent-[#00D9FF] mt-0.5"
              />
              <span>
                <span className="font-semibold text-[#F1F6FF] block">{item.label}</span>
                <span className="text-[11px] text-[#91A4BD]">{item.desc}</span>
              </span>
            </label>
          ))}
        </div>
      </Panel>

      <Panel title="Security & Backup Retention" subtitle="Rate limits, automated containment, and backup snapshot history depth.">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#91A4BD] mb-1">Max Requests / Min (per IP)</label>
              <input type="number" min={30} max={5000} value={draft.maxRequestsPerMinute} onChange={(e) => setDraft({ ...draft, maxRequestsPerMinute: Number(e.target.value) })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
            </div>
            <div>
              <label className="block text-[#91A4BD] mb-1">Backup Snapshots Retained</label>
              <input type="number" min={5} max={100} value={draft.backupRetentionCount} onChange={(e) => setDraft({ ...draft, backupRetentionCount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
            </div>
          </div>
          <label className="flex items-start gap-3 p-2.5 rounded-[10px] bg-[#070E1C] border border-[#1B3656] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoQuarantineEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                setDraft({ ...draft, autoQuarantineEnabled: next });
                savePatch({ autoQuarantineEnabled: next }, 'Automatic quarantine');
              }}
              className="accent-[#00D9FF] mt-0.5"
            />
            <span>
              <span className="font-semibold text-[#F1F6FF] block">Automatic suspicious request quarantine</span>
              <span className="text-[11px] text-[#91A4BD]">Records flagged probes automatically in Seven-Circle Security.</span>
            </span>
          </label>
          <button type="button" disabled={saving} onClick={() => savePatch({ maxRequestsPerMinute: Number(draft.maxRequestsPerMinute), backupRetentionCount: Number(draft.backupRetentionCount) }, 'Security & retention settings')} className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">
            Save Security Settings
          </button>
        </div>
      </Panel>

      <Panel title="Billing, Notifications & Maintenance" subtitle="Configure currency defaults, renewal grace windows, and maintenance notices.">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#91A4BD] mb-1">Default Currency</label>
              <select value={draft.defaultCurrency} onChange={(e) => setDraft({ ...draft, defaultCurrency: e.target.value })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]">
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </div>
            <div>
              <label className="block text-[#91A4BD] mb-1">Grace Period (days)</label>
              <input type="number" min={0} max={60} value={draft.gracePeriodDays} onChange={(e) => setDraft({ ...draft, gracePeriodDays: Number(e.target.value) })} className="w-full px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-[#F1F6FF]" />
            </div>
          </div>
          <label className="flex items-start gap-3 p-2.5 rounded-[10px] bg-[#070E1C] border border-[#1B3656] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.maintenanceMode}
              onChange={(e) => {
                const next = e.target.checked;
                setDraft({ ...draft, maintenanceMode: next });
                savePatch({ maintenanceMode: next }, 'Maintenance mode');
              }}
              className="accent-[#F5B942] mt-0.5"
            />
            <span>
              <span className="font-semibold text-[#F1F6FF] block">Maintenance Mode</span>
              <span className="text-[11px] text-[#91A4BD]">Marks the platform as undergoing scheduled maintenance.</span>
            </span>
          </label>
          <button type="button" disabled={saving} onClick={() => savePatch({ defaultCurrency: draft.defaultCurrency, gracePeriodDays: Number(draft.gracePeriodDays), maintenanceMessage: draft.maintenanceMessage }, 'Billing & maintenance settings')} className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">
            Save Billing Settings
          </button>
        </div>
      </Panel>
    </div>
  );
}
