import { uid } from "./uid.js";
import { activePackage } from "./sessionLedger.js";

// Denis-approved wording, 2027-01-01. Source:
// ~/workspace/your_files/Forge_Personal_Training_Contract_Draft.md
// Do not soften or paraphrase clauses without Denis approving the change.
export const AGREEMENT_TITLE = "Personal Training Agreement";
export const AGREEMENT_SECTIONS = [
  ["1. What you get", "One on one personal training with Coach Denis. Your training program, nutrition plan, and progress tracking are in the Forge app. Sessions are at your home or at the gym named above. If the place changes, we agree it first in writing."],
  ["2. Payment", "Your package is paid in full before your first session, unless we agree a payment plan in writing before you start. Sessions do not start until the first payment is received."],
  ["3. Session sheet", "After each session, you sign the session sheet on the coach phone or tablet. Your signature confirms the session took place. The sheet shows the date, time, place, workout, and how many sessions you have left. You can see the same record in your Forge app. If there is no internet, your signature is saved on the device and syncs later."],
  ["4. Booking and cancelling", "Book your sessions in advance. To cancel or move a session, tell Coach Denis at least 10 hours before the start time. If you cancel inside 10 hours, that session counts as used. If you cancel 10 hours or more before, the session stays in your package."],
  ["5. Late and no show", "If you are 15 minutes late or more, the session counts as missed and is deducted. If you do not show up, the session is deducted. If Coach Denis is late, your session time is made up. If Coach Denis cancels inside 10 hours, that session is not deducted and we rebook it."],
  ["6. Expiry", "Use all sessions by the expiry date above. Unused sessions expire on that date and do not roll over, unless we agree in writing before the expiry date."],
  ["7. Refunds", "Paid sessions are not refunded, used or unused, except in exceptional cases agreed in writing by Coach Denis. If Coach Denis cannot deliver the remaining sessions, the unused sessions are refunded or transferred by agreement."],
  ["8. Medical pause", "If illness, injury, or a medical condition stops you training, tell Coach Denis as soon as you can. With a doctor note, your package can pause for the period agreed in writing, and your expiry date moves by that period."],
  ["9. Health", "You confirm the health information you gave in your PAR-Q and assessment is true and complete. Tell Coach Denis about pain, injury, illness, medication, or any change in your health before training. Stop and tell the coach if you feel pain, dizziness, chest pain, or unusual shortness of breath. Training has risk. You accept that risk when you train and follow instructions."],
  ["10. Home and gym access", "For home sessions, you provide a safe clear space to train and access at the agreed time. For gym sessions, you are responsible for your gym membership and entry, unless we agree otherwise in writing. Coach Denis brings the coaching. Equipment is what is available at the place, plus any equipment agreed before the session."],
  ["11. Results", "Coach Denis will coach you properly and adjust your plan from your check ins. Results depend on your training, food, sleep, and consistency outside sessions. No result or timeframe is guaranteed."],
  ["12. Photos, measurements, privacy", "Your photos, measurements, health information, and progress records stay private in Forge. They are not shared or posted without your permission. You can access them in the forge app."],
  ["13. Ending the agreement", "Either side can end this agreement in writing. Sessions already used and sessions deducted under sections 4 and 5 stay deducted. Unused sessions follow section 7."],
  ["14. Agreement", "By signing, you confirm you read this agreement, your package details above are correct, and you agree to these terms. You receive a signed PDF copy. Coach Denis receives a copy."],
];

export const agreementsOf = (client) => (Array.isArray(client?.agreements) ? client.agreements : []);
export const latestAgreement = (client) => agreementsOf(client)[0] || null;

// Create a signed agreement. With useActivePackage, links the existing
// active package instead of creating a duplicate. Otherwise creates and
// prepends a new package. Returns { client, agreement, package }.
export function createAgreement(client, fields = {}, signatures = {}, now = new Date()) {
  const active = activePackage(client);
  const useActive = fields.useActivePackage && active;
  const total = Math.max(1, Math.round(Number(fields.totalSessions ?? active?.total) || 1));
  const price = Math.max(0, Number(fields.price ?? active?.price) || 0);
  const pkg = useActive
    ? active
    : {
        id: uid(),
        name: `${total} Session Pack`,
        total,
        used: 0,
        price,
        paid: !!fields.paidNote,
        expiry: fields.expiryDate || "",
      };
  const agreement = {
    id: uid(),
    packageId: pkg.id,
    coachName: "Denis Kasole",
    clientName: client?.name || "",
    phone: client?.phone || "",
    email: client?.email || "",
    totalSessions: useActive ? Number(active.total || total) : total,
    price,
    paidNote: fields.paidNote || "",
    startDate: fields.startDate || "",
    expiryDate: fields.expiryDate || pkg.expiry || "",
    place: fields.place || "",
    usualDaysTime: fields.usualDaysTime || "",
    coachSignature: signatures.coach || "",
    clientSignature: signatures.client || "",
    signedAt: now.toISOString(),
  };
  const packages = useActive ? (client.packages || []) : [pkg, ...(client.packages || [])];
  return {
    client: { ...client, packages, agreements: [agreement, ...agreementsOf(client)] },
    agreement,
    package: pkg,
  };
}
