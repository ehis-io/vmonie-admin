"use client";

import { useRef, useState } from "react";
import { api, downloadFile } from "../../lib/api";
import { requiredHint, useCan } from "../../lib/access";
import { formatDateTime } from "../../lib/format";
import { useResource } from "../../lib/useResource";
import type { BusinessDocument } from "../../lib/types";
import { ConfirmAction } from "../ConfirmAction";
import { Button, Card, Empty, ErrorBox, Loading, Notice, Table, TextInput } from "../ui";

const MAX_BYTES = 10 * 1024 * 1024;

const formatSize = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/**
 * Files staff keep for the business's review: a CAC certificate, annual
 * returns, a director's ID, whatever settles a KYB flag. The business never
 * sees them; every upload, download and deletion is audited.
 */
export function DocumentsCard({ businessId }: { businessId: string }) {
  const base = `/admin/businesses/${businessId}/documents`;
  const canUse = useCan("businessDocuments");
  const res = useResource<BusinessDocument[]>(canUse ? base : null);
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const input = useRef<HTMLInputElement>(null);

  const tooBig = !!file && file.size > MAX_BYTES;
  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("label", label.trim());
      form.append("file", file);
      await api.upload(base, form);
      setLabel("");
      setFile(null);
      if (input.current) input.current.value = "";
      res.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const download = async (d: BusinessDocument) => {
    setError(null);
    try {
      await downloadFile(`${base}/${d.id}`, d.fileName);
    } catch (err) {
      setError(err);
    }
  };

  if (!canUse)
    return (
      <Card title="Documents">
        <Notice>Business documents: {requiredHint("businessDocuments").toLowerCase()}.</Notice>
      </Card>
    );

  return (
    <Card title="Documents">
      <p className="mb-4 text-sm text-muted">
        Files kept for this business&apos;s review, such as a CAC certificate, annual
        returns or a director&apos;s ID. PDF, JPEG or PNG, up to 10 MB. Only staff see
        them.
      </p>
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextInput
          label="What it is"
          placeholder="CAC certificate"
          value={label}
          maxLength={120}
          onChange={(e) => setLabel(e.target.value)}
        />
        <label className="block text-sm">
          <span className="mb-1 block text-muted">File</span>
          <input
            ref={input}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-surface-raised file:px-3 file:py-1.5 file:text-foreground"
          />
        </label>
        <Button
          busy={busy}
          disabled={!file || tooBig || label.trim().length < 2}
          onClick={() => void upload()}
        >
          Upload
        </Button>
      </div>
      {tooBig && <Notice>That file is over 10 MB.</Notice>}
      <ErrorBox error={error} />
      <ErrorBox error={res.error} />
      {!res.data && res.loading && <Loading />}
      {res.data && res.data.length === 0 && <Empty>No documents yet.</Empty>}
      {res.data && res.data.length > 0 && (
        <Table head={["Document", "Size", "Uploaded", ""]}>
          {res.data.map((d) => (
            <tr key={d.id}>
              <td>
                {d.label}
                <span className="block text-xs text-muted">{d.fileName}</span>
              </td>
              <td className="whitespace-nowrap">{formatSize(d.size)}</td>
              <td className="whitespace-nowrap">{formatDateTime(d.createdAt)}</td>
              <td className="text-right">
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => void download(d)}>
                    Download
                  </Button>
                  <ConfirmAction
                    label="Delete"
                    permission="deleteBusinessDocument"
                    danger
                    title="Delete document"
                    description={
                      <>
                        <strong>{d.label}</strong> ({d.fileName}) is deleted for good.
                        The audit log keeps that it existed and why it went.
                      </>
                    }
                    textField={{ label: "Reason", minLength: 10, maxLength: 500 }}
                    onConfirm={({ text }) =>
                      api.post(`${base}/${d.id}/delete`, { reason: text })
                    }
                    onDone={res.reload}
                  />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
