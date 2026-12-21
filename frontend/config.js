// Local previews serve the repository root on port 3000, separately from Express.
const { hostname, port, pathname } = window.location;
const localPreview = ["127.0.0.1", "localhost"].includes(hostname)
  && port === "3000" && pathname.startsWith("/frontend/");

// Other deployments use the page origin. Override with an API origin for separate hosting.
export const API_BASE_URL = localPreview ? `http://${hostname}:8000` : "";
