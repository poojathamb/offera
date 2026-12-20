import { Localized } from "@/components/localized";
import { CustomerShell } from "@/components/nav";



export const metadata = { title: "Terms and Conditions" };



const sections = [

  ["About OfferA", "OfferA is a hyperlocal marketplace that lists promotional offers submitted by local businesses and approved by our moderation team. OfferA is not the seller of any product or service."],

  ["Claiming offers", "A claim reserves an offer using your name and mobile number. A claim is not a purchase or payment. Every claim remains PENDING until the merchant confirms redemption at their store."],

  ["Fair use", "Offers may limit total claims and claims per mobile number. Duplicate, automated or fraudulent claims may be rejected, and repeat abuse may be blocked. Indian mobile numbers only."],

  ["Merchant responsibilities", "Merchants are responsible for honouring approved offers as described, keeping their business information accurate, and confirming or rejecting claims promptly with a reason."],

  ["Moderation", "Every offer is reviewed before going live. We may reject, pause or remove misleading offers, and suspend businesses that violate these terms."],

  ["Subscriptions", "Merchant plans (Free, Starter, Growth, Premium) unlock additional active offers and tools. Prices shown are proposed launch prices and may be revised with notice."],

  ["Liability", "Offers are fulfilled by the businesses themselves. To the extent permitted by law, OfferA's liability is limited to facilitating the discovery and claiming of offers."],

  ["Contact", "Reach us at support@dealora.in for offer disputes, takedowns or account questions."],

];



export default function TermsPage() {

  return (

    <CustomerShell>

      <div className="container-app max-w-3xl pt-8">

        <h1 className="text-[28px] font-extrabold tracking-tight text-ink"><Localized text={"Terms and Conditions"} /></h1>

        <p className="mt-1 text-[13px] font-semibold text-muted"><Localized text={"Last updated: this demo build · OfferA, Kolhapur, Maharashtra"} /></p>

        <div className="card mt-6 divide-y divide-line">

          {sections.map(([t, b], i) => (

            <div key={t} className="p-5">

              <h2 className="text-[15px] font-bold text-ink">{i + 1}. <Localized text={t} /></h2>

              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted"><Localized text={b} /></p>

            </div>

          ))}

        </div>

      </div>

    </CustomerShell>

  );

}

