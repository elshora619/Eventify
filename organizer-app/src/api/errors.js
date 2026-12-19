export const getStatus = (err) => err?.response?.status;

export const getErrorMessage = (err) => {
  const message = err?.response?.data?.message;
  if (message) return message;
  if (err?.code === "ECONNABORTED" || err?.code === "ETIMEDOUT") {
    return "The request timed out.";
  }
  if (err?.request && !err?.response) {
    return "Cannot reach the server. Is the backend running?";
  }
  return err?.message || "Something went wrong. Please try again.";
};
