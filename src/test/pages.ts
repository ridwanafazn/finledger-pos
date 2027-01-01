/** The shape of a paged answer, with everything on one page. */
export const pageOf = (...content: unknown[]) => ({
  content,
  page: { number: 0, totalElements: content.length, totalPages: 1 },
});
