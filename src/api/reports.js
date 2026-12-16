import { apiRequest } from './client';

export async function getReportMeta(reportName) {
  try {
    const res = await apiRequest(`/api/resource/Report/${encodeURIComponent(reportName)}`);
    return res?.data || null;
  } catch {
    return null;
  }
}

export async function runQueryReport(reportName, filters = {}) {
  const res = await apiRequest('/api/method/frappe.desk.query_report.run', {
    method: 'POST',
    body: {
      report_name: reportName,
      filters,
      ignore_prepared_report: 1,
    },
  });
  const msg = res?.message || {};
  return {
    columns: msg.columns || [],
    result: msg.result || [],
    message: msg.message || null,
    chart: msg.chart || null,
    report_summary: msg.report_summary || [],
    addTotalRow: Boolean(msg.add_total_row && !msg.skip_total_row),
    executionTime: msg.execution_time ?? null,
  };
}

export async function listAvailableReports(search = '', limit = 500) {
  const params = {
    fields: JSON.stringify(['name', 'report_name', 'ref_doctype', 'report_type', 'module']),
    filters: JSON.stringify([['disabled', '=', 0]]),
    order_by: 'name asc',
    limit_page_length: limit,
  };
  if (search.trim()) {
    params.or_filters = JSON.stringify([
      ['name', 'like', `%${search.trim()}%`],
      ['ref_doctype', 'like', `%${search.trim()}%`],
      ['module', 'like', `%${search.trim()}%`],
    ]);
  }
  const res = await apiRequest('/api/resource/Report', { params });
  return res?.data || [];
}
