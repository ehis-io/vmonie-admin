"use client";

import { useState } from "react";
import { api } from "../../../lib/api";
import { useCan, type Permission } from "../../../lib/access";
import { age, formatDateTime } from "../../../lib/format";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { useResource } from "../../../lib/useResource";
import { ConfirmAction } from "../../../components/ConfirmAction";
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorBox,
  Label,
  Loading,
  PageHeader,
} from "../../../components/ui";

interface Choice {
  code: string;
  /** Why it cannot be picked now (missing credentials); null when it can. */
  problem: string | null;
}

interface Selection {
  selected: string | null;
  updatedByName: string | null;
  updatedAt: string | null;
  choices: Choice[];
}

interface PartnersState {
  banking: Selection & { running: string; accountsAtRunning: number };
  bills: Selection & { active: string };
}

const NAMES: Record<string, string> = {
  dutchman: "Dutchman Bridge",
  bridge: "Dutchman Bridge (rails)",
  sagecloud: "SageCloud",
  fincra: "Fincra",
  vtung: "VTU.ng",
  mock: "Mock (testing only)",
  none: "None",
};
const nameOf = (code: string) => NAMES[code] ?? code;

/**
 * The banking and bills partners (GET/POST /admin/providers). Bills switch
 * live (OPERATIONS); banking is the owner's and takes effect on the next
 * restart, because customers' money stays with the partner that holds it.
 */
export default function PartnersPage() {
  useDocumentTitle("Partners");
  const res = useResource<PartnersState>("/admin/providers");
  const s = res.data;

  return (
    <>
      <PageHeader
        title="Partners"
        description="Which partner serves banking and bill payments. Credentials stay in the server's settings."
        actions={
          <Button variant="secondary" busy={res.loading} onClick={res.reload}>
            Refresh
          </Button>
        }
      />
      <ErrorBox error={res.error} />
      {!s && res.loading && <Loading />}

      {s && (
        <div className="grid gap-4">
          <PartnerCard
            title="Bill payments"
            what="bills"
            current={s.bills.active}
            selection={s.bills}
            permission="selectBillsPartner"
            roleNote="Changing the bills partner needs the OPERATIONS role."
            effect="New bills use it within seconds. Bills already sent are still followed up with the partner that took them."
            onDone={res.reload}
          />
          <PartnerCard
            title="Banking"
            what="banking"
            current={s.banking.running}
            selection={s.banking}
            permission="selectBankingPartner"
            roleNote="Only the owner (SUPER_ADMIN) can change the banking partner."
            effect={`Takes effect when the server next restarts. The ${s.banking.accountsAtRunning.toLocaleString()} account(s) at ${nameOf(s.banking.running)} then move over in the background and each customer is sent a new account number. Balances and history stay as they are, and old numbers keep receiving money while ${nameOf(s.banking.running)}'s credentials stay in the server's settings.`}
            pending={
              s.banking.selected && s.banking.selected !== s.banking.running
                ? `${nameOf(s.banking.selected)} is selected. The server keeps using ${nameOf(s.banking.running)} until it restarts.`
                : null
            }
            onDone={res.reload}
          />
        </div>
      )}
    </>
  );
}

function PartnerCard({
  title,
  what,
  current,
  selection,
  permission,
  roleNote,
  effect,
  pending,
  onDone,
}: {
  title: string;
  what: "banking" | "bills";
  /** The partner in use right now. */
  current: string;
  selection: Selection;
  permission: Permission;
  roleNote: string;
  effect: string;
  pending?: string | null;
  onDone: () => void;
}) {
  const canEdit = useCan(permission);
  const [draft, setDraft] = useState<string | null>(null);
  const chosen = draft ?? current;
  const problem = selection.choices.find((c) => c.code === chosen)?.problem;
  const id = `partner-${what}`;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p
            className="mt-0.5 text-xs text-muted"
            title={formatDateTime(selection.updatedAt)}
          >
            {selection.updatedByName
              ? `Chosen by ${selection.updatedByName} ${age(selection.updatedAt)}`
              : "Never chosen here: the server's settings decide."}
          </p>
        </div>
        <Badge>{nameOf(current)}</Badge>
      </div>

      {pending && (
        <Alert tone="warning" className="mt-3">
          {pending}
        </Alert>
      )}

      <div className="mt-3 max-w-sm">
        <label htmlFor={id}>
          <Label>Partner</Label>
        </label>
        <select
          id={id}
          className="input-field"
          value={chosen}
          disabled={!canEdit}
          onChange={(e) => setDraft(e.target.value)}
        >
          {selection.choices.map((c) => (
            <option key={c.code} value={c.code} disabled={!!c.problem}>
              {nameOf(c.code)}
              {c.problem ? " (not set up)" : ""}
            </option>
          ))}
        </select>
        {problem && <p className="mt-1 text-xs text-danger">{problem}</p>}
        <p className="mt-1 text-xs text-muted">{effect}</p>
      </div>

      {draft && draft !== current && !problem && (
        <div className="mt-3 flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
            Cancel
          </Button>
          <ConfirmAction
            label="Save"
            permission={permission}
            variant="danger"
            danger
            title={`${title}: ${nameOf(current)} → ${nameOf(draft)}`}
            description={effect}
            textField={{
              label: "Reason",
              minLength: 10,
              maxLength: 500,
              placeholder: "e.g. SageCloud bills are down; moving to VTU.ng",
            }}
            confirmLabel="Save"
            onConfirm={({ text }) =>
              api.post(`/admin/providers/${what}`, { code: draft, reason: text })
            }
            onDone={() => {
              setDraft(null);
              onDone();
            }}
          />
        </div>
      )}
      {!canEdit && <p className="mt-3 text-xs text-muted">{roleNote}</p>}
    </Card>
  );
}
