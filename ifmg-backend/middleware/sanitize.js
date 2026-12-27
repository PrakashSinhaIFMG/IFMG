// Blocks "NoSQL injection": removes keys that start with "$" or contain "."
// from the request body, URL params and query, so nobody can sneak in
// database commands like { "$gt": "" } instead of a normal value.
function clean(obj) {
  if (!obj || typeof obj !== "object") return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete obj[key];
      continue;
    }
    clean(obj[key]);
  }
}

module.exports = function sanitize(req, res, next) {
  clean(req.body);
  clean(req.params);
  try { clean(req.query); } catch (e) { /* ignore */ }
  next();
};