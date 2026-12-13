import data from "@/data/cases.json";
import { Interrogation, type Case } from "./interrogation";
import { Results } from "./results";

export default function Page() {
  return (
    <main>
      {"preview" in data && <p className="preview">Preview: these suspects are stand-ins from a much smaller model. The real ones arrive later today.</p>}
      <Interrogation cases={data.cases as unknown as Case[]} scale={data.scale}>
        <Results />
      </Interrogation>
    </main>
  );
}
