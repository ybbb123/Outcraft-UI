export function getArgs() {
  return Object.fromEntries(process.argv.slice(2).map(item => {
    const separator = item.indexOf("=");
    return separator < 0 ? [item.slice(2), true] : [item.slice(2, separator), item.slice(separator + 1)];
  }));
}
