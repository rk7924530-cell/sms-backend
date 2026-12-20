class ApiResponse {
  constructor(statusCode, message = "Success", data = null) {
    this.success = statusCode < 400;
    this.statusCode = statusCode;
    this.message = message;
    if (data !== null) this.data = data;
  }
}

/**
 * Build a paginated response payload.
 * @param {Array}  records
 * @param {number} totalRecords
 * @param {number} currentPage
 * @param {number} recordsPerPage
 */
const paginatedData = (records, totalRecords, currentPage, recordsPerPage) => ({
  records,
  pagination: {
    currentPage,
    totalPages: Math.ceil(totalRecords / recordsPerPage),
    totalRecords,
    recordsPerPage,
  },
});

export { ApiResponse, paginatedData };
