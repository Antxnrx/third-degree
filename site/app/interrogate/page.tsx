import data from "@/data/cases.json";
import { Interrogation, type Case } from "../interrogation";
import { Preview } from "../preview";
import { Results } from "../results";

export const metadata = { title: "Interrogate the suspects | Third Degree" };

export default function Page() {
  return (
    <main>
      <Preview />
      <Interrogation cases={data.cases as unknown as Case[]} scale={data.scale}><Results /></Interrogation>
    </main>
  );
}
