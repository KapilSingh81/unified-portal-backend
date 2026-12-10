import { isUuid } from "../../utils/validate.js";

export const INVENTORY_REPORT = Object.freeze({ ALL: 1, ALLOCATED: 2, UNALLOCATED: 3 });

export function parseInventoryDashboard(body = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { user_id, company_id, SearchTerm = "" } = body;
  const report = Number(body.ReportTypeId ?? INVENTORY_REPORT.ALL);
  const page = Number(body.PageNumber ?? 1);
  const size = Number(body.PageSize ?? 25);
  if ((user_id && !isUuid(user_id)) || (company_id && !isUuid(company_id))) return null;
  if (![0, ...Object.values(INVENTORY_REPORT)].includes(report)) return null;
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 || !Number.isSafeInteger(size) || size < 1) return null;
  if (typeof SearchTerm !== "string") return null;

  return {
    user_id,
    company_id,
    ReportTypeId: report || INVENTORY_REPORT.ALL,
    SearchTerm: SearchTerm.trim(),
    PageNumber: page,
    PageSize: Math.min(size, 200),
  };
}

