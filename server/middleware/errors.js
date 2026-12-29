const notFound = (req, res) => res.status(404).json({ error: "Route not found" });

// Express 5 sends errors from async handlers here automatically.
function errorHandler(err, req, res, next) {
  if (err.name === "VersionError") {
    return res.status(409).json({ error: "This was changed by someone else, please try again" });
  }
  if (err.code === 11000) return res.status(409).json({ error: "That record already exists" });

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "Something went wrong" : err.message });
}

module.exports = { notFound, errorHandler };
