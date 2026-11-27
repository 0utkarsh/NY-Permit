export function RulesNotice() {
  return (
    <details className="card mb-5" open>
      <summary className="cursor-pointer font-semibold">Before you start</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Apply at least 7 days before departure.</li>
        <li>Leave at 07:00 or later.</li>
        <li>
          Be home before sunset and never after 18:00, whichever is earlier. In winter, sunset comes
          first; if your return time is too late, you are told the latest time allowed.
        </li>
        <li>
          Up to 60 minutes of driving one way is normal. 61 to 90 minutes needs the District
          Commissioner. Over 90 minutes is refused.
        </li>
        <li>Goods vehicles, trucks, tractors and trailers are not allowed.</li>
        <li>Passengers, driver and handyman together must fit the registered seats.</li>
        <li>No unpaid challans, and fewer than 3 challans on record.</li>
        <li>
          Keep JPG or PNG photos ready: registration certificate, insurance, PUC, road tax, driving
          licence and challan status, plus fitness certificate, vehicle permit and speed limiter
          certificate if your vehicle needs them.
        </li>
      </ul>
    </details>
  )
}
