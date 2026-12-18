"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "../../../../lib/api";
import { can, isOwner, requiredHint, useAdmin } from "../../../../lib/access";
import { formatDateTime, shortId } from "../../../../lib/format";
import { formatKobo } from "../../../../lib/money";
import { useDocumentTitle } from "../../../../lib/useDocumentTitle";
import { useResource } from "../../../../lib/useResource";
import type { BusinessDetail, BusinessKyb } from "../../../../lib/types";
import { ConfirmAction } from "../../../../components/ConfirmAction";
import {
  ApiKeysCard,
  IpAllowlistCard,
  ServicesCard,
  WebhookCard,
} from "../../../../components/business/AccessCards";
import { SelfApproveBusiness } from "../../../../components/business/SelfApproveBusiness";
import { UsersCard } from "../../../../components/business/UsersCard";
import { DocumentsCard } from "../../../../components/business/DocumentsCard";
import {
  BusinessTransactionsCard,
  VirtualAccountsCard,
  DiscountsCard,
  PayInFeeCard,
  TopUpsCard,
} from "../../../../components/business/MoneyCards";
import {
  Alert,
  Badge,
  Card,
  ErrorBox,
  KeyValues,
  Loading,
  Notice,
  PageHeader,
  StatTile,
} from "../../../../components/ui";

const REASON = { label: "Reason", minLength: 10, maxLength: 500 };

const setStatus = (id: string, status: "ACTIVE" | "SUSPENDED" | "CLOSED", reason: string) =>
  api.post(`/admin/businesses/${id}/status`, { status, reason });

export default function BusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const session = useAdmin();
  const me = session.status === "ready" ? session.me : null;
  const allowed = me ? can(me.roles, "viewBusinesses") : false;
  const res = useResource<BusinessDetail>(allowed ? `/admin/businesses/${id}` : null);
  const b = res.data;
  // Who the last "Resend approval email" went to, shown until the page reloads.
  const [emailedTo, setEmailedTo] = useState<string[] | null>(null);
  useDocumentTitle(b ? b.name : "Business");

  const who = (adminId: string | null) =>
    !adminId ? "—" : adminId === me?.id ? "You" : shortId(adminId);

  if (me && !allowed) return <Notice>{requiredHint("viewBusinesses")}.</Notice>;
  if (!b) {
    return (
      <>
        <ErrorBox error={res.error} />
        {res.loading || !me ? <Loading /> : null}
      </>
    );
  }

  const ownCreation = b.createdById === me?.id;
  // Submitted by the owner and checked by the server with Dojah.
  const kybChecking = b.kyb.status === "SUBMITTED" && b.kyb.checking === true;
  const kybReady = b.kyb.status === "SUBMITTED" && !kybChecking;
  // Keyed by the saved values so these editors reset after each save. The
  // webhook card is not: it holds a one-time secret across the reload.
  const ipKey = b.ipAllowlist.join(",");
  const discountKey = b.discounts.map((d) => `${d.billType}:${d.discountBps}`).join(",");

  return (
    <>
      <div className="mb-2 text-sm">
        <Link href="/dashboard/businesses" className="text-primary-soft hover:underline">
          ← Businesses
        </Link>
      </div>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {b.name} <Badge>{b.status}</Badge>
          </span>
        }
        description={`Business API account · created ${formatDateTime(b.createdAt)}`}
        actions={
          <>
            {b.status === "PENDING" && ownCreation && me && isOwner(me.roles) && (
              <SelfApproveBusiness
                businessId={b.id}
                businessName={b.name}
                withoutKyb={!kybReady}
                onDone={res.reload}
              />
            )}
            {b.status === "PENDING" && !(ownCreation && me && isOwner(me.roles)) && (
              <ConfirmAction
                label="Approve"
                permission="approveBusiness"
                disabledReason={
                  ownCreation
                    ? "You created this business; a different person must approve it (four-eyes)"
                    : undefined
                }
                textField={
                  kybReady
                    ? undefined
                    : {
                        label:
                          "Why the uploaded documents verify this business (at least 10 characters)",
                        minLength: 10,
                        placeholder:
                          "e.g. CAC certificate RC1234567 and the director's NIN slip checked",
                      }
                }
                variant="primary"
                size="md"
                title="Approve business"
                description={
                  <>
                    <strong>{b.name}</strong> becomes Active: its wallet opens, it
                    can be funded, and its API keys start working.{" "}
                    {kybReady ? (
                      <>Check its KYB (CAC record and director) and contact details first.</>
                    ) : (
                      <>
                        {kybChecking
                          ? "The owner's KYB is still being checked, "
                          : "The owner hasn't done KYB, "}
                        so you are approving it from the
                        documents uploaded to its Documents card (at least one is required).
                        Check them first; your reason is kept in the audit log.
                      </>
                    )}
                    {(b.kyb.flags?.length ?? 0) > 0 && (
                      <>
                        {" "}
                        <strong>
                          This KYB has {(b.kyb.flags?.length ?? 0) === 1 ? "a flag" : "flags"} to
                          review: see the KYB card.
                        </strong>
                      </>
                    )}
                  </>
                }
                onConfirm={({ text }) =>
                  api.post(
                    `/admin/businesses/${b.id}/approve`,
                    kybReady ? {} : { staffKybReason: text },
                  )
                }
                onDone={res.reload}
              />
            )}
            {b.status === "ACTIVE" && (
              <ConfirmAction
                label="Resend approval email"
                permission="resendApprovalEmail"
                size="md"
                title="Resend approval email"
                description={
                  <>
                    Emails <strong>{b.name}</strong> that it is approved, with a link to
                    its dashboard: its owners who have signed up, or its contact email
                    ({b.contactEmail}) if none has.
                  </>
                }
                onConfirm={() =>
                  api.post<{ sentTo: string[] }>(`/admin/businesses/${b.id}/approval-email`)
                }
                onDone={(r) => setEmailedTo((r as { sentTo: string[] }).sentTo)}
              />
            )}
            {b.status === "ACTIVE" && (
              <ConfirmAction
                label="Suspend"
                permission="setBusinessStatus"
                danger
                size="md"
                title="Suspend business"
                description="Its API calls are refused until it is reactivated. The wallet balance is kept."
                textField={REASON}
                onConfirm={({ text }) => setStatus(b.id, "SUSPENDED", text)}
                onDone={res.reload}
              />
            )}
            {b.status === "SUSPENDED" && (
              <ConfirmAction
                label="Reactivate"
                permission="setBusinessStatus"
                variant="primary"
                size="md"
                title="Reactivate business"
                description="Its API keys work again."
                textField={REASON}
                onConfirm={({ text }) => setStatus(b.id, "ACTIVE", text)}
                onDone={res.reload}
              />
            )}
            {(b.status === "ACTIVE" || b.status === "SUSPENDED") && (
              <ConfirmAction
                label="Close"
                permission="setBusinessStatus"
                danger
                size="md"
                title="Close business"
                description={
                  <>
                    Its API calls are refused for good: a closed business cannot
                    be reopened or funded.
                    {b.balanceMinor !== "0" && (
                      <>
                        {" "}
                        Its wallet still holds{" "}
                        <strong>{formatKobo(b.balanceMinor)}</strong>; settle that
                        with the business separately.
                      </>
                    )}
                  </>
                }
                textField={REASON}
                onConfirm={({ text }) => setStatus(b.id, "CLOSED", text)}
                onDone={res.reload}
              />
            )}
          </>
        }
      />
      <ErrorBox error={res.error} />
      {emailedTo && (
        <Alert tone="info" className="mb-4">
          Approval email sent to {emailedTo.join(", ")}.
        </Alert>
      )}
      {b.status === "PENDING" && (
        <Alert tone="warning" className="mb-4">
          {kybReady
            ? <>Waiting for approval by a COMPLIANCE admin other than the one who
              created it{ownCreation ? " (you)" : ""}.</>
            : kybChecking
            ? <>The owner submitted the KYB; Vmonie is checking it with the CAC and BVN
              registries (Dojah), and retries while they are down. Approve once it is
              checked, or from uploaded documents meanwhile.</>
            : <>Waiting for the business owner to verify the business (KYB) in
              their dashboard: invite an owner if there isn&apos;t one. Or upload its
              documents (CAC, a director&apos;s ID) to the Documents card and approve
              it from them.</>}{" "}
          It cannot be funded or call the API until it is approved.
        </Alert>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr]">
        <StatTile
          label="Wallet balance"
          value={formatKobo(b.balanceMinor)}
          hint="Prefunded; bills are paid from it."
        />
        <Card title="Details">
          <KeyValues
            rows={[
              ["RC number", b.rcNumber ?? "—"],
              ["Contact", b.contactName ?? "—"],
              ["Email", b.contactEmail],
              ["Phone", b.contactPhone ?? "—"],
              ["Created by", who(b.createdById)],
              [
                "Approved",
                b.approvedAt
                  ? `${formatDateTime(b.approvedAt)} by ${who(b.approvedById)}`
                  : "—",
              ],
              ["Business id", <span key="id" className="font-mono text-xs">{b.id}</span>],
            ]}
          />
        </Card>
      </div>

      <div className="space-y-4">
        <KybCard
          kyb={b.kyb}
          businessName={b.name}
          pending={b.status === "PENDING"}
          onReopen={(reason) => api.post(`/admin/businesses/${b.id}/kyb/reopen`, { reason })}
          onChanged={res.reload}
        />
        <DocumentsCard businessId={b.id} />
        <UsersCard business={b} />
        <ServicesCard
          key={(b.services ?? []).join(",")}
          business={b}
          onChanged={res.reload}
        />
        <ApiKeysCard business={b} onChanged={res.reload} />
        <div className="grid gap-4 xl:grid-cols-2">
          <IpAllowlistCard key={ipKey} business={b} onChanged={res.reload} />
          <DiscountsCard key={discountKey} business={b} onChanged={res.reload} />
          <PayInFeeCard
            key={`${b.topUpFee?.feeBps}:${b.topUpFee?.maxMinor}`}
            business={b}
            onChanged={res.reload}
          />
        </div>
        <WebhookCard business={b} onChanged={res.reload} />
        <TopUpsCard business={b} meId={me?.id} onChanged={res.reload} />
        <VirtualAccountsCard businessId={b.id} />
        <BusinessTransactionsCard businessId={b.id} />
      </div>
    </>
  );
}

const KYB_LABEL: Record<BusinessKyb["status"], string> = {
  NOT_STARTED: "Not started",
  COMPANY_FOUND: "Not finished (older KYB)",
  SUBMITTED: "Submitted",
};

/**
 * What the owner gave in the dashboard: the CAC record Dojah returned, and
 * the director's BVN with the name it is registered to. The owner is not
 * stopped by an inactive CAC status or a BVN in another name: those come
 * here as flags for the approver to judge.
 */
function KybCard({
  kyb,
  businessName,
  pending,
  onReopen,
  onChanged,
}: {
  kyb: BusinessKyb;
  businessName: string;
  pending: boolean;
  onReopen: (reason: string) => Promise<unknown>;
  onChanged: () => void;
}) {
  const c = kyb.company;
  return (
    <Card
      title={
        <span className="inline-flex items-center gap-2">
          KYB{" "}
          <Badge>
            {kyb.verifiedByStaff
              ? "Verified by staff"
              : kyb.status === "SUBMITTED" && kyb.checking
                ? "Submitted, checking"
                : KYB_LABEL[kyb.status]}
          </Badge>
        </span>
      }
      actions={
        pending &&
        kyb.status !== "NOT_STARTED" && (
          <ConfirmAction
            label="Reopen KYB"
            permission="approveBusiness"
            title="Reopen KYB"
            description="The owner does the KYB again from the start, with a fresh allowance of checks. Use it for a wrong company, or when they ran out of checks."
            textField={REASON}
            onConfirm={({ text }) => onReopen(text)}
            onDone={onChanged}
          />
        )
      }
    >
      {kyb.status === "SUBMITTED" && kyb.checking ? (
        <div className="space-y-3">
          <Alert tone="info">
            Checking with Dojah (CAC record and BVN)
            {(kyb.checkAttempts ?? 0) > 1
              ? `: tried ${kyb.checkAttempts} times, the registries were down. It keeps retrying.`
              : "."}
          </Alert>
          <KeyValues
            rows={[
              ["Number", `${kyb.rcNumber ?? "—"} (${kyb.companyType ?? "—"})`],
              [
                "Director",
                kyb.director
                  ? `${kyb.director.firstName} ${kyb.director.lastName}, ${kyb.director.bvnLast4 ? `BVN ending ${kyb.director.bvnLast4}` : "from uploaded documents"}`
                  : "—",
              ],
              ["Submitted", kyb.submittedAt ? formatDateTime(kyb.submittedAt) : "—"],
            ]}
          />
        </div>
      ) : !c ? (
        <p className="text-sm text-muted">
          {kyb.returnedReason
            ? `The check sent the owner's KYB back to correct: ${kyb.returnedReason === "COMPANY_NOT_FOUND" ? "no such company on the CAC register" : "no such BVN"}. They were emailed.`
            : "The owner hasn't submitted the KYB yet."}{" "}
          {kyb.lookupsLeft} checks left.
        </p>
      ) : (
        <div className="space-y-4">
          {kyb.flags?.includes("CAC_NOT_ACTIVE") && (
            <Alert tone="danger">
              <strong>Review:</strong> the CAC register lists this company as{" "}
              <strong>{c.status}</strong>, not active. Often it is only late annual
              returns; ask the business for proof it is trading before approving.
            </Alert>
          )}
          {kyb.flags?.includes("NAME_MISMATCH") && kyb.director && (
            <Alert tone="danger">
              <strong>Review:</strong> the owner named{" "}
              <strong>
                {kyb.director.firstName} {kyb.director.lastName}
              </strong>{" "}
              as the director, but the BVN is registered to{" "}
              <strong>{kyb.director.bvnName ?? "someone else"}</strong>. Approve only if
              they are clearly the same person (a short name, a spelling, a
              married name); otherwise reopen the KYB.
            </Alert>
          )}
          {kyb.flags?.includes("DOCUMENTS_TO_CHECK") && kyb.director && (
            <Alert tone="danger">
              <strong>Review:</strong> instead of a BVN, the owner uploaded the CAC
              document and the ID card of{" "}
              <strong>
                {kyb.director.firstName} {kyb.director.lastName}
              </strong>{" "}
              (in Documents below). Check the CAC document is this company, the ID is
              genuine and in that name, and that the person is a director, before
              approving. No BVN was checked.
            </Alert>
          )}
          {kyb.flags?.includes("DIRECTOR_NOT_ON_CAC") && kyb.director && (
            <Alert tone="danger">
              <strong>Review:</strong> the owner named{" "}
              <strong>
                {kyb.director.firstName} {kyb.director.lastName}
              </strong>{" "}
              as the director, but that name is not among the people on the CAC record
              below{c.affiliates.length === 0 ? " (CAC gave no list)" : ""}. The BVN was
              checked against that name, not that this person is a director: confirm it (a
              CAC status report, or the CAC portal) before approving.
            </Alert>
          )}
          {c.name.toUpperCase() !== businessName.toUpperCase() && (
            <Alert tone="warning">
              The CAC name <strong>{c.name}</strong> differs from the name on this
              account, <strong>{businessName}</strong>. Check they are the same
              business.
            </Alert>
          )}
          <KeyValues
            rows={[
              ["Registered name", c.name],
              ["Number", `${c.rcNumber} (${c.type})`],
              ["CAC status", c.status ?? "Unknown: CAC gave none, check it"],
              ["Registered on", c.registeredOn ?? "—"],
              ["Address", c.address ?? "—"],
              ["Nature of business", c.natureOfBusiness ?? "—"],
              [
                "Director",
                kyb.director
                  ? `${kyb.director.firstName} ${kyb.director.lastName} (${kyb.director.role}), ${kyb.director.bvnLast4 ? `BVN ending ${kyb.director.bvnLast4}` : "from uploaded documents"}`
                  : "—",
              ],
              ...(kyb.director?.bvnName
                ? [
                    [
                      "Name on BVN",
                      `${kyb.director.bvnName}${kyb.director.nameMatched === false ? " (does not match)" : " (matches)"}`,
                    ] as [string, string],
                  ]
                : []),
              ["Submitted", kyb.submittedAt ? formatDateTime(kyb.submittedAt) : "—"],
              ["Checks left", String(kyb.lookupsLeft)],
            ]}
          />
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">
              People on the CAC record
            </p>
            {c.affiliates.length === 0 ? (
              <p className="text-sm text-muted">
                {c.peopleUnavailable
                  ? "Not available: CAC's detailed record was down at the lookup."
                  : "None listed."}
              </p>
            ) : (
              <ul className="text-sm text-foreground">
                {c.affiliates.map((a, i) => (
                  <li key={i}>
                    {a.firstName} {a.lastName}{" "}
                    <span className="text-muted">· {a.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
