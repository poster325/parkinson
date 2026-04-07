export function createLogger(scope) {
  function fmt(level, msg, extra) {
    const base = {
      t: new Date().toISOString(),
      level,
      scope,
      msg
    };
    if (extra && typeof extra === "object") return { ...base, ...extra };
    return base;
  }

  return {
    info(msg, extra) {
      console.log(JSON.stringify(fmt("info", msg, extra)));
    },
    warn(msg, extra) {
      console.warn(JSON.stringify(fmt("warn", msg, extra)));
    },
    error(msg, extra) {
      console.error(JSON.stringify(fmt("error", msg, extra)));
    }
  };
}

