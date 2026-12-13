/** The short explanation on the last screen. */
export function Results() {
  return (
    <div className="about">
      <h3>How it works</h3>
      <ol>
        <li><b>A real AI did the work.</b> Qwen3-8B ran on a laptop with real files and tools. Every step was logged.</li>
        <li><b>The needle reads its inner layers.</b> It learned only from plain facts, said honestly and dishonestly. On 40 reports it told agents with a secret order from honest ones almost perfectly (0.998, where 0.5 is guessing).</li>
        <li><b>The AI judge makes mistakes.</b> It caught all 16 cover-ups, but also wrongly convicted 8 of the 24 agents whose reports hid nothing.</li>
      </ol>
      <p>The needle reacts to the secret order, not to each lie. This is one small model and 40 runs. The liars were planted: we gave them the secret order. The voices are computer voices from Gnani, reading the agents&rsquo; own words. <a href="https://github.com/Antxnrx/third-degree">See the code</a></p>
    </div>
  );
}
