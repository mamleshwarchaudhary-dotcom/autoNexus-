import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, AlertCircle, CreditCard, Gift, FileText, LogOut } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatMoneyFromInr, formatExactMoney } from '../lib/currencies.ts';
import type { AuthUser } from '../types.ts';

interface AdminDashboardProps {
  user: AuthUser;
  currency: string;
  onLogout: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, currency, onLogout }) => {
  const [tab, setTab] = useState<'dealers' | 'users' | 'payments' | 'referrals' | 'complaints' | 'audit'>('dealers');
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [rewardInput, setRewardInput] = useState('2500');

  const load = () => {
    apiRequest('/api/admin/overview')
      .then((res) => {
        setData(res);
        const refSetting = res.settings?.find((s: any) => s.key === 'referral_reward_inr');
        if (refSetting?.value?.amountInr) setRewardInput(String(refSetting.value.amountInr));
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const reviewDealer = async (id: number, status: 'approved' | 'rejected' | 'suspended') => {
    await apiRequest(`/api/admin/dealers/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, notes: `Reviewed by ${user.fullName}` }),
    });
    setMsg(`Dealership #${id} marked ${status}. Action logged.`);
    load();
  };

  const toggleUserStatus = async (id: number, nextStatus: 'active' | 'suspended') => {
    await apiRequest(`/api/admin/users/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: nextStatus }),
    });
    setMsg(`User #${id} status changed to ${nextStatus}.`);
    load();
  };

  const updateReferralReward = async () => {
    await apiRequest('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ key: 'referral_reward_inr', value: { amountInr: Number(rewardInput), enabled: true } }),
    });
    setMsg('Referral reward configuration updated.');
    load();
  };

  const kpis = data?.kpis;

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#526072]">Platform Administration{user.isDemo ? ' · Demonstration Account' : ''}</p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0d1520]">Admin Control Console</h1>
        </div>
        <button type="button" onClick={onLogout} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium">
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">{msg}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Total Users', kpis?.totalUsers ?? 0],
          ['Pending Dealer Reviews', kpis?.pendingDealers ?? 0],
          ['Verified Dealerships', kpis?.verifiedDealers ?? 0],
          ['Total Listings', kpis?.totalListings ?? 0],
          ['Sponsored Listings', kpis?.sponsoredListings ?? 0],
          ['Open Complaints', kpis?.openComplaints ?? 0],
          ['Total Dealerships', kpis?.totalDealers ?? 0],
          ['Payments Volume', formatMoneyFromInr(kpis?.paymentsVolumeInr ?? 0, currency)],
        ].map(([label, val]) => (
          <div key={label as string} className="surface-card rounded-xl p-4">
            <p className="text-xs text-[#526072]">{label}</p>
            <p className="font-mono tabular-nums text-xl font-bold text-[#0d1520] mt-1">{val}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#eef0f3] rounded-xl overflow-x-auto max-w-fit text-xs font-medium">
        {[
          { id: 'dealers', label: 'Dealer Verification', icon: ShieldCheck },
          { id: 'users', label: 'Users', icon: Users },
          { id: 'payments', label: 'Payments', icon: CreditCard },
          { id: 'referrals', label: 'Referrals', icon: Gift },
          { id: 'complaints', label: 'Complaints', icon: AlertCircle },
          { id: 'audit', label: 'Audit Logs', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'dealers' && (
        <div className="space-y-4">
          {(data?.dealers || []).map((d: any) => (
            <div key={d.id} className="surface-card rounded-xl p-5 flex flex-col md:flex-row justify-between gap-4">
              <div className="space-y-1 text-sm">
                <p className="font-display font-bold text-base text-[#0d1520]">
                  {d.companyName} <span className="text-xs font-normal text-[#526072]">· {d.city}, {d.state}</span>
                </p>
                <p className="text-xs text-[#526072]">
                  Owner: {d.ownerName} · GSTIN: <span className="font-mono">{d.gstin}</span> ({d.gstinFormatValid ? 'format valid' : 'invalid'})
                </p>
                <p className="text-xs text-[#526072]">Status: <strong className="text-[#0d1520]">{d.verificationStatus}</strong> · Documents: {d.documents?.map((doc: any) => doc.fileName).join(', ') || 'None uploaded'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" onClick={() => reviewDealer(d.id, 'approved')} className="px-3 py-1.5 rounded-lg bg-[#1e5eff] text-white text-xs font-semibold hover:bg-[#1449d6]">Approve</button>
                <button type="button" onClick={() => reviewDealer(d.id, 'rejected')} className="px-3 py-1.5 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium text-red-600">Reject</button>
                <button type="button" onClick={() => reviewDealer(d.id, 'suspended')} className="px-3 py-1.5 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium text-[#526072]">Suspend</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="surface-card rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[600px]">
            <thead>
              <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                <th className="p-3.5">Name</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {(data?.users || []).map((u: any) => (
                <tr key={u.id}>
                  <td className="p-3.5 font-medium">{u.fullName}</td>
                  <td className="p-3.5 text-xs text-[#526072]">{u.email}</td>
                  <td className="p-3.5 text-xs">{u.role}</td>
                  <td className="p-3.5 text-xs">{u.status}</td>
                  <td className="p-3.5 text-right">
                    {u.id !== user.id && (
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u.id, u.status === 'suspended' ? 'active' : 'suspended')}
                        className="text-xs font-medium text-[#1e5eff] hover:underline"
                      >
                        {u.status === 'suspended' ? 'Restore' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="surface-card rounded-xl p-6 overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[560px]">
            <thead>
              <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3">Purpose</th>
                <th className="py-2 pr-3">Mode</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {(data?.payments || []).map((p: any) => (
                <tr key={p.id}>
                  <td className="py-3 pr-3 font-mono text-xs">{p.referenceId}</td>
                  <td className="py-3 pr-3 text-xs">{p.purpose}</td>
                  <td className="py-3 pr-3 text-xs text-[#526072]">{p.gatewayMode}</td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">{formatExactMoney(p.amountInr, currency)}</td>
                  <td className="py-3 text-right text-xs">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'referrals' && (
        <div className="surface-card rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-[#526072] mb-1">Reward Amount (INR)</label>
              <input type="number" value={rewardInput} onChange={(e) => setRewardInput(e.target.value)} className="border border-[#e2e6ec] rounded-lg px-3 py-2 text-sm font-mono w-40" />
            </div>
            <button type="button" onClick={updateReferralReward} className="px-4 py-2 rounded-lg bg-[#0d1520] text-white text-xs font-semibold">
              Save Reward Setting
            </button>
          </div>
          {(data?.referrals?.length ?? 0) === 0 ? (
            <p className="text-sm text-[#526072]">No referrals awaiting review.</p>
          ) : (
            <div className="divide-y divide-[#eef0f3] text-sm">
              {data.referrals.map((r: any) => (
                <div key={r.id} className="py-3 flex justify-between items-center">
                  <span className="font-mono text-xs">{r.codeUsed} · {formatExactMoney(r.rewardAmountInr, currency)} · {r.status}</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => apiRequest(`/api/admin/referrals/${r.id}/status`, { method: 'POST', body: JSON.stringify({ status: 'rewarded' }) }).then(load)} className="text-xs text-[#1e5eff]">Approve Reward</button>
                    <button type="button" onClick={() => apiRequest(`/api/admin/referrals/${r.id}/status`, { method: 'POST', body: JSON.stringify({ status: 'flagged' }) }).then(load)} className="text-xs text-red-600">Flag</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'complaints' && (
        <div className="surface-card rounded-xl p-6 space-y-3">
          {(data?.complaints?.length ?? 0) === 0 ? (
            <p className="text-sm text-[#526072]">No customer complaints logged.</p>
          ) : (
            data.complaints.map((c: any) => (
              <div key={c.id} className="border border-[#e2e6ec] rounded-lg p-4 flex justify-between gap-4 text-sm">
                <div>
                  <p className="font-semibold text-[#0d1520]">{c.subject}</p>
                  <p className="text-xs text-[#526072] mt-0.5">{c.description}</p>
                </div>
                <select
                  value={c.status}
                  onChange={(e) => apiRequest(`/api/admin/complaints/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) }).then(load)}
                  className="border border-[#e2e6ec] rounded px-2 py-1 text-xs h-fit bg-white"
                >
                  <option value="open">open</option>
                  <option value="reviewing">reviewing</option>
                  <option value="resolved">resolved</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="surface-card rounded-xl p-6 overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[560px]">
            <thead>
              <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Admin</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f3]">
              {(data?.auditLogs || []).map((log: any) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-3 text-xs font-mono text-[#526072] tabular-nums">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="py-2.5 pr-3 text-xs">{log.adminName}</td>
                  <td className="py-2.5 pr-3 text-xs font-medium">{log.action}</td>
                  <td className="py-2.5 text-xs font-mono text-[#526072]">{log.targetType} #{log.targetId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
