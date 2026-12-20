import { Localized } from "@/components/localized";
import { CustomerShell } from "@/components/nav";



export const metadata = { title: "Privacy Policy" };



const sections = [

  ["What we collect", "To claim an offer we collect only your full name and mobile number. Businesses on OfferA never see your data beyond the claims made to their own store. Browsing and saving offers requires no account at all."],

  ["How claims work", "Your claim ID and details are shared only with the business you claimed from, so they can confirm your redemption in-store. Phone numbers are never shown publicly, sold, or shared with other merchants."],

  ["Location", "Nearby searches send your location to OfferA to calculate distances. Optional visit sharing checks your location while OfferA is visible and sends nearby readings for verification. Visit records contain your account ID, shop and times, without coordinates. Sellers see counts. Stop sharing at any time using Stop in the visit banner."],

  ["Notifications", "Push alerts are sent only after you grant permission, and you can turn each category off in Profile → Settings. We never broadcast every new offer to every customer."],

  ["Data deletion", "Profile → Settings → Delete Account removes your profile from your device and anonymises your claim records. Merchants retain anonymous transaction records for accounting."],

  ["Security", "Passwords are hashed with bcrypt, sessions use secure HTTP-only cookies, and merchant data is isolated server-side. Admin actions are audit-logged."],

  ["Contact", "Questions about your data? Write to privacy@dealora.in and we'll respond within 7 working days."],

];



export default function PrivacyPage() {

  return (

    <CustomerShell>

      <div className="container-app max-w-3xl pt-8">

        <h1 className="text-[28px] font-extrabold tracking-tight text-ink"><Localized text={"Privacy Policy"} /></h1>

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

