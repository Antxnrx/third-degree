import data from "@/data/cases.json";

export function Preview() {
  return "preview" in data ? <p className="preview">Preview: these suspects are stand-ins from a much smaller model. The real ones arrive later today.</p> : null;
}
