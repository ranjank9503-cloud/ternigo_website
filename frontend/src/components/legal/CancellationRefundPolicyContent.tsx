import { LegalList, LegalParagraph, LegalSection } from "@/components/legal/LegalSection";
import Link from "next/link";

export default function CancellationRefundPolicyContent() {
  return (
    <>
      <LegalParagraph>
        At Ternigo (operated by Tourvana Trips Private Limited), we strive to keep our travel bookings
        transparent, clear, and fair. Because travel itineraries combine distinct components—such as land
        packages, flight tickets, cruise lines, visas, and travel insurance—cancellation fees and refund
        terms vary based on the specific services booked.
      </LegalParagraph>
      <LegalParagraph>
        By making a booking on www.ternigo.in or through our travel advisors, you agree to the
        cancellation and refund terms outlined below.
      </LegalParagraph>

      <LegalSection title="1. Land Package Cancellation Policy">
        <LegalParagraph>
          If a trip or land package (hotels, transfers, guided tours) is cancelled for any
          reason—including voluntary cancellations by the customer—cancellation charges will apply as
          specified in your confirmed booking voucher or itinerary.
        </LegalParagraph>
        <LegalParagraph>
          In the absence of specific holiday campaign terms, the standard land package cancellation
          timeline below applies:
        </LegalParagraph>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 font-semibold text-slate-700">
                  Time Period Prior to Check-in / Travel Date
                </th>
                <th className="px-4 py-3 font-semibold text-slate-700">
                  Cancellation Charges / Refund Terms
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="px-4 py-3 align-top font-medium text-slate-700">45 Days or More</td>
                <td className="px-4 py-3">
                  100% refund credited to your Ternigo Wallet. (Subject to Vendor Policy, Check your
                  voucher for the more and accurate details)
                  <br />
                  <br />
                  (If a direct refund to your original bank account/card is requested, a flat
                  administrative processing fee of ₹3,000 per booking will be deducted).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 align-top font-medium text-slate-700">Between 31 and 44 Days</td>
                <td className="px-4 py-3">
                  25% of the total land package cost is deducted as a cancellation fee (Subject to Vendor
                  policy). The remaining 75% will be credited to your Ternigo Wallet (or refunded to your
                  bank account after deducting a ₹3,000 administrative processing fee).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 align-top font-medium text-slate-700">
                  Within 30 Days of Check-in
                </td>
                <td className="px-4 py-3">
                  100% of the total land package cost will be levied as a cancellation charge (0%
                  refund).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <LegalParagraph>
          <strong>Note on Non-Payment:</strong> Ternigo reserves the right to cancel tentative or
          confirmed land bookings without prior notice if the customer fails to clear due installment
          payments by the stipulated payment deadline. Standard cancellation penalties will apply in such
          default cases.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="2. Cruise Cancellation Policy">
        <LegalParagraph>Cruise bookings carry strict operator-defined cancellation schedules:</LegalParagraph>
        <LegalList
          items={[
            "45 Days or More prior to the departure date: A cancellation fee of 30% of the total cruise booking value will be levied.",
            "Within 45 Days of the departure date: Cancellation charges are strictly subject to the specific cruise operator’s cancellation policy (which may range from 50% up to 100% non-refundable).",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Flights Cancellation Policy">
        <LegalList
          items={[
            "Airline Rules Apply: Cancellation charges, date-change fees, and re-issuance penalties for air tickets depend entirely on the individual airline’s fare rules and ticket category (refundable vs. non-refundable).",
            "Convenience & Service Fees: In addition to airline cancellation fees, Ternigo charges a nominal handling fee of ₹500 per passenger per sector for processing flight cancellations and refunds.",
            "Non-Refundable Fares: Special promotional fares, group flight block seats, and instant-purchase tickets are 100% non-refundable once issued.",
          ]}
        />
      </LegalSection>

      <LegalSection title="4. Supplementary Services Policy">
        <LegalParagraph>
          Supplementary travel services provided alongside holiday itineraries include:
        </LegalParagraph>
        <LegalList
          items={[
            "Visa Processing Fees & Consulate Fees",
            "Travel Insurance Premiums",
            "Fast-Track Attraction Vouchers / Express Entry Passes",
          ]}
        />
        <LegalParagraph>
          <strong>Policy:</strong> Cancellation of any supplementary services post-booking levies a flat
          100% cancellation fee (strictly non-refundable under any circumstances once submitted or
          processed).
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="5. Ternigo Wallet Policy">
        <LegalParagraph>Where refunds are credited to a customer&apos;s Ternigo Wallet:</LegalParagraph>
        <LegalList
          items={[
            "Validity: Wallet money is valid for 1 year (365 days) from the exact date of credit into the user's account.",
            "Order of Utilization: Your Ternigo Wallet balance will automatically be redeemed in the order of expiry (credits expiring earliest will be utilized first).",
            "Non-Transferable: Wallet credits cannot be transferred to another user's wallet, exchanged for cash, or transferred to foreign currency wallets.",
            "Scope of Usage: Wallet credits can only be redeemed against bona fide future bookings made directly on the Ternigo platform (www.ternigo.in).",
          ]}
        />
      </LegalSection>

      <LegalSection title="6. Service Disruptions & Force Majeure">
        <LegalParagraph>
          In the event of travel disruptions, cancellations, or partial service non-fulfillment caused by
          events beyond human control (e.g., extreme weather, floods, earthquakes, volcanic eruptions,
          airport closures, strikes, sudden government border restrictions, or political instability):
        </LegalParagraph>
        <LegalList
          items={[
            "Services will be rescheduled or cancelled based on destination conditions and third-party vendor policies.",
            "Ternigo will actively coordinate with hotel, DMC, and airline partners to secure goodwill credit vouchers or penalty waivers. However, Ternigo cannot guarantee 100% cash refunds when suppliers deny waivers under Force Majeure clauses.",
          ]}
        />
      </LegalSection>

      <LegalSection title="7. Refund Processing Timeline">
        <LegalList
          items={[
            "Wallet Credits: Approved refunds credited to your Ternigo Wallet are processed within 2 to 4 business days from the date of cancellation confirmation.",
            "Direct Bank / Card Refunds: Approved refunds to your original payment method (net of administrative/cancellation deductions) take 7 to 10 business days to reflect in your bank account, depending on bank processing cycles.",
          ]}
        />
      </LegalSection>

      <LegalSection title="8. Related Policy Links & Contact Information">
        <LegalParagraph>
          For complete details on user privacy, terms of usage, and legal disclaimers, please review our
          accompanying policy documents:
        </LegalParagraph>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <Link href="/terms" className="font-medium text-coral hover:underline">
              Terms & Conditions
            </Link>
          </li>
          <li>
            <Link href="/privacy" className="font-medium text-coral hover:underline">
              Privacy Policy
            </Link>
          </li>
        </ul>
        <LegalParagraph>
          <strong>Have Questions Regarding Your Cancellation or Refund Status?</strong>
        </LegalParagraph>
        <LegalParagraph>
          Tourvana Trips Private Limited (Ternigo)
          <br />
          Attn: Customer Care & Refunds Desk
          <br />
          Address: 10th Floor, ERGO Building, GP Block, Sector V, Salt Lake, Kolkata, West Bengal,
          India
          <br />
          Email:{" "}
          <a href="mailto:support@teringo.in" className="font-medium text-coral hover:underline">
            support@teringo.in
          </a>
        </LegalParagraph>
      </LegalSection>
    </>
  );
}
