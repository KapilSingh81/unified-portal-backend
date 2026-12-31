/**
 * Every grid sends { pageNo, pageSize, searchText }. The older list APIs read other names for the same values,
 * so those are filled in here. A name the caller sent itself is never replaced.
 */
const OLD_NAMES = {
    pageNo: ["pageNumber", "PageNumber", "page_no", "page"],
    pageSize: ["PageSize", "page_size", "limit"],
    searchText: ["SearchTerm", "searchTerm", "search_text", "search"],
};

const withOldNames = (params) => {
    const result = { ...params };
    for (const [name, oldNames] of Object.entries(OLD_NAMES)) {
        if (params[name] === undefined) continue;
        for (const old of oldNames) if (result[old] === undefined) result[old] = params[name];
    }
    return result;
};

// An export sends searchText without pageNo
const isPaging = (params) =>
    Boolean(params) && !Array.isArray(params) && (params.pageNo !== undefined || params.searchText !== undefined);

const pagingParams = (req, res, next) => {
    // req.query is a getter in Express 5 and cannot be assigned
    if (isPaging(req.query)) {
        Object.defineProperty(req, "query", { value: withOldNames(req.query), configurable: true, enumerable: true, writable: true });
    }
    if (isPaging(req.body)) req.body = withOldNames(req.body);
    next();
};

export default pagingParams;
