import RecoveryForm from "./recovery-form";

export default async function ForgotPassword({ searchParams }) {
  const { role } = await searchParams;
  const account = ["admin", "merchant"].includes(role) ? role : "customer";
  return <RecoveryForm key={account} account={account} />;
}
