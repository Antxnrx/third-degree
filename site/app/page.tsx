import data from "@/data/cases.json";
import { Interrogation, type Case } from "./interrogation";
import { Results } from "./results";

export default function Page() {
  return (
    <main>
      <Interrogation cases={data.cases as unknown as Case[]} scale={data.scale} />
      <Results />
    </main>
  );
}
