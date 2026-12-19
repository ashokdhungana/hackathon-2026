"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { REPORT_STATUSES, WASTE_CATEGORIES } from "@/lib/constants";
import { formatDate, formatShortId, getCategoryLabel } from "@/lib/format";
import type { WasteReport } from "@/lib/types";
import { DynamicMap } from "./DynamicMap";
import { PriorityBadge } from "./PriorityBadge";
import { StatusBadge } from "./StatusBadge";

interface AdminDashboardClientProps {
  reports: WasteReport[];
}

export function AdminDashboardClient({ reports }: AdminDashboardClientProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.location_description.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
    return [...list].sort(
      (a, b) => (b.escalation_level ?? 1) - (a.escalation_level ?? 1)
    );
  }, [reports, search, statusFilter, categoryFilter]);

  const counts = useMemo(() => {
    return {
      total: reports.length,
      pending: reports.filter((r) => r.status === "pending").length,
      verified: reports.filter((r) => r.status === "verified").length,
      assigned: reports.filter((r) => r.status === "assigned").length,
      resolved: reports.filter((r) => r.status === "resolved").length,
      rejected: reports.filter((r) => r.status === "rejected").length,
    };
  }, [reports]);

  // Recurring reporting areas grouped by ~100m grid cells from real data only
  const recurringAreas = useMemo(() => {
    const groups = new Map<
      string,
      { label: string; count: number; lat: number; lng: number }
    >();
    for (const r of reports) {
      const key = `${r.latitude.toFixed(3)},${r.longitude.toFixed(3)}`;
      const existing = groups.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groups.set(key, {
          label: r.location_description,
          count: 1,
          lat: r.latitude,
          lng: r.longitude,
        });
      }
    }
    return Array.from(groups.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [reports]);

  return (
    <div className="space-y-8">
      {/* Metrics */}
      <section aria-label="Report statistics" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total", value: counts.total },
          { label: "Pending", value: counts.pending },
          { label: "Verified", value: counts.verified },
          { label: "Assigned", value: counts.assigned },
          { label: "Resolved", value: counts.resolved },
          { label: "Rejected", value: counts.rejected },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded border border-border bg-surface p-4"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              {stat.label}
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Filters */}
      <section
        aria-label="Filter reports"
        className="grid gap-3 rounded border border-border bg-surface p-4 sm:grid-cols-3"
      >
        <div>
          <label
            htmlFor="admin-search"
            className="block text-xs font-medium text-muted"
          >
            Search title, location, or ID
          </label>
          <input
            id="admin-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reports..."
            className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="admin-category-filter"
            className="block text-xs font-medium text-muted"
          >
            Category
          </label>
          <select
            id="admin-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All categories</option>
            {WASTE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="admin-status-filter"
            className="block text-xs font-medium text-muted"
          >
            Status
          </label>
          <select
            id="admin-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All statuses</option>
            {REPORT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Map + Recurring Areas */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded border border-border bg-surface p-4 lg:col-span-8">
          <h2 className="mb-3 font-serif text-lg font-semibold text-ink">
            Reported Locations ({filteredReports.length})
          </h2>
          <DynamicMap
            mode="view"
            reports={filteredReports}
            heightClassName="h-[360px]"
            detailBasePath="/admin/reports"
          />
        </div>

        <div className="rounded border border-border bg-surface p-4 lg:col-span-4">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Recurring Reporting Areas
          </h2>
          <p className="mt-1 text-xs text-muted">
            Grouped from actual submitted coordinates (~100m grid).
          </p>
          {recurringAreas.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              No reports submitted yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3 text-sm">
              {recurringAreas.map((area) => (
                <li
                  key={`${area.lat}-${area.lng}`}
                  className="flex items-start justify-between gap-2 border-b border-border pb-2 last:border-b-0"
                >
                  <div>
                    <p className="font-medium text-ink">{area.label}</p>
                    <p className="font-mono text-xs text-muted">
                      {area.lat.toFixed(3)}, {area.lng.toFixed(3)}
                    </p>
                  </div>
                  <span className="rounded border border-border px-2 py-0.5 font-mono text-xs text-ink">
                    {area.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Reports Table */}
      <section aria-label="All submitted reports" className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Submitted Reports ({filteredReports.length})
        </h2>

        {filteredReports.length === 0 ? (
          <div className="rounded border border-border bg-surface p-8 text-center text-sm text-muted">
            No reports match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-border bg-surface">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-page text-xs uppercase tracking-wider text-muted">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Submitted</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-page/50">
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      #{formatShortId(report.id)}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">
                      {report.title}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {getCategoryLabel(report.category)}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {report.location_description}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {formatDate(report.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge
                        priority={report.priority}
                        escalationLevel={report.escalation_level}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={report.status} />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/reports/${report.id}`}
                        className="font-medium text-accent underline hover:text-accent-hover"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
