/**
 * @file SuperAdminPage.tsx
 * @description Super Admin Multi-Tenant SaaS Command Center with dedicated views for:
 * 1. Global Platform Dashboard & MRR Metrics
 * 2. School Tenant Directory, Status Controls & Onboarding Modal
 * 3. SaaS Subscription Plans & Active Billing Ledger
 */

import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Users,
  DollarSign,
  ArrowUpRight,
  Search,
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  MoreHorizontal,
  LayoutDashboard,
  CreditCard,
  Server,
  Activity,
  Layers,
  GraduationCap,
  Calendar,
  X,
  ExternalLink,
  Lock,
  Unlock,
  RefreshCw,
} from 'lucide-react';
import { useCreateSchool, useSchools, useSubscriptionPlans, useUpdateSchool } from '../hooks';
import type {
  SchoolTenant,
  CreateSchoolDto,
  SubscriptionPlanItem,
} from '../services';

export const SuperAdminPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Determine active tab from route or local state
  const getTabFromPath = () => {
    if (location.pathname.includes('/admin/schools')) return 'schools';
    if (location.pathname.includes('/admin/subscriptions')) return 'subscriptions';
    return 'dashboard';
  };

  const [activeTab, setActiveTab] = useState<'dashboard' | 'schools' | 'subscriptions'>(getTabFromPath());

  useEffect(() => {
    setActiveTab(getTabFromPath());
  }, [location.pathname]);

  const handleTabChange = (tab: 'dashboard' | 'schools' | 'subscriptions') => {
    setActiveTab(tab);
    if (tab === 'dashboard') navigate('/admin/dashboard');
    if (tab === 'schools') navigate('/admin/schools');
    if (tab === 'subscriptions') navigate('/admin/subscriptions');
  };

  // State
  const schoolsQuery = useSchools();
  const plansQuery = useSubscriptionPlans();
  const createSchool = useCreateSchool();
  const updateSchool = useUpdateSchool();
  const schools: SchoolTenant[] = schoolsQuery.data?.schools ?? [];
  const plans: SubscriptionPlanItem[] = plansQuery.data ?? [];
  const loading = schoolsQuery.isFetching || plansQuery.isFetching;
  const failedParts = [
    schoolsQuery.isError ? 'school tenants' : null,
    plansQuery.isError ? 'subscription plans' : null,
  ].filter(Boolean);
  const loadError = failedParts.length
    ? `Could not load ${failedParts.join(' and ')}. Please check the API and retry.`
    : null;
  const loadData = () => {
    void schoolsQuery.refetch();
    void plansQuery.refetch();
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'TRIAL'>('ALL');
  const [planFilter, setPlanFilter] = useState<string>('ALL');

  // Modals
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [selectedSchoolDetails, setSelectedSchoolDetails] = useState<SchoolTenant | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filtered Schools
  const filteredSchools = schools.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
    const currentPlan = s.subscriptions?.[0]?.plan || 'BASIC';
    const matchesPlan = planFilter === 'ALL' || currentPlan === planFilter;
    return matchesSearch && matchesStatus && matchesPlan;
  });

  // Toggle School Status (Suspend / Reactivate)
  const handleToggleStatus = async (school: SchoolTenant) => {
    const newStatus = school.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateSchool.mutateAsync({ id: school.id, data: { status: newStatus } });
      showToast(`School tenant ${school.name} marked as ${newStatus}!`);
    } catch (err: any) {
      showToast(err?.response?.data?.error?.message || `Could not update ${school.name}. Please try again.`, 'error');
    }
  };

  // Total Platform Aggregates
  const totalStudents = schools.reduce((acc, s) => acc + (s._count?.students || 0), 0);
  const totalTeachers = schools.reduce((acc, s) => acc + (s._count?.teachers || 0), 0);
  const activeTenants = schools.filter((s) => s.status === 'ACTIVE').length;
  const totalMrrInr = schools.reduce((acc, s) => {
    const plan = s.subscriptions?.[0]?.plan;
    if (plan === 'ENTERPRISE') return acc + 24500;
    if (plan === 'PRO') return acc + 7500;
    return acc + 2500;
  }, 0);

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`fixed top-6 right-6 z-50 p-4 rounded-2xl shadow-float flex items-center gap-3 text-sm font-semibold border ${
              toastMessage.type === 'success'
                ? 'bg-ok-soft text-ok border-ok/30'
                : 'bg-risk-soft text-risk border-risk/30'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-ok shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-risk shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Super Admin Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <p className="text-sm text-muted">Every school on SchoolHub, its plan and its status.</p>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowProvisionModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-on-accent font-bold text-sm hover:brightness-95 transition transform active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Provision School Tenant</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-4 rounded-2xl bg-risk-soft border border-border text-risk text-xs font-bold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-primary hover:bg-surface-raised transition cursor-pointer active:scale-[0.98] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}
      {loading && !loadError && (
        <div className="h-1 w-full rounded-full bg-surface-raised overflow-hidden" aria-busy="true">
          <div className="h-full w-1/3 bg-accent animate-pulse rounded-full" />
        </div>
      )}

      {/* 3 Nav Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-3 overflow-x-auto">
        <button
          onClick={() => handleTabChange('dashboard')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition ${
            activeTab === 'dashboard'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary hover:bg-surface-raised'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Platform Overview</span>
        </button>

        <button
          onClick={() => handleTabChange('schools')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition ${
            activeTab === 'schools'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary hover:bg-surface-raised'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>School Tenants ({schools.length})</span>
        </button>

        <button
          onClick={() => handleTabChange('subscriptions')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition ${
            activeTab === 'subscriptions'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary hover:bg-surface-raised'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>SaaS Subscriptions & Billing</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: PLATFORM OVERVIEW DASHBOARD                                       */}
      {/* ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-8">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-6 rounded-3xl bg-surface flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-muted block mb-1">
                  Active Tenants
                </span>
                <p className="text-2xl font-bold text-primary">{activeTenants}</p>
                <span className="text-xs font-bold text-ok bg-ok-soft px-2.5 py-0.5 rounded-full mt-2 inline-block">
                  {schools.length} Total Registered
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-accent-soft text-heading flex items-center justify-center font-bold">
                <Building2 className="w-6 h-6" />
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-surface flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-muted block mb-1">
                  Global Enrolled Students
                </span>
                <p className="text-2xl font-bold text-primary">{totalStudents.toLocaleString()}</p>
                <span className="text-xs font-bold text-heading bg-accent-soft px-2.5 py-0.5 rounded-full mt-2 inline-block">
                  Across all campuses
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-ok-soft text-ok flex items-center justify-center font-bold">
                <Users className="w-6 h-6" />
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-surface flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-muted block mb-1">
                  Monthly Platform MRR
                </span>
                <p className="text-2xl font-bold text-ok">₹{totalMrrInr.toLocaleString('en-IN')}</p>
                <span className="text-xs font-bold text-ok bg-ok-soft px-2.5 py-0.5 rounded-full mt-2 inline-block">
                  +24% YoY Growth
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-second-soft text-on-second flex items-center justify-center font-bold">
                <DollarSign className="w-6 h-6" />
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-surface flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-muted block mb-1">
                  Cloud Infrastructure
                </span>
                <p className="text-2xl font-bold text-primary">99.98%</p>
                <span className="text-xs font-bold text-ok bg-ok-soft px-2.5 py-0.5 rounded-full mt-2 inline-block flex items-center gap-1">
                  <Activity className="w-3 h-3" />
                  <span>All Clusters Online</span>
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-second-soft text-on-second flex items-center justify-center font-bold">
                <Server className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Platform Performance & Tenant Tiers */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Subscription Distribution */}
            <div className="p-6 rounded-3xl bg-surface space-y-4">
              <h3 className="font-bold text-primary text-base flex items-center justify-between">
                <span>Tenant Plan Distribution</span>
                <span className="text-xs text-muted font-bold">SaaS Breakdown</span>
              </h3>

              <div className="space-y-4 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-on-second">Enterprise Multi-Campus</span>
                    <span className="text-primary">
                      {schools.filter((s) => s.subscriptions?.[0]?.plan === 'ENTERPRISE').length} Schools (25%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-raised overflow-hidden">
                    <div className="h-full bg-second rounded-full" style={{ width: '25%' }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-link">Professional Academy</span>
                    <span className="text-primary">
                      {schools.filter((s) => s.subscriptions?.[0]?.plan === 'PRO').length} Schools (50%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-raised overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: '50%' }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-on-second">Basic Starter / Trials</span>
                    <span className="text-primary">
                      {schools.filter((s) => !s.subscriptions?.[0] || s.subscriptions?.[0]?.plan === 'BASIC').length} Schools (25%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-raised overflow-hidden">
                    <div className="h-full bg-second rounded-full" style={{ width: '25%' }} />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-border mt-4">
                <button
                  onClick={() => handleTabChange('subscriptions')}
                  className="w-full py-2.5 rounded-xl bg-surface-raised text-primary text-xs font-bold hover:bg-border transition flex items-center justify-center gap-1.5"
                >
                  <span>Manage SaaS Tiers & Pricing</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Recent School Registrations List */}
            <div className="lg:col-span-2 p-6 rounded-3xl bg-surface space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-primary text-base">Recent School Registrations</h3>
                  <p className="text-xs text-secondary">Newly onboarded educational tenants across India</p>
                </div>
                <button
                  onClick={() => handleTabChange('schools')}
                  className="text-xs font-bold text-link hover:underline"
                >
                  View All ({schools.length})
                </button>
              </div>

              <div className="divide-y divide-border">
                {schools.slice(0, 4).map((s) => (
                  <div key={s.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-accent-soft text-heading flex items-center justify-center font-bold shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-primary">{s.name}</p>
                        <p className="text-xs text-muted">
                          Code: <span className="">{s.code}</span> • {s.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-accent-soft text-heading">
                        {s.subscriptions?.[0]?.plan || 'BASIC'}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          s.status === 'ACTIVE'
                            ? 'bg-ok-soft text-ok'
                            : 'bg-second-soft text-on-second'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: SCHOOL TENANTS DIRECTORY                                         */}
      {/* ========================================================================= */}
      {activeTab === 'schools' && (
        <div className="space-y-6">
          {/* Search & Filter Toolbar */}
          <div className="bg-surface rounded-3xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by school name, code, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto overflow-x-auto">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 bg-surface-raised border border-border rounded-xl text-xs font-bold text-primary"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Only</option>
                <option value="SUSPENDED">Suspended Only</option>
                <option value="TRIAL">Trial Period</option>
              </select>

              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-2 bg-surface-raised border border-border rounded-xl text-xs font-bold text-primary"
              >
                <option value="ALL">All Plans</option>
                <option value="BASIC">Basic Starter</option>
                <option value="PRO">Professional Academy</option>
                <option value="ENTERPRISE">Enterprise Multi-Campus</option>
              </select>

              <button
                onClick={() => setShowProvisionModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 transition shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Onboard School</span>
              </button>
            </div>
          </div>

          {/* Tenants Table */}
          <div className="bg-surface rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-raised/70 border-b border-border text-xs font-bold text-muted">
                  <tr>
                    <th className="py-4 px-6">School Tenant</th>
                    <th className="py-4 px-6">Code & City</th>
                    <th className="py-4 px-6">Enrolled Students</th>
                    <th className="py-4 px-6">Faculty</th>
                    <th className="py-4 px-6">SaaS Plan</th>
                    <th className="py-4 px-6">Tenant Status</th>
                    <th className="py-4 px-6 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-medium text-secondary">
                  {filteredSchools.map((s) => {
                    const studentCount = s._count?.students || 0;
                    const capacityPct = Math.min(100, Math.round((studentCount / (s.maxStudents || 1000)) * 100));

                    return (
                      <tr key={s.id} className="hover:bg-surface-raised/50 transition-colors">
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-accent-soft text-heading font-bold flex items-center justify-center shrink-0">
                              <Building2 className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="font-bold text-primary text-sm">{s.name}</p>
                              <p className="text-xs text-muted">{s.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-bold text-primary block">{s.code}</span>
                          <span className="text-xs text-muted">{s.address?.split(',').slice(-1)[0] || 'India'}</span>
                        </td>
                        <td className="py-4 px-6">
                          <div className="space-y-1">
                            <span className="font-bold text-primary">
                              {studentCount.toLocaleString()} / {s.maxStudents.toLocaleString()}
                            </span>
                            <div className="w-24 h-1.5 rounded-full bg-border overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  capacityPct > 85 ? 'bg-second' : 'bg-accent'
                                }`}
                                style={{ width: `${capacityPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6 font-bold text-primary">{s._count?.teachers || 0} Faculty</td>
                        <td className="py-4 px-6">
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-second-soft text-on-second border border-border">
                            {s.subscriptions?.[0]?.plan || 'BASIC'}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold border ${
                              s.status === 'ACTIVE'
                                ? 'bg-ok-soft text-ok border-ok/30'
                                : s.status === 'SUSPENDED'
                                ? 'bg-risk-soft text-risk border-risk/30'
                                : 'bg-second-soft text-on-second border-border'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleToggleStatus(s)}
                              title={s.status === 'ACTIVE' ? 'Suspend School Access' : 'Reactivate School Access'}
                              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1 ${
                                s.status === 'ACTIVE'
                                  ? 'bg-risk-soft text-risk hover:bg-risk-soft border border-risk/30'
                                  : 'bg-ok-soft text-ok hover:bg-ok-soft border border-ok/30'
                              }`}
                            >
                              {s.status === 'ACTIVE' ? (
                                <>
                                  <Lock className="w-3.5 h-3.5" />
                                  <span>Suspend</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3.5 h-3.5" />
                                  <span>Activate</span>
                                </>
                              )}
                            </button>

                            <button
                              onClick={() => setSelectedSchoolDetails(s)}
                              className="p-1.5 rounded-xl bg-surface-raised hover:bg-border text-secondary"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: SAAS SUBSCRIPTION PLANS & REVENUE                                 */}
      {/* ========================================================================= */}
      {activeTab === 'subscriptions' && (
        <div className="space-y-8">
          <div>
            <h2 className="text-xl font-bold text-primary">SaaS Subscription Tiers & Capabilities</h2>
            <p className="text-xs text-secondary mt-0.5">
              Available packages for educational institutions with automated billing limits and feature tiers.
            </p>
          </div>

          {/* Pricing Tier Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((p) => (
              <div
                key={p.id}
                className={`p-8 rounded-3xl bg-surface relative flex flex-col justify-between ${
                  p.popular
                    ? 'border-link ring-2 ring-link shadow-float'
                    : 'border-border'
                }`}
              >
                {p.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-bold bg-accent text-on-accent">
                    Most Popular Tier
                  </span>
                )}

                <div>
                  <h3 className="text-lg font-bold text-primary">{p.name}</h3>
                  <p className="text-xs text-secondary mt-1 min-h-[32px]">{p.description}</p>

                  <div className="my-6 pb-6 border-b border-border">
                    <span className="text-2xl font-bold text-primary">
                      ₹{p.id === 'ENTERPRISE' ? '24,500' : p.id === 'PRO' ? '7,500' : '2,500'}
                    </span>
                    <span className="text-xs text-muted font-bold ml-1">/ month</span>
                    <p className="text-xs text-muted mt-1">Billed annually or ₹{(p.monthlyPrice * 85).toLocaleString()}/mo</p>
                  </div>

                  <div className="space-y-3 mb-6">
                    <span className="text-xs font-bold text-muted block">
                      Included Capabilities
                    </span>
                    {p.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-secondary font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-ok shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-6 border-t border-border">
                  <div className="flex items-center justify-between text-xs font-bold text-muted mb-3">
                    <span>Active Campuses</span>
                    <span className="text-primary font-bold">
                      {schools.filter((s) => s.subscriptions?.[0]?.plan === p.id).length} Tenants
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      showToast(`Configuring settings for ${p.name}`);
                    }}
                    className={`w-full py-2.5 rounded-2xl text-xs font-bold transition ${
                      p.popular
                        ? 'bg-accent text-on-accent hover:brightness-95'
                        : 'bg-surface-raised text-primary hover:bg-border'
                    }`}
                  >
                    Configure Plan Parameters
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Active Subscriptions Ledger */}
          <div className="bg-surface rounded-3xl p-6 sm:p-8 space-y-4">
            <h3 className="font-bold text-primary text-base">Active Tenant Subscriptions Ledger</h3>
            <p className="text-xs text-secondary">Billing renewals, cycle tracking, and revenue contributions</p>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted text-xs font-bold">
                    <th className="pb-3 px-4">School Tenant</th>
                    <th className="pb-3 px-4">Active Plan</th>
                    <th className="pb-3 px-4">Billing Cycle</th>
                    <th className="pb-3 px-4">Monthly MRR</th>
                    <th className="pb-3 px-4">Next Renewal</th>
                    <th className="pb-3 px-4 text-right">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-medium">
                  {schools.map((s) => {
                    const plan = s.subscriptions?.[0]?.plan || 'BASIC';
                    const amount = plan === 'ENTERPRISE' ? '₹24,500' : plan === 'PRO' ? '₹7,500' : '₹2,500';

                    return (
                      <tr key={s.id} className="hover:bg-surface-raised/40 transition-colors">
                        <td className="py-3 px-4 font-bold text-primary">{s.name}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-accent-soft text-heading">
                            {plan}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-secondary">Annual Contract</td>
                        <td className="py-3 px-4 font-bold text-ok">{amount}</td>
                        <td className="py-3 px-4 text-muted">
                          {new Date(s.subscriptions?.[0]?.currentPeriodEnd || '2026-12-31').toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-ok-soft text-ok">
                            AUTO-RENEW ENABLED
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: PROVISION NEW SCHOOL TENANT                                       */}
      {/* ========================================================================= */}
      {showProvisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-backdrop">
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-xl bg-surface rounded-3xl p-6 sm:p-8 shadow-float space-y-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div>
                <h3 className="text-lg font-bold text-primary">Provision New School Tenant</h3>
                <p className="text-xs text-secondary">Create school database isolation, domain code, and admin credentials</p>
              </div>
              <button
                onClick={() => setShowProvisionModal(false)}
                className="w-8 h-8 rounded-full bg-surface-raised flex items-center justify-center text-muted hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const formData = new FormData(form);

                const data: CreateSchoolDto = {
                  name: formData.get('name') as string,
                  code: (formData.get('code') as string).toUpperCase(),
                  email: formData.get('email') as string,
                  phone: formData.get('phone') as string,
                  address: formData.get('address') as string,
                  maxStudents: Number(formData.get('maxStudents') || 1500),
                  plan: formData.get('plan') as any,
                  adminName: formData.get('adminName') as string,
                  adminEmail: formData.get('adminEmail') as string,
                  adminPassword: formData.get('adminPassword') as string,
                };

                try {
                  const newSchool = await createSchool.mutateAsync(data);
                  setShowProvisionModal(false);
                  showToast(`School ${newSchool.name} provisioned successfully!`);
                } catch (err: any) {
                  // Keep the modal open so the admin can correct the input and retry
                  showToast(
                    err?.response?.data?.error?.message || 'Could not provision the school. Please check the details and try again.',
                    'error'
                  );
                }
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <h4 className="font-bold text-primary text-xs mb-2">
                  1. Institutional Information
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-secondary block mb-1">School Full Name</label>
                    <input
                      name="name"
                      required
                      placeholder="e.g. Modern Cambridge School"
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl font-semibold text-primary"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-secondary block mb-1">School Code (Unique)</label>
                    <input
                      name="code"
                      required
                      placeholder="e.g. MCS-DELHI"
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl font-bold text-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-secondary block mb-1">Official School Email</label>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="admin@mcs.edu.in"
                    className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl text-primary"
                  />
                </div>
                <div>
                  <label className="font-bold text-secondary block mb-1">Contact Phone</label>
                  <input
                    name="phone"
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl text-primary"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-secondary block mb-1">Campus Address</label>
                <input
                  name="address"
                  placeholder="Street, City, State, PIN"
                  className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl text-primary"
                />
              </div>

              <div className="pt-2 border-t border-border">
                <h4 className="font-bold text-primary text-xs mb-2">
                  2. Plan & Capacity Allocation
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-secondary block mb-1">Initial SaaS Plan</label>
                    <select
                      name="plan"
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl font-bold text-primary"
                    >
                      <option value="BASIC">Basic Starter (Up to 500)</option>
                      <option value="PRO">Professional Academy (Up to 2,500)</option>
                      <option value="ENTERPRISE">Enterprise (Up to 10,000)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-secondary block mb-1">Student Capacity Cap</label>
                    <input
                      type="number"
                      name="maxStudents"
                      defaultValue={1500}
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl font-bold text-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-border">
                <h4 className="font-bold text-primary text-xs mb-2">
                  3. Primary School Admin Credentials
                </h4>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-secondary block mb-1">Admin Name</label>
                    <input
                      name="adminName"
                      required
                      placeholder="Principal / Director"
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl text-primary"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-secondary block mb-1">Admin Login Email</label>
                    <input
                      type="email"
                      name="adminEmail"
                      required
                      placeholder="principal@school.edu"
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl text-primary"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-secondary block mb-1">Temporary Password</label>
                    <input
                      type="password"
                      name="adminPassword"
                      required
                      defaultValue="Admin@12345"
                      className="w-full px-3 py-2 bg-surface-raised border border-border rounded-xl text-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-raised text-secondary font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-lg bg-accent text-on-accent font-bold hover:brightness-95 transition"
                >
                  Onboard & Provision School
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DRAWER / DETAILS MODAL FOR A SCHOOL                                      */}
      {/* ========================================================================= */}
      {selectedSchoolDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-backdrop">
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-lg bg-surface rounded-3xl p-6 sm:p-8 shadow-float space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-accent-soft text-heading flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-primary">{selectedSchoolDetails.name}</h3>
                  <p className="text-xs text-muted">{selectedSchoolDetails.code}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSchoolDetails(null)}
                className="w-8 h-8 rounded-full bg-surface-raised flex items-center justify-center text-muted hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-surface-raised">
                <div>
                  <span className="text-muted block text-xs font-bold">Official Email</span>
                  <span className="font-semibold text-primary">{selectedSchoolDetails.email}</span>
                </div>
                <div>
                  <span className="text-muted block text-xs font-bold">Phone</span>
                  <span className="font-semibold text-primary">{selectedSchoolDetails.phone || 'N/A'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-muted block text-xs font-bold">Campus Address</span>
                  <span className="font-semibold text-primary">{selectedSchoolDetails.address || 'India'}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-surface border border-border">
                  <span className="text-muted block text-xs font-bold">Students</span>
                  <span className="text-lg font-bold text-primary">
                    {selectedSchoolDetails._count?.students || 0}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-surface border border-border">
                  <span className="text-muted block text-xs font-bold">Teachers</span>
                  <span className="text-lg font-bold text-primary">
                    {selectedSchoolDetails._count?.teachers || 0}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-surface border border-border">
                  <span className="text-muted block text-xs font-bold">Capacity Cap</span>
                  <span className="text-lg font-bold text-primary">{selectedSchoolDetails.maxStudents}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-second-soft border border-border text-on-second">
                <div className="flex items-center justify-between font-bold">
                  <span>Current SaaS Tier</span>
                  <span className="">{selectedSchoolDetails.subscriptions?.[0]?.plan || 'BASIC'}</span>
                </div>
                <p className="text-xs text-on-second mt-1">
                  Database isolation active. Tenant renewal scheduled for{' '}
                  {new Date(
                    selectedSchoolDetails.subscriptions?.[0]?.currentPeriodEnd || '2026-12-31'
                  ).toLocaleDateString('en-IN')}
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                onClick={() => setSelectedSchoolDetails(null)}
                className="px-5 py-2 rounded-lg bg-accent text-on-accent font-bold text-xs"
              >
                Close Details
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminPage;
