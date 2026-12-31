import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";

/**
 * Paging and search of the list APIs. The grid sends { pageNo, pageSize, searchText } next to its own filters.
 * Without pageNo a list API returns every row as a plain array, which the dropdowns and the mobile app use.
 */
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 200;

/** { pageNo, pageSize, offset, searchText } or null when the caller did not ask for a page. */
export const readPaging = (params = {}) => {
    if (params?.pageNo === undefined || params.pageNo === null || params.pageNo === "") return null;
    const pageNo = Math.min(1000000, Math.max(1, parseInt(params.pageNo, 10) || 1));
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(params.pageSize, 10) || DEFAULT_PAGE_SIZE));
    const searchText = String(params.searchText ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
    return { pageNo, pageSize, offset: (pageNo - 1) * pageSize, searchText };
};

/** LIKE pattern with SQL Server wildcards escaped. */
export const containsPattern = (text) => "%" + text.replace(/[%_[]/g, (c) => "[" + c + "]") + "%";

const pageOf = (rows, totalCount, { pageNo, pageSize }) => ({ data: rows, totalCount, pageNumber: pageNo, pageSize });

/** Applies `change` to the rows of a list result, paged or not. */
export const mapRows = (result, change) =>
    Array.isArray(result) ? change(result) : { ...result, data: change(result.data) };

/**
 * findAll of a model, one page at a time. `searchIn`: columns ("name", "$module.name$") or ready where conditions.
 * `options.order` must end with a unique column, otherwise rows can repeat on the next page.
 */
export const findPage = async (model, options, paging, searchIn) => {
    if (!paging) return model.findAll(options);
    const like = { [Op.like]: containsPattern(paging.searchText) };
    const where = paging.searchText
        ? { [Op.and]: [options.where ?? {}, { [Op.or]: searchIn.map((c) => (typeof c === "string" ? { [c]: like } : c)) }] }
        : options.where;
    const [totalCount, rows] = await Promise.all([
        model.count({ where, include: options.include }),
        model.findAll({ ...options, where, offset: paging.offset, limit: paging.pageSize, subQuery: false }),
    ]);
    return pageOf(rows, totalCount, paging);
};

/** Same for a raw SELECT without ORDER BY. `orderBy` and `searchIn` are column names of its result. */
export const queryPage = async (sql, { orderBy, searchIn, replacements = {} }, paging) => {
    if (!paging) return sequelize.query(`${sql} ORDER BY ${orderBy}`, { replacements, type: QueryTypes.SELECT });
    const where = paging.searchText ? `WHERE ${searchIn.map((c) => `t.${c} LIKE :pagingLike`).join(" OR ")}` : "";
    const values = {
        ...replacements, pagingLike: containsPattern(paging.searchText), pagingOffset: paging.offset, pagingSize: paging.pageSize,
    };
    const [[count], rows] = await Promise.all([
        sequelize.query(`SELECT COUNT(*) AS totalCount FROM (${sql}) t ${where}`, { replacements: values, type: QueryTypes.SELECT }),
        sequelize.query(
            `SELECT * FROM (${sql}) t ${where} ORDER BY ${orderBy} OFFSET :pagingOffset ROWS FETCH NEXT :pagingSize ROWS ONLY`,
            { replacements: values, type: QueryTypes.SELECT }
        ),
    ]);
    return pageOf(rows, Number(count.totalCount), paging);
};

/** For short lists whose rows are chosen in code and not in SQL. `textsOf(row)`: the values to search in. */
export const pageRows = (rows, paging, textsOf) => {
    if (!paging) return rows;
    const q = paging.searchText.toLowerCase();
    const found = q ? rows.filter((row) => textsOf(row).some((v) => String(v ?? "").toLowerCase().includes(q))) : rows;
    return pageOf(found.slice(paging.offset, paging.offset + paging.pageSize), found.length, paging);
};
