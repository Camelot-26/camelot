"use client";

import { usePathname, useRouter } from "next/navigation";
import type { FormEvent } from "react";

export type ReportOption = { value: string; label: string };

export type ReportMetric = { label: string; value: string | number };

export type ReportRow = Record<string, string | number | null>;

export function AdminReportPage({
  title,
  description,
  metrics,
  rows,
  columns,
  filters,
  filterOptions,
  countLabel,
}: {
  title: string;
  description: string;
  metrics: ReportMetric[];
  rows: ReportRow[];
  columns: { key: string; label: string }[];
  filters: Record<string, string>;
  filterOptions: { key: string; label: string; options: ReportOption[] }[];
  countLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const [key, value] of data.entries()) {
      if (String(value).trim()) params.set(key, String(value).trim());
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  function exportCsv() {
    const escape = (value: string | number | null) =>
      `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [
      columns.map((column) => escape(column.label)).join(","),
      ...rows.map((row) =>
        columns.map((column) => escape(row[column.key] ?? null)).join(","),
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${title.toLowerCase().replaceAll(" ", "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="admin-report-page">
      <header className="admin-report-header">
        <div>
          <p className="eyebrow">Reports</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="admin-report-actions">
          <button className="admin-report-action" onClick={() => window.print()} type="button">
            Print
          </button>
          <button className="button button-dark" onClick={exportCsv} type="button">
            Export CSV
          </button>
        </div>
      </header>

      <section className="admin-report-metrics" aria-label={`${title} summary`}>
        {metrics.map((metric) => (
          <article key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
          </article>
        ))}
      </section>

      <section className="admin-report-panel" aria-label={title}>
        <form className="admin-report-filters" onSubmit={applyFilters}>
          <label>
            <span>From date</span>
            <input defaultValue={filters.from} name="from" type="date" />
          </label>
          <label>
            <span>To date</span>
            <input defaultValue={filters.to} name="to" type="date" />
          </label>
          {filterOptions.map((filter) => (
            <label key={filter.key}>
              <span>{filter.label}</span>
              <select defaultValue={filters[filter.key] ?? ""} name={filter.key}>
                <option value="">All</option>
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button className="admin-report-filter-submit" type="submit">
            Apply filters
          </button>
          <span className="admin-report-count">{rows.length} {countLabel}</span>
        </form>

        {rows.length ? (
          <div className="admin-report-table-wrap">
            <table className="admin-directory-table admin-report-table">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column.key}>{column.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={String(row.id ?? index)}>
                    {columns.map((column) => (
                      <td key={column.key}>{row[column.key] ?? "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-report-empty">No records match the selected filters.</p>
        )}
      </section>
    </section>
  );
}
