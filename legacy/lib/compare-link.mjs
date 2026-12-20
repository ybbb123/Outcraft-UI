export function readCompareLink(params) {
  if (!params.get("component") || params.get("view") !== "compare") return null;
  return { against: params.get("against") || "", phone: params.get("width") === "phone" };
}

export function resolveCompareLink(state, alternatives) {
  const against = alternatives.find(({ id }) => id === state?.against) ?? alternatives[0];
  return against ? { against: against.id, phone: state?.phone === true } : null;
}

export function compareLinkParams(component, state) {
  return component && state ? {
    view: "compare", against: state.against, width: state.phone ? "phone" : "",
  } : { view: "", against: "", width: "" };
}
