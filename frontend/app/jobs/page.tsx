'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  listBatchJobs,
  getBatchJobStatus,
  getBatchJobResults,
  getBatchJobLogs,
  cancelBatchJob,
  checkBatchHealth,
} from '@/app/lib/api';

interface BatchJob {
  id: string;
  job_id: string;
  campaign_name: string;
  status: 'pending' | 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled' | string;
  total_items: number;
  processed_items: number;
  success_count: number;
  failure_count: number;
  created_at: string;
  completed_at: string | null;
  started_at?: string | null;
  error_message?: string | null;
}

interface JobResultItem {
  username: string;
  display_name?: string;
  poster_url?: string;
  success: boolean;
  error?: string;
  processing_time_ms?: number;
}

interface JobLogItem {
  id: number;
  level: string;
  message: string;
  details: Record<string, unknown>;
  created_at: string;
}

interface SystemHealth {
  database: boolean;
  redpanda: boolean;
  sse_connections: number;
}

export default function JobsDashboardPage() {
  const router = useRouter();

  // State
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [health, setHealth] = useState<SystemHealth | null>(null);

  // Selected job modal state
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [jobDetails, setJobDetails] = useState<any | null>(null);
  const [jobResults, setJobResults] = useState<JobResultItem[]>([]);
  const [jobLogs, setJobLogs] = useState<JobLogItem[]>([]);
  const [activeModalTab, setActiveModalTab] = useState<'posters' | 'logs'>('posters');
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [logFilter, setLogFilter] = useState<string>('all');
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);

  // Fetch jobs
  const fetchJobs = useCallback(async () => {
    try {
      const filter = statusFilter === 'all' ? undefined : statusFilter;
      const data = await listBatchJobs(filter, 100, 0);
      setJobs(data.jobs || []);
    } catch (err) {
      console.error('Error fetching jobs:', err);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  // Fetch health
  const fetchHealth = useCallback(async () => {
    try {
      const data = await checkBatchHealth();
      setHealth(data.services);
    } catch {
      // Backend may be offline or in fallback mode
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
    fetchHealth();
  }, [fetchJobs, fetchHealth]);

  // Auto refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchJobs();
      fetchHealth();
    }, 6000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchJobs, fetchHealth]);

  // Load details for selected job
  const handleOpenJobDetails = async (jobId: string) => {
    setSelectedJobId(jobId);
    setIsLoadingDetails(true);
    setActiveModalTab('posters');

    try {
      const [statusRes, resultsRes, logsRes] = await Promise.allSettled([
        getBatchJobStatus(jobId),
        getBatchJobResults(jobId),
        getBatchJobLogs(jobId, undefined, 200),
      ]);

      if (statusRes.status === 'fulfilled') {
        setJobDetails(statusRes.value.job);
      }
      if (resultsRes.status === 'fulfilled') {
        setJobResults(resultsRes.value.results || []);
      } else {
        setJobResults([]);
      }
      if (logsRes.status === 'fulfilled') {
        setJobLogs(logsRes.value.logs || []);
      } else {
        setJobLogs([]);
      }
    } catch (err) {
      console.error('Failed to load job details:', err);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  // Cancel job
  const handleCancelJob = async (jobId: string) => {
    if (!confirm('Are you sure you want to cancel this batch job?')) return;
    setCancellingJobId(jobId);
    try {
      await cancelBatchJob(jobId);
      await fetchJobs();
      if (selectedJobId === jobId) {
        handleOpenJobDetails(jobId);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to cancel job');
    } finally {
      setCancellingJobId(null);
    }
  };

  // Open poster in editor
  const handleOpenInEditor = (posterUrl: string, username: string) => {
    // Construct HTML wrapper for poster
    const posterData = {
      html: `<div style="display:flex;justify-content:center;align-items:center;width:100%;height:100%;background:#000;"><img src="${posterUrl}" style="max-width:100%;max-height:100%;object-fit:contain;" alt="${username}" /></div>`,
      description: `Generated poster for @${username}`,
      theme: 'custom',
      dimensions: { width: 1080, height: 1080 },
    };

    localStorage.setItem('editingPoster', JSON.stringify(posterData));
    localStorage.setItem('editingPosterIndex', '0');
    router.push('/edit-poster');
  };

  // Filter jobs by search
  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.toLowerCase();
    const matchName = job.campaign_name?.toLowerCase().includes(q);
    const matchId = job.job_id?.toLowerCase().includes(q);
    return matchName || matchId;
  });

  // Calculate metrics
  const totalJobsCount = jobs.length;
  const activeJobsCount = jobs.filter((j) => ['processing', 'queued', 'pending'].includes(j.status)).length;
  const completedJobsCount = jobs.filter((j) => j.status === 'completed').length;
  const failedJobsCount = jobs.filter((j) => j.status === 'failed').length;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/')}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
                title="Back to Poster Creator"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div>
                <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <span>Batch Jobs & Campaigns</span>
                  <span className="text-xs bg-purple-100 text-purple-700 font-semibold px-2.5 py-0.5 rounded-full">
                    Hub
                  </span>
                </h1>
                <p className="text-xs text-slate-500">Monitor batch poster generation, track progress & inspect logs</p>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-3">
              {/* Health Badges */}
              {health && (
                <div className="hidden sm:flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className={`w-2 h-2 rounded-full ${health.database ? 'bg-emerald-500' : 'bg-red-500'}`} />
                    DB
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className={`w-2 h-2 rounded-full ${health.redpanda ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                    RedPanda
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-slate-600">{health.sse_connections} SSE</span>
                </div>
              )}

              {/* Auto refresh button */}
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`text-xs px-3 py-2 rounded-lg font-medium border flex items-center gap-1.5 transition ${
                  autoRefresh
                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-purple-600 animate-pulse' : 'bg-slate-400'}`} />
                {autoRefresh ? 'Live Updates' : 'Paused'}
              </button>

              <button
                onClick={() => fetchJobs()}
                className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-medium transition flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh
              </button>

              <button
                onClick={() => router.push('/')}
                className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-medium transition flex items-center gap-1.5 shadow-sm"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New Campaign
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="text-slate-500 text-xs font-medium uppercase tracking-wider mb-1">Total Campaigns</div>
            <div className="text-2xl font-bold text-slate-900">{totalJobsCount}</div>
            <div className="text-xs text-slate-400 mt-1">All recorded batches</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="text-blue-600 text-xs font-medium uppercase tracking-wider mb-1">Active / In Progress</div>
            <div className="text-2xl font-bold text-blue-600 flex items-center gap-2">
              {activeJobsCount}
              {activeJobsCount > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
              )}
            </div>
            <div className="text-xs text-slate-400 mt-1">Queued & processing</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="text-emerald-600 text-xs font-medium uppercase tracking-wider mb-1">Completed</div>
            <div className="text-2xl font-bold text-emerald-600">{completedJobsCount}</div>
            <div className="text-xs text-slate-400 mt-1">Successfully generated</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="text-red-600 text-xs font-medium uppercase tracking-wider mb-1">Failed</div>
            <div className="text-2xl font-bold text-red-600">{failedJobsCount}</div>
            <div className="text-xs text-slate-400 mt-1">Needs inspection</div>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
            {['all', 'completed', 'processing', 'queued', 'failed'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by campaign or job ID..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3 top-2.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Jobs List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center text-slate-500">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-purple-600 mb-3" />
              <p className="text-sm">Loading campaign jobs...</p>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-slate-900">No batch campaigns found</h3>
              <p className="text-xs text-slate-500 mt-1">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your search query or status filter.'
                  : 'Start a bulk generation campaign from the Poster Creator to see it tracked here.'}
              </p>
              <button
                onClick={() => router.push('/')}
                className="mt-4 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-medium transition"
              >
                Go to Poster Creator
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Campaign / Job
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Progress
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Success / Fail
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {filteredJobs.map((job) => {
                    const percent =
                      job.total_items > 0
                        ? Math.round((job.processed_items / job.total_items) * 100)
                        : 0;
                    const isRunning = ['processing', 'queued', 'pending'].includes(job.status);

                    return (
                      <tr key={job.job_id} className="hover:bg-slate-50 transition">
                        <td className="px-6 py-4">
                          <div className="text-sm font-semibold text-slate-900">
                            {job.campaign_name || 'Untitled Campaign'}
                          </div>
                          <div className="text-xs font-mono text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span>{job.job_id}</span>
                            <button
                              onClick={() => navigator.clipboard.writeText(job.job_id)}
                              className="text-slate-400 hover:text-slate-600"
                              title="Copy Job ID"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                              job.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : job.status === 'processing'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : job.status === 'queued' || job.status === 'pending'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : job.status === 'cancelled'
                                ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {isRunning && (
                              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                            )}
                            <span className="capitalize">{job.status}</span>
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="w-36">
                            <div className="flex justify-between text-xs text-slate-600 mb-1">
                              <span>{percent}%</span>
                              <span>
                                {job.processed_items}/{job.total_items}
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-1.5 rounded-full transition-all duration-300 ${
                                  job.status === 'completed'
                                    ? 'bg-emerald-500'
                                    : job.status === 'failed'
                                    ? 'bg-red-500'
                                    : 'bg-purple-600'
                                }`}
                                style={{ width: `${Math.min(percent, 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-emerald-600 font-medium">{job.success_count} ok</span>
                            {job.failure_count > 0 && (
                              <span className="text-red-500 font-medium">{job.failure_count} err</span>
                            )}
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500">
                          {job.created_at ? new Date(job.created_at).toLocaleString() : '—'}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-medium space-x-2">
                          <button
                            onClick={() => handleOpenJobDetails(job.job_id)}
                            className="text-purple-600 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-md transition"
                          >
                            Details & Results
                          </button>

                          {isRunning && (
                            <button
                              onClick={() => handleCancelJob(job.job_id)}
                              disabled={cancellingJobId === job.job_id}
                              className="text-red-600 hover:text-red-900 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-md transition disabled:opacity-50"
                            >
                              {cancellingJobId === job.job_id ? 'Cancelling...' : 'Cancel'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Details & Logs Modal */}
      {selectedJobId && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>{jobDetails?.campaign_name || selectedJobId}</span>
                  {jobDetails?.status && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 capitalize">
                      {jobDetails.status}
                    </span>
                  )}
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">{selectedJobId}</p>
              </div>

              <button
                onClick={() => setSelectedJobId(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex border-b border-slate-200 px-6 bg-white">
              <button
                onClick={() => setActiveModalTab('posters')}
                className={`py-3 px-4 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
                  activeModalTab === 'posters'
                    ? 'border-purple-600 text-purple-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Generated Posters ({jobResults.length})
              </button>
              <button
                onClick={() => setActiveModalTab('logs')}
                className={`py-3 px-4 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
                  activeModalTab === 'logs'
                    ? 'border-purple-600 text-purple-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Execution Logs ({jobLogs.length})
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
              {isLoadingDetails ? (
                <div className="py-16 text-center text-slate-500">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-purple-600 mb-2" />
                  <p className="text-xs">Fetching campaign details...</p>
                </div>
              ) : activeModalTab === 'posters' ? (
                jobResults.length === 0 ? (
                  <div className="py-16 text-center text-slate-400">
                    <p className="text-sm font-medium">No poster results found for this job yet.</p>
                    <p className="text-xs mt-1">If this job is currently queued or processing, posters will appear as they complete.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {jobResults.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
                      >
                        {item.poster_url ? (
                          <div className="aspect-square bg-slate-900 relative group overflow-hidden">
                            <img
                              src={item.poster_url}
                              alt={item.username}
                              className="w-full h-full object-cover transition group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2 p-3">
                              <button
                                onClick={() => handleOpenInEditor(item.poster_url!, item.username)}
                                className="px-3 py-1.5 bg-white text-slate-900 rounded-lg text-xs font-medium shadow hover:bg-slate-100"
                              >
                                Edit Poster
                              </button>
                              <a
                                href={item.poster_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-medium shadow hover:bg-purple-700"
                              >
                                Open Full
                              </a>
                            </div>
                          </div>
                        ) : (
                          <div className="aspect-square bg-slate-100 flex items-center justify-center p-4 text-center">
                            <span className="text-xs text-red-500 font-medium">
                              {item.error || 'Generation Failed'}
                            </span>
                          </div>
                        )}

                        <div className="p-3 bg-white flex items-center justify-between">
                          <div>
                            <div className="text-xs font-semibold text-slate-900">@{item.username}</div>
                            {item.processing_time_ms && (
                              <div className="text-[10px] text-slate-400">{item.processing_time_ms}ms</div>
                            )}
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              item.success
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {item.success ? 'Success' : 'Failed'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* Logs Tab */
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2">
                    <span className="text-xs font-medium text-slate-500">Filter Log Levels:</span>
                    <div className="flex gap-1.5">
                      {['all', 'INFO', 'WARNING', 'ERROR'].map((lvl) => (
                        <button
                          key={lvl}
                          onClick={() => setLogFilter(lvl)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium uppercase transition ${
                            logFilter === lvl
                              ? 'bg-slate-800 text-white'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900 rounded-xl p-4 font-mono text-xs text-slate-300 space-y-2 max-h-96 overflow-y-auto">
                    {jobLogs
                      .filter((l) => logFilter === 'all' || l.level.toUpperCase() === logFilter)
                      .map((log) => (
                        <div key={log.id} className="flex items-start gap-2 border-b border-slate-800 pb-1.5 last:border-0">
                          <span className="text-[10px] text-slate-500 shrink-0">
                            {new Date(log.created_at).toLocaleTimeString()}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 ${
                              log.level === 'ERROR'
                                ? 'bg-red-900/60 text-red-400'
                                : log.level === 'WARNING'
                                ? 'bg-amber-900/60 text-amber-400'
                                : 'bg-slate-800 text-emerald-400'
                            }`}
                          >
                            {log.level}
                          </span>
                          <span className="break-all text-slate-200">{log.message}</span>
                        </div>
                      ))}
                    {jobLogs.length === 0 && (
                      <div className="text-center text-slate-500 py-6">No logs recorded for this job.</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-white border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedJobId(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
