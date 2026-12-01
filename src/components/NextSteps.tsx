const TEST_KIT = 'https://www.nyc.gov/site/dep/water/lead-in-drinking-water-test-kit.page'
const REPLACEMENT = 'https://www.nyc.gov/site/dep/water/lead-service-line-replacement-signup.page'

export default function NextSteps({ urgent }: { urgent: boolean }) {
  if (!urgent) {
    return (
      <section className="steps steps-quiet" aria-labelledby="steps-title">
        <h2 id="steps-title">Still worth a test</h2>
        <p>
          Records can be wrong, and plumbing inside a building can contain lead too. The only way to know what&apos;s in
          your water is to test it. Call <strong>311</strong> or{' '}
          <a href={TEST_KIT} target="_blank" rel="noreferrer">order a free test kit</a>.
        </p>
      </section>
    )
  }

  return (
    <section className="steps" aria-labelledby="steps-title">
      <h2 id="steps-title">What to do now</h2>
      <ul className="steps-list">
        <li>
          <h3>Drink and cook with cold water</h3>
          <p>Hot water picks up more lead from pipes. Use cold water for baby formula too.</p>
        </li>
        <li>
          <h3>Run the tap first</h3>
          <p>If water sat in the pipes for hours, run the cold tap for at least 30 seconds, or until it feels cold.</p>
        </li>
        <li>
          <h3>Use a filter made for lead</h3>
          <p>Look for NSF/ANSI 53 on the box, and change the cartridge on schedule.</p>
        </li>
        <li>
          <h3>Get a free test kit</h3>
          <p>
            Call <strong>311</strong> or <a href={TEST_KIT} target="_blank" rel="noreferrer">order one online</a>. A
            test is the only way to know what&apos;s in your water.
          </p>
        </li>
        <li>
          <h3>Ask about free replacement</h3>
          <p>
            <a href={REPLACEMENT} target="_blank" rel="noreferrer">Check eligibility</a> for the city&apos;s lead service
            line replacement program. Renting? Send this page to your landlord.
          </p>
        </li>
      </ul>
    </section>
  )
}
