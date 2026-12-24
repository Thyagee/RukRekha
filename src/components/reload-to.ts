/** A full page load, so the header and every page see the changed session. */
export const reloadTo = (path: string) => window.location.assign(path);
