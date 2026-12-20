export default {
  fetch: async (): Promise<Response> =>
    Response.json({ error: { code: "not_implemented", message: "Not implemented yet" } }, { status: 501 }),
};
